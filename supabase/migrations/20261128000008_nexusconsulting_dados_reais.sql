-- NexusConsulting · 008 · Retira os dados de demonstração e prepara o uso só com dados reais.
-- Mantém: empresas, usuários, login, convites, permissões, políticas, tipos de diagnóstico, catálogo de serviços,
-- diagnósticos importados, links públicos, respostas pelo link, fila de e-mails e auditoria.

-- 1) Cópia de segurança do workspace antes da limpeza (lido só pelo banco)
create table if not exists public.workspace_backups (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  motivo text not null,
  state jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.workspace_backups enable row level security;
revoke all on public.workspace_backups from public, anon, authenticated;
insert into public.workspace_backups (tenant_id, motivo, state)
  select tenant_id, 'antes da remoção dos dados de demonstração', state from public.workspace_state;

-- 2) Remove as linhas criadas por seed_demo_data (podem ser recriadas com seed_demo_data se necessário)
do $$
declare t uuid;
begin
  for t in select id from public.tenants loop
    delete from public.responses where tenant_id = t;
    delete from public.campaign_invites where tenant_id = t;
    delete from public.campaigns where tenant_id = t;
    delete from public.rule_tests where tenant_id = t and instrument_id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.rules where tenant_id = t and instrument_id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.instrument_versions where tenant_id = t and instrument_id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.questions where tenant_id = t and instrument_id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.instrument_sections where tenant_id = t and instrument_id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.instruments where tenant_id = t and id not in (select instrument_id from public.instrument_imports where instrument_id is not null);
    delete from public.cycle_participants where tenant_id = t;
    delete from public.cycles where tenant_id = t;
    delete from public.competencies where tenant_id = t;
    delete from public.time_entries where tenant_id = t;
    delete from public.project_tasks where tenant_id = t;
    delete from public.projects where tenant_id = t;
    delete from public.contract_installments where tenant_id = t;
    delete from public.contracts where tenant_id = t;
    delete from public.opportunities where tenant_id = t;
    delete from public.events where tenant_id = t;
    delete from public.employees where tenant_id = t;
    delete from public.units where tenant_id = t;
    delete from public.control_evidences where tenant_id = t;
    delete from public.controls where tenant_id = t;
    delete from public.action_plans where tenant_id = t;
    delete from public.progress_snapshots where tenant_id = t;
    delete from public.notifications where tenant_id = t;
    delete from public.user_clients where tenant_id = t;
    delete from public.clients where tenant_id = t;
  end loop;
end $$;

-- 3) Convite de usuário pela própria empresa (perfil com a permissão "acessos")
create or replace function public.tenant_invite(p_email text, p_perfil public.perfil) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); e text := lower(trim(p_email));
begin
  if t is null then raise exception 'Faça login.'; end if;
  if not public.has_cap('acessos') then raise exception 'Seu perfil não pode convidar usuários.'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido.'; end if;
  if exists (select 1 from public.profiles where lower(email) = e) then raise exception 'Este e-mail já tem conta na plataforma.'; end if;
  insert into public.tenant_invites (email, tenant_id, perfil, usado_em) values (e, t, p_perfil, null)
    on conflict (email) do update set tenant_id = excluded.tenant_id, perfil = excluded.perfil, usado_em = null, created_at = now();
  perform public.log_event('Convidou usuário', 'tenant_invites', e || ' · ' || p_perfil::text);
  return jsonb_build_object('email', e, 'perfil', p_perfil);
end $$;

-- lista convites pendentes da própria empresa
create or replace function public.tenant_invites_pendentes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('email', email, 'perfil', perfil, 'criado_em', created_at) order by created_at desc), '[]'::jsonb)
  from public.tenant_invites where tenant_id = public.current_tenant() and usado_em is null and public.is_staff()
$$;

revoke execute on function public.tenant_invite(text, public.perfil), public.tenant_invites_pendentes() from public, anon;
grant execute on function public.tenant_invite(text, public.perfil), public.tenant_invites_pendentes() to authenticated;
