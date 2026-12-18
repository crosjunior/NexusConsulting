-- NexusConsulting · 014 · Códigos únicos de acesso único para ciclos de avaliação
-- Cada e-mail convidado recebe um código único (irrepetível) vinculado ao seu e-mail.
-- Também registra o e-mail na coleção de usuários (tenant_invites) para enriquecimento posterior.

create table if not exists public.evaluation_access_codes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  public_link_slug text not null,
  referencia text,
  email text not null check (email = lower(email)),
  nome text,
  code text not null unique,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_eval_codes_slug_email
  on public.evaluation_access_codes (public_link_slug, email);
create index if not exists idx_eval_codes_tenant
  on public.evaluation_access_codes (tenant_id, created_at desc);

alter table public.evaluation_access_codes enable row level security;

drop policy if exists eval_codes_staff_read on public.evaluation_access_codes;
create policy eval_codes_staff_read on public.evaluation_access_codes
  for select to authenticated
  using (tenant_id = public.current_tenant() and public.is_staff());

-- Gera código único de 8 caracteres (sem ambiguidade 0/O/1/I) no formato XXXX-XXXX
create or replace function public.nx_gen_unique_eval_code() returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw_bytes bytea;
  candidate text;
  i int;
begin
  loop
    raw_bytes := extensions.gen_random_bytes(8);
    candidate := '';
    for i in 0..7 loop
      if i = 4 then candidate := candidate || '-'; end if;
      candidate := candidate || substr(alphabet, (get_byte(raw_bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.evaluation_access_codes where code = candidate);
  end loop;
  return candidate;
end $$;

-- Cria código único para um e-mail e cadastra o usuário em tenant_invites se ainda não existir
create or replace function public.create_evaluation_code(
  p_slug text,
  p_referencia text,
  p_email text,
  p_nome text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
  v_email text;
  v_nome text;
  v_code text;
begin
  if not public.is_staff() then
    raise exception 'Apenas a equipe da consultoria pode gerar códigos de avaliação.';
  end if;
  v_tenant := public.current_tenant();
  if v_tenant is null then
    raise exception 'Usuário sem consultoria ativa.';
  end if;
  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'E-mail inválido.';
  end if;
  v_nome := nullif(trim(coalesce(p_nome, '')), '');
  if v_nome = v_email then v_nome := null; end if;

  v_code := public.nx_gen_unique_eval_code();

  insert into public.evaluation_access_codes (tenant_id, public_link_slug, referencia, email, nome, code)
  values (v_tenant, trim(p_slug), nullif(trim(coalesce(p_referencia, '')), ''), v_email, v_nome, v_code);

  -- Cadastra na coleção de usuários (convites) se ainda não existir perfil nem convite pendente
  if not exists (select 1 from public.profiles where tenant_id = v_tenant and lower(email) = v_email)
     and not exists (select 1 from public.tenant_invites where tenant_id = v_tenant and lower(email) = v_email) then
    insert into public.tenant_invites (tenant_id, email, perfil)
    values (v_tenant, v_email, 'respondente')
    on conflict do nothing;
  end if;

  return jsonb_build_object('code', v_code, 'email', v_email, 'nome', coalesce(v_nome, ''));
end $$;

-- Valida e-mail + código único antes de liberar a avaliação (acesso público anon/authenticated)
create or replace function public.validate_evaluation_code(
  p_slug text,
  p_email text,
  p_code text
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  rec public.evaluation_access_codes;
begin
  select * into rec
  from public.evaluation_access_codes
  where public_link_slug = trim(coalesce(p_slug, ''))
    and email = lower(trim(coalesce(p_email, '')))
    and upper(code) = upper(trim(coalesce(p_code, '')))
  limit 1;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid', 'message', 'E-mail ou código de acesso inválido.');
  end if;

  if rec.used_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'used', 'message', 'Este código de acesso já foi utilizado. Cada código permite apenas um acesso.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'email', rec.email,
    'nome', coalesce(rec.nome, ''),
    'code', rec.code
  );
end $$;

-- Consome atomicamente o código único após o envio da resposta e enriquece o nome se informado
create or replace function public.consume_evaluation_code(
  p_slug text,
  p_email text,
  p_code text,
  p_nome text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_nome text;
begin
  v_nome := nullif(trim(coalesce(p_nome, '')), '');
  update public.evaluation_access_codes
     set used_at = now(),
         nome = coalesce(nome, v_nome)
   where public_link_slug = trim(coalesce(p_slug, ''))
     and email = lower(trim(coalesce(p_email, '')))
     and upper(code) = upper(trim(coalesce(p_code, '')))
     and used_at is null
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('ok', false, 'message', 'Código inválido ou já utilizado.');
  end if;

  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.nx_gen_unique_eval_code() from public, anon, authenticated;
revoke execute on function public.create_evaluation_code(text, text, text, text) from public, anon;
grant execute on function public.create_evaluation_code(text, text, text, text) to authenticated;
grant execute on function public.validate_evaluation_code(text, text, text) to anon, authenticated;
grant execute on function public.consume_evaluation_code(text, text, text, text) to anon, authenticated;
