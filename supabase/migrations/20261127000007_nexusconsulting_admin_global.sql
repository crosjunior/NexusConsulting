-- NexusConsulting · 007 · Administrador global da plataforma (acesso a todas as empresas)
-- e correção de segurança no cadastro (o metadado do cadastro não escolhe mais a empresa nem o perfil).

create table if not exists public.platform_admins (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;   -- sem políticas: só funções do banco leem
revoke all on public.platform_admins from public, anon, authenticated;
insert into public.platform_admins (email) values ('crosjunior@gmail.com') on conflict do nothing;

-- admin global = e-mail na lista e confirmado no Auth
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins a join auth.users u on lower(u.email) = a.email
                 where u.id = auth.uid() and u.email_confirmed_at is not null)
$$;

create or replace function public.my_context() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('user_id', p.id, 'nome', p.nome, 'email', p.email, 'perfil', p.perfil, 'tenant_id', p.tenant_id, 'consultoria', t.nome,
    'admin_global', public.is_platform_admin(),
    'permissoes', (select to_jsonb(x) - 'tenant_id' - 'updated_at' from public.permissoes x where x.tenant_id = p.tenant_id and x.perfil = p.perfil))
  from public.profiles p join public.tenants t on t.id = p.tenant_id where p.id = auth.uid()
$$;

-- lista todas as empresas (só admin global)
create or replace function public.admin_list_tenants() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito ao administrador da plataforma.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'criada_em', t.created_at,
      'usuarios', (select count(*) from public.profiles p where p.tenant_id = t.id),
      'clientes', (select count(*) from public.clients c where c.tenant_id = t.id)) order by t.nome) from public.tenants t), '[]'::jsonb);
end $$;

-- troca a empresa em que o admin global está trabalhando (as políticas de acesso seguem a empresa atual)
create or replace function public.admin_switch_tenant(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u auth.users;
begin
  if not public.is_platform_admin() then raise exception 'Acesso restrito ao administrador da plataforma.'; end if;
  if not exists (select 1 from public.tenants where id = p_tenant) then raise exception 'Empresa não encontrada.'; end if;
  select * into u from auth.users where id = auth.uid();
  insert into public.profiles (id, tenant_id, nome, email, perfil, todos_clientes, ativo)
    values (u.id, p_tenant, coalesce(u.raw_user_meta_data->>'nome', split_part(u.email,'@',1)), u.email, 'dono', true, true)
    on conflict (id) do update set tenant_id = excluded.tenant_id, perfil = 'dono', todos_clientes = true, ativo = true, updated_at = now();
  perform public.log_event('Admin global trocou de empresa', 'tenants', (select nome from public.tenants where id = p_tenant));
  return public.my_context();
end $$;

-- cadastro: só convite define empresa e perfil; sem convite, a pessoa cria a própria consultoria
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid; nm text; c uuid; inv public.tenant_invites;
begin
  nm := coalesce(new.raw_user_meta_data->>'nome', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1));
  select * into inv from public.tenant_invites where lower(email) = lower(new.email) and usado_em is null;
  if inv.email is not null then
    insert into public.profiles (id, tenant_id, nome, email, perfil, todos_clientes)
      values (new.id, inv.tenant_id, nm, new.email, inv.perfil, inv.perfil in ('dono','consultor','analista') and coalesce(array_length(inv.client_ids,1),0) = 0);
    foreach c in array coalesce(inv.client_ids, '{}') loop
      insert into public.user_clients (user_id, client_id, tenant_id) values (new.id, c, inv.tenant_id) on conflict do nothing;
    end loop;
    update public.tenant_invites set usado_em = now() where email = inv.email;
  else
    insert into public.tenants (nome, consultor_principal) values (coalesce(nullif(trim(new.raw_user_meta_data->>'consultoria'),''), 'Minha consultoria'), nm) returning id into t;
    insert into public.profiles (id, tenant_id, nome, email, perfil) values (new.id, t, nm, new.email, 'dono');
    perform public.seed_tenant_defaults(t);
  end if;
  return new;
end $$;

revoke execute on function public.is_platform_admin(), public.admin_list_tenants(), public.admin_switch_tenant(uuid) from public, anon;
grant execute on function public.is_platform_admin(), public.admin_list_tenants(), public.admin_switch_tenant(uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
