-- NexusConsulting · 006 · Link público dos diagnósticos, identificação do respondente,
-- resultado ao final, mensagem final e fila de e-mails.

-- 1) Configurações do diagnóstico (normalizado)
alter table public.instruments
  add column if not exists tempo_minutos int not null default 0 check (tempo_minutos >= 0),
  add column if not exists objetivo text,
  add column if not exists data_inicio date,
  add column if not exists data_limite date,
  add column if not exists identificacao jsonb not null default '{"modo":"anonimo","campos":[]}'::jsonb,
  add column if not exists resultado_exibir boolean not null default false,
  add column if not exists resultado_email boolean not null default false,
  add column if not exists mensagem_final text,
  add column if not exists public_slug text unique;

-- 2) Links públicos (snapshot imutável da versão publicada + configurações editáveis)
create table if not exists public.public_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  instrument_ref text not null,
  slug text not null unique,
  nome text not null,
  snapshot jsonb not null,
  config jsonb not null default '{}'::jsonb,
  ativo boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, instrument_ref)
);

create table if not exists public.public_responses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  link_id uuid not null references public.public_links(id) on delete cascade,
  anonimo boolean not null default true,
  identificacao jsonb not null default '{}'::jsonb,
  respostas jsonb not null default '{}'::jsonb,
  resultado jsonb,
  consentimento_versao text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists public_responses_link_idx on public.public_responses (link_id, created_at desc);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  response_id uuid references public.public_responses(id) on delete cascade,
  tipo text not null check (tipo in ('admin','respondente')),
  para text not null,
  assunto text not null,
  html text not null,
  status text not null default 'pendente' check (status in ('pendente','enviado','erro')),
  tentativas int not null default 0,
  erro text,
  created_at timestamptz not null default now(),
  enviado_em timestamptz
);
create index if not exists email_outbox_pend_idx on public.email_outbox (status, created_at) where status = 'pendente';

alter table public.public_links enable row level security;
alter table public.public_responses enable row level security;
alter table public.email_outbox enable row level security;

drop policy if exists p_sel on public.public_links;
drop policy if exists p_upd on public.public_links;
drop policy if exists p_del on public.public_links;
create policy p_sel on public.public_links for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());
create policy p_upd on public.public_links for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('editar')) with check (tenant_id = public.current_tenant());
create policy p_del on public.public_links for delete to authenticated using (tenant_id = public.current_tenant() and public.has_cap('publicar'));

drop policy if exists p_sel on public.public_responses;
drop policy if exists p_del on public.public_responses;
create policy p_sel on public.public_responses for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());
create policy p_del on public.public_responses for delete to authenticated using (tenant_id = public.current_tenant() and public.has_cap('editar'));

drop policy if exists p_sel on public.email_outbox;
create policy p_sel on public.email_outbox for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());

revoke all on public.public_links, public.public_responses, public.email_outbox from anon;
grant select, update, delete on public.public_links to authenticated;
grant select, delete on public.public_responses to authenticated;
grant select on public.email_outbox to authenticated;

-- 3) Utilitários
create or replace function public.nx_esc(t text) returns text
language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(coalesce(t,''), '&','&amp;'), '<','&lt;'), '>','&gt;'), '"','&quot;')
$$;

create or replace function public.nx_email_html(p_empresa text, p_logo text, p_titulo text, p_corpo text) returns text
language sql immutable set search_path = public as $$
  select '<div style="font-family:Arial,Helvetica,sans-serif;background:#f2f4f7;padding:24px">'
    || '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:28px;border:1px solid #e4e7ec">'
    || case when coalesce(p_logo,'') <> '' then '<img src="' || public.nx_esc(p_logo) || '" alt="" style="max-height:44px;margin-bottom:12px">' else '' end
    || '<div style="font-size:12px;color:#667085;text-transform:uppercase;letter-spacing:.06em">' || public.nx_esc(p_empresa) || '</div>'
    || '<h2 style="margin:6px 0 14px;color:#101828;font-size:20px">' || public.nx_esc(p_titulo) || '</h2>'
    || '<div style="color:#344054;font-size:14px;line-height:1.6">' || p_corpo || '</div>'
    || '<p style="margin-top:22px;font-size:11px;color:#98a2b3">Enviado pela plataforma NexusConsulting.</p></div></div>'
$$;

create or replace function public.nx_resultado_html(p_res jsonb) returns text
language sql immutable set search_path = public as $$
  select case when p_res is null or jsonb_typeof(p_res->'dims') <> 'array' then '' else
    '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:13px">'
    || coalesce((select string_agg('<tr><td style="padding:6px 0;border-bottom:1px solid #f2f4f7">' || public.nx_esc(d->>'d')
        || '</td><td style="text-align:right;border-bottom:1px solid #f2f4f7"><b>' || round(coalesce((d->>'pct')::numeric,0)) || '</b></td></tr>', '')
       from jsonb_array_elements(p_res->'dims') d), '')
    || case when p_res ? 'geral' then '<tr><td style="padding:8px 0"><b>Índice geral</b></td><td style="text-align:right"><b>' || round((p_res->>'geral')::numeric) || '</b></td></tr>' else '' end
    || '</table>' end
$$;

create or replace function public.nx_slug() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('abcdefghijkmnpqrstuvwxyz23456789', 1 + floor(random()*32)::int, 1), '') from generate_series(1,10)
$$;

-- 4) Publicar / atualizar o link público (perfil com permissão de editar ou publicar)
create or replace function public.publish_public_link(p_ref text, p_nome text, p_snapshot jsonb, p_config jsonb, p_ativo boolean default true, p_instrument_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); l public.public_links; s text;
begin
  if t is null then raise exception 'Faça login para compartilhar o diagnóstico.'; end if;
  if not (public.has_cap('publicar') or public.has_cap('editar')) then raise exception 'Seu perfil não pode compartilhar diagnósticos.'; end if;
  if coalesce(trim(p_ref),'') = '' or coalesce(trim(p_nome),'') = '' then raise exception 'Diagnóstico inválido.'; end if;
  if octet_length(p_snapshot::text) > 1500000 then raise exception 'Diagnóstico grande demais para o link público.'; end if;
  select * into l from public.public_links where tenant_id = t and instrument_ref = p_ref;
  if l.id is null then
    loop s := public.nx_slug(); exit when not exists (select 1 from public.public_links where slug = s); end loop;
    insert into public.public_links (tenant_id, instrument_id, instrument_ref, slug, nome, snapshot, config, ativo)
      values (t, p_instrument_id, p_ref, s, p_nome, p_snapshot, coalesce(p_config,'{}'::jsonb), coalesce(p_ativo,true)) returning * into l;
    perform public.log_event('Gerou link público do diagnóstico', 'public_links', p_nome || ' · ' || s);
  else
    update public.public_links set nome = p_nome, snapshot = p_snapshot, config = coalesce(p_config, config), ativo = coalesce(p_ativo, ativo),
      instrument_id = coalesce(p_instrument_id, instrument_id), updated_at = now() where id = l.id returning * into l;
  end if;
  if p_instrument_id is not null then
    update public.instruments set public_slug = l.slug,
      descricao = coalesce(p_config->>'descricao', descricao), objetivo = p_config->>'objetivo',
      tempo_minutos = coalesce((p_config->>'tempo_minutos')::int, 0),
      data_inicio = nullif(p_config->>'data_inicio','')::date, data_limite = nullif(p_config->>'data_limite','')::date,
      identificacao = coalesce(p_config->'identificacao', identificacao), anonimo = coalesce(p_config->'identificacao'->>'modo','anonimo') = 'anonimo',
      resultado_exibir = coalesce((p_config->>'resultado_exibir')::boolean, false), resultado_email = coalesce((p_config->>'resultado_email')::boolean, false),
      mensagem_final = p_config->>'mensagem_final'
    where id = p_instrument_id and tenant_id = t;
  end if;
  return jsonb_build_object('id', l.id, 'slug', l.slug, 'ativo', l.ativo,
    'respostas', (select count(*) from public.public_responses where link_id = l.id));
end $$;

-- 5) Página pública: leitura do diagnóstico (anônimo)
create or replace function public.public_instrument(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('slug', l.slug, 'nome', l.nome, 'ativo', l.ativo, 'snapshot', l.snapshot, 'config', l.config,
           'empresa', jsonb_build_object('nome', t.nome, 'logo_url', t.logo_url))
  from public.public_links l join public.tenants t on t.id = l.tenant_id
  where l.slug = p_slug
$$;

-- 6) Página pública: envio da resposta (anônimo) + fila de e-mails
create or replace function public.public_submit(p_slug text, p_ident jsonb, p_respostas jsonb, p_resultado jsonb default null, p_consent text default null, p_ua text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.public_links; emp public.tenants; c jsonb; modo text; campo jsonb; v text; rid uuid; ident jsonb := '{}'::jsonb;
        nome text; email text; corpo text; n int := 0; adm text; res_html text := '';
begin
  select * into l from public.public_links where slug = p_slug;
  if l.id is null or not l.ativo then raise exception 'Este diagnóstico não está disponível.'; end if;
  c := l.config;
  if nullif(c->>'data_inicio','') is not null and current_date < (c->>'data_inicio')::date then raise exception 'Este diagnóstico ainda não está aberto para respostas.'; end if;
  if nullif(c->>'data_limite','') is not null and current_date > (c->>'data_limite')::date then raise exception 'O prazo deste diagnóstico terminou.'; end if;
  if octet_length(coalesce(p_respostas,'{}'::jsonb)::text) > 300000 or octet_length(coalesce(p_ident,'{}'::jsonb)::text) > 20000 then raise exception 'Resposta grande demais.'; end if;
  if (select count(*) from public.public_responses where link_id = l.id and created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Muitas respostas em sequência. Tente novamente em instantes.'; end if;

  modo := coalesce(c->'identificacao'->>'modo', 'anonimo');
  if modo = 'identificado' then
    for campo in select * from jsonb_array_elements(coalesce(c->'identificacao'->'campos','[]'::jsonb)) loop
      continue when not coalesce((campo->>'ativo')::boolean, false);
      v := left(trim(coalesce(p_ident->>(campo->>'k'), '')), 500);
      if coalesce((campo->>'obrig')::boolean, false) and v = '' then raise exception 'Preencha o campo: %', campo->>'l'; end if;
      if v <> '' then ident := ident || jsonb_build_object(campo->>'k', v); end if;
    end loop;
    nome := ident->>'nome'; email := lower(ident->>'email');
    if email is not null and email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido.'; end if;
  end if;

  insert into public.public_responses (tenant_id, link_id, anonimo, identificacao, respostas, resultado, consentimento_versao, user_agent)
    values (l.tenant_id, l.id, modo <> 'identificado', ident, coalesce(p_respostas,'{}'::jsonb), p_resultado, p_consent, left(p_ua, 300))
    returning id into rid;

  select * into emp from public.tenants where id = l.tenant_id;
  if coalesce((c->>'resultado_email')::boolean, false) or coalesce((c->>'resultado_exibir')::boolean, false) then res_html := public.nx_resultado_html(p_resultado); end if;

  -- e-mail para os administradores da empresa
  corpo := '<p>Uma nova resposta foi concluída no diagnóstico <b>' || public.nx_esc(l.nome) || '</b>.</p>'
    || case when modo = 'identificado' then '<p><b>Respondente:</b> ' || public.nx_esc(coalesce(nome,'—')) || coalesce(' · ' || public.nx_esc(email), '') || '</p>' else '<p>Participação anônima.</p>' end
    || '<p><b>Data:</b> ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || '</p>'
    || '<p><b>Total de respostas pelo link:</b> ' || (select count(*) from public.public_responses where link_id = l.id) || '</p>' || res_html;
  for adm in
    select distinct lower(e) from (
      select p.email e from public.profiles p where p.tenant_id = l.tenant_id and p.ativo and p.perfil = 'dono' and p.email is not null
      union select p.email from public.profiles p where p.id = l.created_by and p.email is not null
      union select i.email from public.tenant_invites i where i.tenant_id = l.tenant_id and i.perfil = 'dono'
    ) x where e is not null
  loop
    insert into public.email_outbox (tenant_id, response_id, tipo, para, assunto, html)
      values (l.tenant_id, rid, 'admin', adm, 'Nova resposta concluída · ' || l.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Nova resposta concluída', corpo));
    n := n + 1;
  end loop;

  -- e-mail para o respondente
  if email is not null then
    corpo := '<p>Olá' || coalesce(', ' || public.nx_esc(split_part(nome,' ',1)), '') || '!</p><p>Recebemos suas respostas do diagnóstico <b>' || public.nx_esc(l.nome) || '</b>. Obrigado pela participação.</p>'
      || case when coalesce((c->>'resultado_email')::boolean, false) and res_html <> '' then '<p><b>Seu resultado</b></p>' || res_html else '' end
      || case when coalesce(c->>'mensagem_final','') <> '' then '<p style="margin-top:14px">' || public.nx_esc(c->>'mensagem_final') || '</p>' else '' end;
    insert into public.email_outbox (tenant_id, response_id, tipo, para, assunto, html)
      values (l.tenant_id, rid, 'respondente', email, 'Recebemos suas respostas · ' || l.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Diagnóstico concluído', corpo));
    n := n + 1;
  end if;

  return jsonb_build_object('id', rid, 'emails', n);
end $$;

revoke execute on function public.publish_public_link(text, text, jsonb, jsonb, boolean, uuid) from public, anon;
grant execute on function public.publish_public_link(text, text, jsonb, jsonb, boolean, uuid) to authenticated;
revoke execute on function public.public_instrument(text) from public;
grant execute on function public.public_instrument(text) to anon, authenticated;
revoke execute on function public.public_submit(text, jsonb, jsonb, jsonb, text, text) from public;
grant execute on function public.public_submit(text, jsonb, jsonb, jsonb, text, text) to anon, authenticated;
revoke execute on function public.nx_slug() from public, anon;
