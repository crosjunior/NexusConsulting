-- =====================================================================
-- NexusConsulting · 009 · Segurança (RLS + Anti-Escalação), Alta Performance
-- (Índices + InitPlan), Backend Relacional Completo e Fluxos Guiados
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) EXTENSÕES DE SCHEMA (preferências guiadas, relatórios versionados,
--    vínculo de links públicos com cliente/campanha, PGR NR-01, outbox lock)
-- ---------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  onboarding jsonb not null default '{}'::jsonb,
  ui_prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists user_preferences_tenant_idx on public.user_preferences(tenant_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  instrument_id uuid references public.instruments(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  link_id uuid references public.public_links(id) on delete set null,
  titulo text not null,
  modelo text not null check (modelo in ('exec','gestor','individual','nr01')),
  recorte text,
  config jsonb not null default '{}'::jsonb,
  snapshot jsonb not null default '{}'::jsonb,
  html text not null,
  sha256 text not null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists reports_tenant_created_idx on public.reports(tenant_id, created_at desc);
create index if not exists reports_client_idx on public.reports(client_id) where client_id is not null;

alter table public.public_links
  add column if not exists client_id uuid references public.clients(id) on delete set null,
  add column if not exists campaign_id uuid references public.campaigns(id) on delete set null;

alter table public.workspace_state
  add column if not exists version int not null default 1;

alter table public.nr01_risks
  add column if not exists probabilidade int check (probabilidade is null or probabilidade between 1 and 5),
  add column if not exists severidade int check (severidade is null or severidade between 1 and 5),
  add column if not exists fator_risco text,
  add column if not exists medidas_controle text,
  add column if not exists proxima_revisao date;

alter table public.email_outbox
  add column if not exists claimed_at timestamptz;

do $$ begin
  alter table public.email_outbox drop constraint if exists email_outbox_status_check;
  alter table public.email_outbox add constraint email_outbox_status_check
    check (status in ('pendente','processando','enviado','erro'));
exception when others then null; end $$;

-- ---------------------------------------------------------------------
-- 2) HARDENING DAS FUNÇÕES DE CONTEXTO E TRIGGERS
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

-- Usuário desativado (ativo = false) perde imediatamente acesso ao tenant
create or replace function public.current_tenant() returns uuid
language sql stable security definer set search_path = public as $$
  select tenant_id from public.profiles where id = auth.uid() and ativo = true
$$;

create or replace function public.current_perfil() returns public.perfil
language sql stable security definer set search_path = public as $$
  select perfil from public.profiles where id = auth.uid() and ativo = true
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and ativo = true and perfil in ('dono','consultor','analista')
  )
$$;

create or replace function public.has_cap(cap text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p public.profiles; r public.permissoes;
begin
  select * into p from public.profiles where id = auth.uid() and ativo = true;
  if p.id is null then return false; end if;
  if p.perfil = 'dono' then return true; end if;
  select * into r from public.permissoes where tenant_id = p.tenant_id and perfil = p.perfil;
  if not found then return false; end if;
  return case cap
    when 'editar'                  then r.editar
    when 'publicar'                then r.publicar
    when 'exportar'                then r.exportar
    when 'acessos'                 then r.acessos
    when 'financeiro'              then r.financeiro
    when 'respostas_identificadas' then r.respostas_identificadas
    when 'liberar_resultados'      then r.liberar_resultados
    else false
  end;
end $$;

create or replace function public.client_ok(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select cid is null or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.ativo = true and (
      (p.perfil in ('dono','consultor','analista') and p.todos_clientes)
      or exists (
        select 1 from public.user_clients uc
        where uc.user_id = p.id and uc.client_id = cid and uc.tenant_id = p.tenant_id
      )
    )
  )
$$;

-- Corrige vazamento cross-tenant em contrato_vigente
create or replace function public.contrato_vigente(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contracts
    where client_id = cid
      and tenant_id = public.current_tenant()
      and status = 'assinado'
      and (fim is null or fim >= current_date)
  )
$$;

-- Impede auto-escalação de privilégio em profiles (perfil, todos_clientes, ativo, mfa_exigido, tenant_id)
create or replace function public.protect_profile_escalation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Permite alterações internas de service_role / funções administrativas sem auth.uid() ou admin global
  if auth.uid() is null or current_setting('role', true) = 'service_role' or public.is_platform_admin() then
    return new;
  end if;
  if not public.has_cap('acessos') then
    if new.tenant_id is distinct from old.tenant_id
       or new.perfil is distinct from old.perfil
       or new.todos_clientes is distinct from old.todos_clientes
       or new.ativo is distinct from old.ativo
       or new.mfa_exigido is distinct from old.mfa_exigido then
      raise exception 'Sem permissão para alterar perfil, empresa ou status de acesso.';
    end if;
  else
    -- Mesmo com permissão de acessos, não pode mover usuário para outro tenant
    if new.tenant_id is distinct from old.tenant_id then
      raise exception 'Troca de empresa restrita ao administrador global.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_profile_escalation on public.profiles;
create trigger trg_protect_profile_escalation
  before update on public.profiles
  for each row execute function public.protect_profile_escalation();

-- Corrige sum_contract_hours para também recalcular em DELETE e troca de contrato
create or replace function public.sum_contract_hours() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid_new uuid; cid_old uuid;
begin
  if tg_op in ('INSERT','UPDATE') then
    cid_new := coalesce(new.contract_id, (select contract_id from public.projects where id = new.project_id));
    if cid_new is not null then
      update public.contracts set horas_consumidas = coalesce((
        select sum(t.horas) from public.time_entries t
        left join public.projects p on p.id = t.project_id
        where coalesce(t.contract_id, p.contract_id) = cid_new
      ), 0) where id = cid_new;
    end if;
  end if;
  if tg_op in ('UPDATE','DELETE') then
    cid_old := coalesce(old.contract_id, (select contract_id from public.projects where id = old.project_id));
    if cid_old is not null and cid_old is distinct from cid_new then
      update public.contracts set horas_consumidas = coalesce((
        select sum(t.horas) from public.time_entries t
        left join public.projects p on p.id = t.project_id
        where coalesce(t.contract_id, p.contract_id) = cid_old
      ), 0) where id = cid_old;
    end if;
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists trg_hours on public.time_entries;
create trigger trg_hours after insert or update or delete on public.time_entries
  for each row execute function public.sum_contract_hours();

-- Corrige anonymize_employee (SECURITY DEFINER com validação de permissão para realmente desvincular responses)
drop function if exists public.anonymize_employee(uuid, text);
create or replace function public.anonymize_employee(p_employee_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); e public.employees;
begin
  if t is null or not public.has_cap('editar') then
    raise exception 'Sem permissão para anonimizar colaborador.';
  end if;
  select * into e from public.employees where id = p_employee_id and tenant_id = t;
  if e.id is null then raise exception 'Colaborador não encontrado.'; end if;
  if not public.client_ok(e.client_id) then raise exception 'Sem acesso a este cliente.'; end if;
  update public.employees
    set nome = 'Anonimizado #' || left(id::text, 8), email = null, cpf_enc = null, ativo = false, anonimizado = true, updated_at = now()
    where id = p_employee_id and tenant_id = t;
  update public.responses set employee_id = null where employee_id = p_employee_id and tenant_id = t;
  perform public.log_event('Anonimizou colaborador (LGPD RN-13)', 'employees', left(p_employee_id::text, 8));
end $$;

-- Corrige tenant_invite: sem sobrescrita cross-tenant, sem oracle de e-mail e com suporte a p_client_ids
drop function if exists public.tenant_invite(text, public.perfil);
create or replace function public.tenant_invite(p_email text, p_perfil public.perfil, p_client_ids uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); e text := lower(trim(p_email)); existing public.tenant_invites;
begin
  if t is null then raise exception 'Faça login.'; end if;
  if not public.has_cap('acessos') then raise exception 'Seu perfil não pode convidar usuários.'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido.'; end if;
  if exists (select 1 from public.profiles where lower(email) = e and tenant_id = t) then
    raise exception 'Este e-mail já faz parte da sua empresa.';
  end if;
  select * into existing from public.tenant_invites where lower(email) = e;
  if existing.email is not null and existing.tenant_id <> t and existing.usado_em is null then
    raise exception 'Não foi possível registrar o convite para este e-mail. Verifique se o endereço está correto.';
  end if;
  if existing.email is not null and existing.tenant_id = t then
    update public.tenant_invites set perfil = p_perfil, client_ids = coalesce(p_client_ids, '{}'), usado_em = null, created_at = now()
      where lower(email) = e and tenant_id = t;
  else
    insert into public.tenant_invites (email, tenant_id, perfil, client_ids, usado_em)
      values (e, t, p_perfil, coalesce(p_client_ids, '{}'), null);
  end if;
  perform public.log_event('Convidou usuário', 'tenant_invites', e || ' · ' || p_perfil::text);
  return jsonb_build_object('email', e, 'perfil', p_perfil);
end $$;

-- Mantém compatibilidade com assinatura antiga de 2 parâmetros
drop function if exists public.tenant_invite(text, public.perfil);

-- Corrige save_workspace_state: exige capacidade 'editar', limite de 5MB e controle de versão
create or replace function public.save_workspace_state(p_state jsonb, p_versao text default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); ts timestamptz := now();
begin
  if t is null then raise exception 'Usuário sem consultoria ativa.'; end if;
  if not public.has_cap('editar') then raise exception 'Seu perfil tem acesso somente leitura e não pode alterar o workspace.'; end if;
  if octet_length(coalesce(p_state, '{}'::jsonb)::text) > 5242880 then
    raise exception 'Estado do workspace excede o limite de 5 MB.';
  end if;
  insert into public.workspace_state (tenant_id, state, app_versao, updated_by, updated_at, version)
    values (t, p_state, p_versao, auth.uid(), ts, 1)
    on conflict (tenant_id) do update
      set state = excluded.state,
          app_versao = coalesce(excluded.app_versao, workspace_state.app_versao),
          updated_by = auth.uid(),
          updated_at = ts,
          version = workspace_state.version + 1;
  return ts;
end $$;

-- Corrige create_plans_for_expired_controls (sem colisão de código no mesmo dia)
create or replace function public.create_plans_for_expired_controls() returns int
language plpgsql security invoker set search_path = public as $$
declare c record; n int := 0; base_cod text; seq int;
begin
  if not public.has_cap('editar') then raise exception 'Sem permissão para gerar planos de ação.'; end if;
  for c in select * from public.v_controls where status_efetivo = 'vencido' loop
    if not exists (select 1 from public.action_plans where control_id = c.id and status <> 'concluido') then
      base_cod := 'PA-' || to_char(current_date, 'YYMMDD') || '-';
      select coalesce(max(nullif(regexp_replace(codigo, '^' || base_cod, ''), '')::int), 0) + 1
        into seq
        from public.action_plans
        where tenant_id = c.tenant_id and codigo like base_cod || '%' and codigo ~ ('^' || base_cod || '[0-9]+$');
      insert into public.action_plans (tenant_id, codigo, control_id, titulo, responsavel, prazo, prioridade, status, criterio_conclusao)
        values (c.tenant_id, base_cod || seq, c.id, 'Renovar controle vencido: ' || c.nome, coalesce(c.responsavel, 'Responsável'), current_date + 7, 'alta', 'planejado', 'Nova evidência anexada e validade renovada');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Corrige campaign_results: VOLATILE (evita erro 0A000) + protege k-anonimato na base total
create or replace function public.campaign_results(p_campaign uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare cp public.campaigns; inst public.instruments; res jsonb; n_total int;
begin
  select * into cp from public.campaigns where id = p_campaign and tenant_id = public.current_tenant();
  if cp.id is null or not public.client_ok(cp.client_id) then raise exception 'Campanha não encontrada.'; end if;
  select * into inst from public.instruments where id = cp.instrument_id;

  select count(*) into n_total from public.responses where campaign_id = cp.id and concluida;

  if inst.anonimo and n_total < cp.k_anonimato then
    perform public.log_event('Consultou resultados da campanha (abaixo do limiar k)', 'campaigns', cp.nome);
    return jsonb_build_object(
      'campanha', cp.nome, 'base_valida', n_total, 'volume', cp.volume, 'k', cp.k_anonimato,
      'oculto_k', true, 'indice', null, 'favorabilidade', null, 'enps', null,
      'dimensoes', '[]'::jsonb, 'por_unidade', '[]'::jsonb
    );
  end if;

  with base as (
    select r.id rid, r.unidade, q.id qid, coalesce(s.dimensao, s.nome) dim, q.tipo,
           public.score_answer(q.tipo, q.item_reverso, q.escala_min, q.escala_max, r.respostas->q.id::text) sc,
           r.respostas->>q.id::text raw
    from public.responses r
    join public.questions q on q.instrument_id = cp.instrument_id
    join public.instrument_sections s on s.id = q.section_id
    where r.campaign_id = cp.id and r.concluida
  ),
  dims as (
    select dim, round(((avg(sc)-1)/4)*100, 1) pct, round(avg((sc>=4)::int)*100, 1) fav, count(sc) n
    from base where sc is not null and tipo <> 'nps' group by dim
  ),
  unid as (
    select unidade, count(distinct rid) n,
           case when not inst.anonimo or count(distinct rid) >= cp.k_anonimato then round(((avg(sc)-1)/4)*100, 1) end pct
    from base where sc is not null group by unidade
  ),
  nps as (
    select round((avg((raw::numeric>=9)::int) - avg((raw::numeric<=6)::int))*100, 1) v
    from base where tipo = 'nps' and raw ~ '^[0-9]+$'
  )
  select jsonb_build_object(
    'campanha', cp.nome, 'base_valida', n_total, 'volume', cp.volume, 'k', cp.k_anonimato,
    'oculto_k', false,
    'indice', (select round(avg(pct), 1) from dims),
    'favorabilidade', (select round(avg((sc>=4)::int)*100, 1) from base where sc is not null and tipo <> 'nps'),
    'enps', (select v from nps),
    'dimensoes', coalesce((select jsonb_agg(to_jsonb(dims)) from dims), '[]'::jsonb),
    'por_unidade', coalesce((select jsonb_agg(jsonb_build_object('unidade', unidade, 'n', case when inst.anonimo and n < cp.k_anonimato then null else n end, 'oculto', inst.anonimo and n < cp.k_anonimato, 'pct', pct)) from unid), '[]'::jsonb)
  ) into res;

  perform public.log_event('Consultou resultados da campanha', 'campaigns', cp.nome);
  return res;
end $$;

-- Corrige save_draft e submit_response (verifica acesso, limite de payload e lock FOR UPDATE contra race condition)
drop function if exists public.save_draft(text, jsonb, boolean);
create or replace function public.save_draft(p_token text, p_respostas jsonb, p_consent boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare cp public.campaigns;
begin
  if octet_length(coalesce(p_respostas, '{}'::jsonb)::text) > 300000 then
    raise exception 'Payload excede o limite permitido.';
  end if;
  select cp2.* into cp
  from public.campaigns cp2
  left join public.campaign_invites i on i.campaign_id = cp2.id and i.token = p_token
  where (i.id is not null or (cp2.public_slug = p_token and cp2.acesso in ('link_publico','qr_quiosque')))
    and cp2.status = 'ativa'
  limit 1;
  if cp.id is null then raise exception 'Pesquisa indisponível.'; end if;
  -- Em links compartilhados não grava rascunho compartilhado por slug para evitar sobrescrita entre respondentes
  if cp.public_slug = p_token then return; end if;
  insert into public.response_drafts (token, tenant_id, campaign_id, respostas, consentimento, updated_at)
    values (p_token, cp.tenant_id, cp.id, coalesce(p_respostas, '{}'::jsonb), p_consent, now())
    on conflict (token) do update set respostas = excluded.respostas, consentimento = excluded.consentimento, updated_at = now();
end $$;

drop function if exists public.submit_response(text, jsonb, text, text);
create or replace function public.submit_response(p_token text, p_respostas jsonb, p_unidade text default null, p_consent_versao text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare cp public.campaigns; inv public.campaign_invites; inst public.instruments; rid uuid;
begin
  if octet_length(coalesce(p_respostas, '{}'::jsonb)::text) > 300000 then
    raise exception 'Payload excede o limite permitido.';
  end if;
  select * into inv from public.campaign_invites where token = p_token for update;
  if inv.id is not null then
    if inv.respondido then raise exception 'Este convite já foi respondido.'; end if;
    select * into cp from public.campaigns where id = inv.campaign_id;
  else
    select * into cp from public.campaigns where public_slug = p_token and acesso in ('link_publico','qr_quiosque');
  end if;
  if cp.id is null or cp.status <> 'ativa' then raise exception 'Pesquisa indisponível.'; end if;
  if cp.prazo is not null and cp.prazo < current_date then raise exception 'Prazo encerrado.'; end if;
  select * into inst from public.instruments where id = cp.instrument_id;
  insert into public.responses (tenant_id, campaign_id, versao, token_hash, employee_id, unidade, respostas, concluida, consentimento_versao)
    values (cp.tenant_id, cp.id, cp.versao,
            encode(digest(p_token || cp.id::text || coalesce(inv.id::text, gen_random_uuid()::text), 'sha256'), 'hex'),
            case when inst.anonimo then null else inv.employee_id end,
            coalesce(p_unidade, (select u.nome from public.employees e join public.units u on u.id = e.unit_id where e.id = inv.employee_id)),
            coalesce(p_respostas, '{}'::jsonb), true, p_consent_versao)
    returning id into rid;
  if inv.id is not null then update public.campaign_invites set respondido = true where id = inv.id; end if;
  delete from public.response_drafts where token = p_token;
  return rid;
end $$;

-- ---------------------------------------------------------------------
-- 3) PONTUAÇÃO SERVER-SIDE + HARDENING DE LINK PÚBLICO (public_instrument / publish_public_link / public_submit)
-- ---------------------------------------------------------------------
create or replace function public.nx_compute_result(p_snapshot jsonb, p_respostas jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare
  sec jsonb; q jsonb; dim_nome text; raw_val jsonb; txt text; num_v numeric; sc numeric;
  mn numeric; mx numeric; rev boolean; tipo text;
  dim_scores jsonb := '{}'::jsonb;
  dim_entry record;
  dims_arr jsonb := '[]'::jsonb;
  geral_sum numeric := 0; geral_cnt int := 0;
  fav_cnt int := 0; fav_tot int := 0;
  enps_prom int := 0; enps_det int := 0; enps_tot int := 0;
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot->'secoes') <> 'array' then
    return null;
  end if;

  for sec in select * from jsonb_array_elements(p_snapshot->'secoes') loop
    if coalesce((sec->>'peso')::numeric, 1) = 0 then continue; end if;
    dim_nome := coalesce(nullif(trim(sec->>'dim'), ''), nullif(trim(sec->>'dimensao'), ''), nullif(trim(sec->>'nome'), ''), 'Geral');
    if jsonb_typeof(sec->'perguntas') <> 'array' then continue; end if;

    for q in select * from jsonb_array_elements(sec->'perguntas') loop
      raw_val := p_respostas -> (q->>'id');
      if raw_val is null or raw_val = 'null'::jsonb then continue; end if;
      txt := trim(both '"' from raw_val::text);
      if txt = '' or txt = 'N/A' then continue; end if;
      tipo := coalesce(q->>'tipo', 'escala5');
      rev := coalesce((q->>'rev')::boolean, (q->>'item_reverso')::boolean, false);
      sc := null;

      if tipo = 'nps' then
        if txt ~ '^[0-9]+(\.[0-9]+)?$' then
          num_v := txt::numeric;
          enps_tot := enps_tot + 1;
          if num_v >= 9 then enps_prom := enps_prom + 1;
          elsif num_v <= 6 then enps_det := enps_det + 1; end if;
        end if;
        continue;
      elsif tipo = 'escala5' then
        if txt ~ '^[0-9]+(\.[0-9]+)?$' then
          num_v := txt::numeric;
          sc := case when rev then 6 - num_v else num_v end;
        end if;
      elsif tipo = 'escala10' then
        if txt ~ '^[0-9]+(\.[0-9]+)?$' then
          num_v := txt::numeric;
          sc := 1 + ((case when rev then 10 - num_v else num_v end) / 10.0) * 4.0;
        end if;
      elsif tipo = 'escala' then
        if txt ~ '^[0-9]+(\.[0-9]+)?$' then
          mn := coalesce((q->>'min')::numeric, (q->>'escala_min')::numeric, 1);
          mx := coalesce((q->>'max')::numeric, (q->>'escala_max')::numeric, 7);
          num_v := txt::numeric;
          if mx > mn then
            sc := 1 + (case when rev then (mx - num_v)/(mx - mn) else (num_v - mn)/(mx - mn) end) * 4.0;
          end if;
        end if;
      elsif tipo = 'simnao' then
        if txt in ('Sim','Não') then
          sc := case when (txt = 'Sim') <> rev then 5 else 1 end;
        end if;
      elsif tipo = 'snp' then
        sc := case txt when 'Sim' then 5 when 'Parcialmente' then 3 when 'Não' then 1 else null end;
      elsif tipo = 'snp_inv' then
        sc := case txt when 'Não' then 5 when 'Parcialmente' then 3 when 'Sim' then 1 else null end;
      end if;

      if sc is not null then
        sc := greatest(1, least(5, sc));
        fav_tot := fav_tot + 1;
        if sc >= 4 then fav_cnt := fav_cnt + 1; end if;
        dim_scores := jsonb_set(
          dim_scores,
          array[dim_nome],
          coalesce(dim_scores->dim_nome, '[]'::jsonb) || to_jsonb(sc),
          true
        );
      end if;
    end loop;
  end loop;

  for dim_entry in select key as d, value as arr from jsonb_each(dim_scores) loop
    select round(((avg(v::numeric) - 1) / 4.0) * 100, 1) into sc
    from jsonb_array_elements_text(dim_entry.arr) v;
    if sc is not null then
      dims_arr := dims_arr || jsonb_build_object('d', dim_entry.d, 'pct', sc, 'n', jsonb_array_length(dim_entry.arr));
      geral_sum := geral_sum + sc;
      geral_cnt := geral_cnt + 1;
    end if;
  end loop;

  if geral_cnt = 0 and enps_tot = 0 then return null; end if;

  return jsonb_build_object(
    'dims', dims_arr,
    'geral', case when geral_cnt > 0 then round(geral_sum / geral_cnt, 1) else null end,
    'fav', case when fav_tot > 0 then round((fav_cnt::numeric / fav_tot) * 100, 1) else null end,
    'enps', case when enps_tot > 0 then round(((enps_prom - enps_det)::numeric / enps_tot) * 100, 1) else null end
  );
end $$;

-- public_instrument não vaza snapshot quando link está inativo
create or replace function public.public_instrument(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when l.ativo then jsonb_build_object(
      'slug', l.slug, 'nome', l.nome, 'ativo', true, 'snapshot', l.snapshot, 'config', l.config,
      'empresa', jsonb_build_object('nome', t.nome, 'logo_url', t.logo_url)
    )
    else jsonb_build_object(
      'slug', l.slug, 'nome', l.nome, 'ativo', false, 'snapshot', null, 'config', '{}'::jsonb,
      'empresa', jsonb_build_object('nome', t.nome, 'logo_url', t.logo_url)
    )
  end
  from public.public_links l join public.tenants t on t.id = l.tenant_id
  where l.slug = p_slug
$$;

-- publish_public_link valida pertencimento de p_instrument_id e p_client_id ao tenant
create or replace function public.publish_public_link(
  p_ref text, p_nome text, p_snapshot jsonb, p_config jsonb,
  p_ativo boolean default true, p_instrument_id uuid default null, p_client_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); l public.public_links; s text; valid_inst uuid; valid_cli uuid;
begin
  if t is null then raise exception 'Faça login para compartilhar o diagnóstico.'; end if;
  if not (public.has_cap('publicar') or public.has_cap('editar')) then raise exception 'Seu perfil não pode compartilhar diagnósticos.'; end if;
  if coalesce(trim(p_ref),'') = '' or coalesce(trim(p_nome),'') = '' then raise exception 'Diagnóstico inválido.'; end if;
  if octet_length(p_snapshot::text) > 1500000 then raise exception 'Diagnóstico grande demais para o link público.'; end if;

  if p_instrument_id is not null then
    select id into valid_inst from public.instruments where id = p_instrument_id and tenant_id = t;
    if valid_inst is null then raise exception 'Instrumento inválido para esta empresa.'; end if;
  end if;
  if p_client_id is not null then
    select id into valid_cli from public.clients where id = p_client_id and tenant_id = t;
    if valid_cli is null or not public.client_ok(valid_cli) then raise exception 'Cliente inválido para esta empresa.'; end if;
  end if;

  select * into l from public.public_links where tenant_id = t and instrument_ref = p_ref;
  if l.id is null then
    loop s := public.nx_slug(); exit when not exists (select 1 from public.public_links where slug = s); end loop;
    insert into public.public_links (tenant_id, instrument_id, client_id, instrument_ref, slug, nome, snapshot, config, ativo)
      values (t, valid_inst, valid_cli, p_ref, s, p_nome, p_snapshot, coalesce(p_config,'{}'::jsonb), coalesce(p_ativo,true)) returning * into l;
    perform public.log_event('Gerou link público do diagnóstico', 'public_links', p_nome || ' · ' || s);
  else
    update public.public_links
      set nome = p_nome, snapshot = p_snapshot, config = coalesce(p_config, config), ativo = coalesce(p_ativo, ativo),
          instrument_id = coalesce(valid_inst, instrument_id),
          client_id = coalesce(valid_cli, client_id),
          updated_at = now()
      where id = l.id returning * into l;
  end if;

  if valid_inst is not null then
    update public.instruments set public_slug = l.slug,
      descricao = coalesce(p_config->>'descricao', descricao), objetivo = p_config->>'objetivo',
      tempo_minutos = coalesce((p_config->>'tempo_minutos')::int, 0),
      data_inicio = nullif(p_config->>'data_inicio','')::date, data_limite = nullif(p_config->>'data_limite','')::date,
      identificacao = coalesce(p_config->'identificacao', identificacao),
      anonimo = coalesce(p_config->'identificacao'->>'modo','anonimo') = 'anonimo',
      resultado_exibir = coalesce((p_config->>'resultado_exibir')::boolean, false),
      resultado_email = coalesce((p_config->>'resultado_email')::boolean, false),
      mensagem_final = p_config->>'mensagem_final'
    where id = valid_inst and tenant_id = t;
  end if;

  return jsonb_build_object('id', l.id, 'slug', l.slug, 'ativo', l.ativo,
    'respostas', (select count(*) from public.public_responses where link_id = l.id));
end $$;

drop function if exists public.publish_public_link(text, text, jsonb, jsonb, boolean, uuid);

-- public_submit calcula resultado SERVER-SIDE (ignora p_resultado forjado), registra consentimento e reforça rate limit
create or replace function public.public_submit(
  p_slug text, p_ident jsonb, p_respostas jsonb,
  p_resultado jsonb default null, p_consent text default null, p_ua text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l public.public_links; emp public.tenants; c jsonb; modo text; campo jsonb; v text;
  rid uuid; ident jsonb := '{}'::jsonb; nome text; email text; corpo text; n int := 0;
  adm text; res_calc jsonb; res_html text := '';
begin
  select * into l from public.public_links where slug = p_slug;
  if l.id is null or not l.ativo then raise exception 'Este diagnóstico não está disponível.'; end if;
  c := l.config;
  if nullif(c->>'data_inicio','') is not null and current_date < (c->>'data_inicio')::date then raise exception 'Este diagnóstico ainda não está aberto para respostas.'; end if;
  if nullif(c->>'data_limite','') is not null and current_date > (c->>'data_limite')::date then raise exception 'O prazo deste diagnóstico terminou.'; end if;
  if octet_length(coalesce(p_respostas,'{}'::jsonb)::text) > 300000 or octet_length(coalesce(p_ident,'{}'::jsonb)::text) > 20000 then raise exception 'Resposta grande demais.'; end if;
  if (select count(*) from public.public_responses where link_id = l.id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Muitas respostas em sequência. Tente novamente em instantes.';
  end if;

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

  -- Calcula pontuação sempre no servidor a partir do snapshot imutável
  res_calc := public.nx_compute_result(l.snapshot, coalesce(p_respostas, '{}'::jsonb));

  insert into public.public_responses (tenant_id, link_id, anonimo, identificacao, respostas, resultado, consentimento_versao, user_agent)
    values (l.tenant_id, l.id, modo <> 'identificado', ident, coalesce(p_respostas,'{}'::jsonb), res_calc, p_consent, left(p_ua, 300))
    returning id into rid;

  -- Registra aceite LGPD na tabela de consentimentos (RN-12)
  if coalesce(p_consent, '') <> '' then
    insert into public.consents (tenant_id, client_id, titular, finalidade, termo_versao)
      values (l.tenant_id, l.client_id, coalesce(nullif(nome,''), 'Respondente anônimo · ' || left(rid::text, 8)),
              coalesce(nullif(c->>'finalidade',''), 'Diagnóstico organizacional · ' || l.nome), p_consent);
  end if;

  select * into emp from public.tenants where id = l.tenant_id;
  if coalesce((c->>'resultado_email')::boolean, false) or coalesce((c->>'resultado_exibir')::boolean, false) then
    res_html := public.nx_resultado_html(res_calc);
  end if;

  corpo := '<p>Uma nova resposta foi concluída no diagnóstico <b>' || public.nx_esc(l.nome) || '</b>.</p>'
    || case when modo = 'identificado' then '<p><b>Respondente:</b> ' || public.nx_esc(coalesce(nome,'—')) || coalesce(' · ' || public.nx_esc(email), '') || '</p>' else '<p>Participação anônima.</p>' end
    || '<p><b>Data:</b> ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || '</p>'
    || '<p><b>Total de respostas pelo link:</b> ' || (select count(*) from public.public_responses where link_id = l.id) || '</p>' || res_html;

  for adm in
    select distinct lower(e) from (
      select p.email e from public.profiles p where p.tenant_id = l.tenant_id and p.ativo and p.perfil = 'dono' and p.email is not null
      union select p.email from public.profiles p where p.id = l.created_by and p.ativo and p.email is not null
    ) x where e is not null
  loop
    insert into public.email_outbox (tenant_id, response_id, tipo, para, assunto, html)
      values (l.tenant_id, rid, 'admin', adm, 'Nova resposta concluída · ' || l.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Nova resposta concluída', corpo));
    n := n + 1;
  end loop;

  if email is not null then
    corpo := '<p>Olá' || coalesce(', ' || public.nx_esc(split_part(nome,' ',1)), '') || '!</p><p>Recebemos suas respostas do diagnóstico <b>' || public.nx_esc(l.nome) || '</b>. Obrigado pela participação.</p>'
      || case when coalesce((c->>'resultado_email')::boolean, false) and res_html <> '' then '<p><b>Seu resultado</b></p>' || res_html else '' end
      || case when coalesce(c->>'mensagem_final','') <> '' then '<p style="margin-top:14px">' || public.nx_esc(c->>'mensagem_final') || '</p>' else '' end;
    insert into public.email_outbox (tenant_id, response_id, tipo, para, assunto, html)
      values (l.tenant_id, rid, 'respondente', email, 'Recebemos suas respostas · ' || l.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Diagnóstico concluído', corpo));
    n := n + 1;
  end if;

  return jsonb_build_object('id', rid, 'emails', n, 'resultado', case when coalesce((c->>'resultado_exibir')::boolean, false) then res_calc else null end);
end $$;

-- Claim atômico para nx-email (evita disparos duplicados em concorrência)
create or replace function public.nx_claim_email_outbox(p_response_id uuid default null, p_limit int default 20)
returns setof public.email_outbox
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select id from public.email_outbox
    where (
        status = 'pendente'
        or (status = 'processando' and claimed_at < now() - interval '5 minutes')
      )
      and tentativas < 5
      and (p_response_id is null or response_id = p_response_id)
    order by created_at
    limit greatest(1, least(coalesce(p_limit, 20), 50))
    for update skip locked
  )
  update public.email_outbox e
    set status = 'processando', claimed_at = now()
    from picked
    where e.id = picked.id
  returning e.*;
end $$;

-- ---------------------------------------------------------------------
-- 4) RLS ENDURECIDA E OTIMIZADA COM INITPLAN ((select ...))
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  col text;
  com_cliente text[] := array['clients','contacts','units','employees','opportunities','proposals','contracts','projects','deliverables','events',
     'campaigns','consents','diagnostic_applications','cycles','disc_results','job_roles','trainings','pdis','nr01_inventories','documents','action_plans'];
  leitura_cliente text[] := array['clients','proposals','contracts','projects','deliverables','campaigns','action_plans','pdis','trainings','documents'];
  so_equipe text[] := array['services','service_steps','opportunity_interactions','proposal_items','contract_signers','contract_amendments',
     'project_tasks','project_minutes','time_entries','instruments','instrument_sections','questions','rules','rule_tests','instrument_versions','method_scenario_runs','simulations',
     'campaign_invites','cycle_participants','evaluations','calibrations','ninebox_moves','competencies','job_role_competencies','competency_assessments',
     'training_attendance','pdi_actions','one_on_ones','mentorships','nr01_risks','nr01_report_versions','controls','control_evidences','directory_people',
     'action_history','progress_snapshots','notification_rules','notifications','ai_runs'];
begin
  foreach t in array com_cliente loop
    col := case when t = 'clients' then 'id' else 'client_id' end;
    execute format('drop policy if exists p_sel on public.%I; drop policy if exists p_ins on public.%I; drop policy if exists p_upd on public.%I; drop policy if exists p_del on public.%I;', t, t, t, t);
    execute format(
      'create policy p_sel on public.%I for select to authenticated using (tenant_id = (select public.current_tenant()) and public.client_ok(%I) and ((select public.is_staff()) or %L = any(%L::text[])) %s)',
      t, col, t, leitura_cliente,
      case when t = 'documents' then 'and ((select public.is_staff()) or permissao = ''compartilhado'')' else '' end
    );
    execute format(
      'create policy p_ins on public.%I for insert to authenticated with check (tenant_id = (select public.current_tenant()) and (select public.has_cap(''editar'')) and public.client_ok(%I))',
      t, col
    );
    execute format(
      'create policy p_upd on public.%I for update to authenticated using (tenant_id = (select public.current_tenant()) and public.client_ok(%I) and ((select public.has_cap(''editar'')) or %L in (''deliverables'',''proposals''))) with check (tenant_id = (select public.current_tenant()) and public.client_ok(%I))',
      t, col, t, col
    );
    execute format(
      'create policy p_del on public.%I for delete to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap(''editar'')) and public.client_ok(%I))',
      t, col
    );
  end loop;

  foreach t in array so_equipe loop
    execute format('drop policy if exists p_sel on public.%I; drop policy if exists p_ins on public.%I; drop policy if exists p_upd on public.%I; drop policy if exists p_del on public.%I;', t, t, t, t);
    execute format('create policy p_sel on public.%I for select to authenticated using (tenant_id = (select public.current_tenant()) and (select public.is_staff()))', t);
    execute format('create policy p_ins on public.%I for insert to authenticated with check (tenant_id = (select public.current_tenant()) and (select public.has_cap(''editar'')))', t);
    execute format('create policy p_upd on public.%I for update to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap(''editar''))) with check (tenant_id = (select public.current_tenant()))', t);
    execute format('create policy p_del on public.%I for delete to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap(''editar'')))', t);
  end loop;
end $$;

-- user_clients: gestão restrita a quem tem capacidade 'acessos' (bloqueia auto-escopo)
drop policy if exists p_sel on public.user_clients;
drop policy if exists p_ins on public.user_clients;
drop policy if exists p_upd on public.user_clients;
drop policy if exists p_del on public.user_clients;
create policy p_sel on public.user_clients for select to authenticated
  using (tenant_id = (select public.current_tenant()) and (user_id = (select auth.uid()) or (select public.has_cap('acessos'))));
create policy p_ins on public.user_clients for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('acessos')));
create policy p_upd on public.user_clients for update to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('acessos')))
  with check (tenant_id = (select public.current_tenant()));
create policy p_del on public.user_clients for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('acessos')));

-- instrument_versions: apenas quem tem 'publicar'
drop policy if exists p_ins on public.instrument_versions;
create policy p_ins on public.instrument_versions for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('publicar')));

-- action_plans: gestor também atualiza planos do próprio cliente (sem mover de cliente)
drop policy if exists p_upd on public.action_plans;
create policy p_upd on public.action_plans for update to authenticated
  using (tenant_id = (select public.current_tenant()) and public.client_ok(client_id) and ((select public.has_cap('editar')) or (select public.current_perfil()) = 'gestor'))
  with check (tenant_id = (select public.current_tenant()) and public.client_ok(client_id));

-- contracts: escrita exige 'financeiro' ou 'editar' (leitura financeira respeita 'financeiro' ou RH Cliente do cliente)
drop policy if exists p_ins on public.contracts;
drop policy if exists p_upd on public.contracts;
drop policy if exists p_del on public.contracts;
create policy p_ins on public.contracts for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('financeiro')) and public.client_ok(client_id));
create policy p_upd on public.contracts for update to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('financeiro')) and public.client_ok(client_id))
  with check (tenant_id = (select public.current_tenant()) and public.client_ok(client_id));
create policy p_del on public.contracts for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('financeiro')) and public.client_ok(client_id));

-- tenants / profiles / permissoes / politicas com InitPlan
drop policy if exists p_sel on public.tenants;
drop policy if exists p_upd on public.tenants;
create policy p_sel on public.tenants for select to authenticated using (id = (select public.current_tenant()));
create policy p_upd on public.tenants for update to authenticated using (id = (select public.current_tenant()) and (select public.current_perfil()) = 'dono');

drop policy if exists p_sel on public.profiles;
drop policy if exists p_upd on public.profiles;
create policy p_sel on public.profiles for select to authenticated using (tenant_id = (select public.current_tenant()));
create policy p_upd on public.profiles for update to authenticated
  using (tenant_id = (select public.current_tenant()) and (id = (select auth.uid()) or (select public.has_cap('acessos'))))
  with check (tenant_id = (select public.current_tenant()));

drop policy if exists p_sel on public.permissoes;
drop policy if exists p_upd on public.permissoes;
create policy p_sel on public.permissoes for select to authenticated using (tenant_id = (select public.current_tenant()));
create policy p_upd on public.permissoes for update to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap('acessos')));

drop policy if exists p_sel on public.politicas;
drop policy if exists p_upd on public.politicas;
create policy p_sel on public.politicas for select to authenticated using (tenant_id = (select public.current_tenant()));
create policy p_upd on public.politicas for update to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap('acessos')));

-- user_preferences e reports RLS
alter table public.user_preferences enable row level security;
drop policy if exists p_sel on public.user_preferences;
drop policy if exists p_ins on public.user_preferences;
drop policy if exists p_upd on public.user_preferences;
create policy p_sel on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy p_ins on public.user_preferences for insert to authenticated with check (user_id = (select auth.uid()) and tenant_id = (select public.current_tenant()));
create policy p_upd on public.user_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and tenant_id = (select public.current_tenant()));

alter table public.reports enable row level security;
drop policy if exists p_sel on public.reports;
drop policy if exists p_ins on public.reports;
drop policy if exists p_del on public.reports;
create policy p_sel on public.reports for select to authenticated
  using (tenant_id = (select public.current_tenant()) and public.client_ok(client_id) and ((select public.is_staff()) or (select public.current_perfil()) in ('rh_cliente','gestor')));
create policy p_ins on public.reports for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and ((select public.has_cap('editar')) or (select public.has_cap('exportar'))) and public.client_ok(client_id));
create policy p_del on public.reports for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')) and public.client_ok(client_id));

-- public_links / public_responses / email_outbox com InitPlan
drop policy if exists p_sel on public.public_links;
drop policy if exists p_upd on public.public_links;
drop policy if exists p_del on public.public_links;
create policy p_sel on public.public_links for select to authenticated using (tenant_id = (select public.current_tenant()) and (select public.is_staff()));
create policy p_upd on public.public_links for update to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar'))) with check (tenant_id = (select public.current_tenant()));
create policy p_del on public.public_links for delete to authenticated using (tenant_id = (select public.current_tenant()) and (select public.has_cap('publicar')));

drop policy if exists p_sel on public.public_responses;
drop policy if exists p_del on public.public_responses;
create policy p_sel on public.public_responses for select to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.is_staff()) and (anonimo or (select public.has_cap('respostas_identificadas'))));
create policy p_del on public.public_responses for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));

-- Storage: leitura restrita a staff (ou documentos compartilhados via signed URL)
drop policy if exists nx_storage_sel on storage.objects;
create policy nx_storage_sel on storage.objects for select to authenticated
  using (bucket_id in ('evidencias','documentos') and (storage.foldername(name))[1] = (select public.current_tenant())::text and (select public.is_staff()));

-- ---------------------------------------------------------------------
-- 5) ÍNDICES DE PERFORMANCE (reduz full scans e custo de consultas)
-- ---------------------------------------------------------------------
create index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create index if not exists tenant_invites_tenant_pend_idx on public.tenant_invites (tenant_id, created_at desc) where usado_em is null;
create index if not exists user_clients_client_idx on public.user_clients (client_id);
create index if not exists contacts_tenant_client_idx on public.contacts (tenant_id, client_id);
create index if not exists units_tenant_client_idx on public.units (tenant_id, client_id);
create index if not exists employees_tenant_client_idx on public.employees (tenant_id, client_id) where ativo;
create index if not exists services_tenant_idx on public.services (tenant_id) where ativo;
create index if not exists opportunities_tenant_etapa_idx on public.opportunities (tenant_id, etapa);
create index if not exists proposals_tenant_client_idx on public.proposals (tenant_id, client_id);
create index if not exists contracts_tenant_status_fim_idx on public.contracts (tenant_id, status, fim);
create index if not exists contracts_client_status_idx on public.contracts (client_id, status, fim);
create index if not exists contract_installments_contract_idx on public.contract_installments (contract_id);
create index if not exists contract_installments_tenant_venc_idx on public.contract_installments (tenant_id, vencimento);
create index if not exists projects_tenant_client_idx on public.projects (tenant_id, client_id);
create index if not exists projects_contract_idx on public.projects (contract_id) where contract_id is not null;
create index if not exists project_tasks_project_idx on public.project_tasks (project_id);
create index if not exists time_entries_contract_idx on public.time_entries (contract_id) where contract_id is not null;
create index if not exists time_entries_project_idx on public.time_entries (project_id);
create index if not exists time_entries_tenant_data_idx on public.time_entries (tenant_id, data desc);
create index if not exists deliverables_tenant_client_idx on public.deliverables (tenant_id, client_id);
create index if not exists events_tenant_inicio_idx on public.events (tenant_id, inicio);
create index if not exists instruments_tenant_status_idx on public.instruments (tenant_id, status, updated_at desc);
create index if not exists questions_instrument_idx on public.questions (instrument_id, section_id, ordem);
create index if not exists rules_instrument_idx on public.rules (instrument_id, ordem);
create index if not exists rule_tests_instrument_idx on public.rule_tests (instrument_id);
create index if not exists campaigns_tenant_status_idx on public.campaigns (tenant_id, status, prazo);
create index if not exists campaigns_client_idx on public.campaigns (client_id);
create index if not exists campaign_invites_campaign_idx on public.campaign_invites (campaign_id);
create index if not exists responses_campaign_ok_idx on public.responses (campaign_id, created_at desc) where concluida;
create index if not exists responses_employee_idx on public.responses (employee_id) where employee_id is not null;
create index if not exists public_links_tenant_idx on public.public_links (tenant_id, updated_at desc);
create index if not exists public_responses_tenant_link_idx on public.public_responses (tenant_id, link_id, created_at desc);
create index if not exists email_outbox_response_idx on public.email_outbox (response_id) where response_id is not null;
create index if not exists controls_tenant_validade_idx on public.controls (tenant_id, validade) where ativo;
create index if not exists control_evidences_control_idx on public.control_evidences (control_id);
create index if not exists action_plans_tenant_status_prazo_idx on public.action_plans (tenant_id, status, prazo);
create index if not exists action_plans_control_idx on public.action_plans (control_id) where control_id is not null;
create index if not exists notification_rules_tenant_ativo_idx on public.notification_rules (tenant_id, prazo_relativo) where ativo;
create index if not exists notifications_tenant_lida_idx on public.notifications (tenant_id, created_at desc);
create index if not exists nr01_inventories_tenant_client_idx on public.nr01_inventories (tenant_id, client_id);
create index if not exists nr01_risks_inventory_idx on public.nr01_risks (inventory_id);
create index if not exists cycles_tenant_client_idx on public.cycles (tenant_id, client_id);
create index if not exists evaluations_cycle_idx on public.evaluations (cycle_id);
create index if not exists disc_results_tenant_client_idx on public.disc_results (tenant_id, client_id);
create index if not exists pdis_tenant_client_idx on public.pdis (tenant_id, client_id);
create index if not exists trainings_tenant_client_idx on public.trainings (tenant_id, client_id);
create index if not exists documents_tenant_client_idx on public.documents (tenant_id, client_id);
create index if not exists consents_tenant_idx on public.consents (tenant_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6) RPCs CONSOLIDADOS DE BAIXO CUSTO (1 round-trip por fluxo)
-- ---------------------------------------------------------------------

-- 6.1) Bootstrap único no login (substitui 6-15 consultas separadas)
create or replace function public.nx_bootstrap() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.profiles; t public.tenants; pol public.politicas;
  perm jsonb; pref public.user_preferences;
  v_counts jsonb; v_milestones jsonb; v_tipos jsonb; v_team jsonb; v_imports jsonb;
begin
  select * into p from public.profiles where id = auth.uid() and ativo = true;
  if p.id is null then return null; end if;
  select * into t from public.tenants where id = p.tenant_id;
  select * into pol from public.politicas where tenant_id = p.tenant_id;
  select to_jsonb(x) - 'tenant_id' - 'updated_at' into perm
    from public.permissoes x where x.tenant_id = p.tenant_id and x.perfil = p.perfil;
  select * into pref from public.user_preferences where user_id = p.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', d.id, 'nome', d.nome, 'metodologia', d.metodologia,
    'descricao', d.descricao, 'escala', d.escala_padrao, 'sistema', d.sistema, 'db', true
  ) order by d.sistema desc, d.nome), '[]'::jsonb)
  into v_tipos from public.diagnostic_types d where d.tenant_id = p.tenant_id;

  if p.perfil in ('dono','consultor','analista') then
    select jsonb_build_object(
      'clients', (select count(*) from public.clients where tenant_id = p.tenant_id),
      'employees', (select count(*) from public.employees where tenant_id = p.tenant_id and ativo),
      'contracts', (select count(*) from public.contracts where tenant_id = p.tenant_id),
      'projects', (select count(*) from public.projects where tenant_id = p.tenant_id),
      'services', (select count(*) from public.services where tenant_id = p.tenant_id and ativo),
      'instruments', (select count(*) from public.instruments where tenant_id = p.tenant_id),
      'questions', (select count(*) from public.questions where tenant_id = p.tenant_id),
      'campaigns', (select count(*) from public.campaigns where tenant_id = p.tenant_id),
      'responses', (select count(*) from public.responses where tenant_id = p.tenant_id and concluida)
                 + (select count(*) from public.public_responses where tenant_id = p.tenant_id),
      'public_links', (select count(*) from public.public_links where tenant_id = p.tenant_id and ativo),
      'controls', (select count(*) from public.controls where tenant_id = p.tenant_id and ativo),
      'action_plans', (select count(*) from public.action_plans where tenant_id = p.tenant_id),
      'diagnostic_types', (select count(*) from public.diagnostic_types where tenant_id = p.tenant_id),
      'instrument_imports', (select count(*) from public.instrument_imports where tenant_id = p.tenant_id),
      'reports', (select count(*) from public.reports where tenant_id = p.tenant_id),
      'audit_events', (select count(*) from public.audit_events where tenant_id = p.tenant_id)
    ) into v_counts;

    select coalesce(jsonb_agg(u), '[]'::jsonb) into v_team from (
      select jsonb_build_object(
        'id', pr.id, 'nome', pr.nome, 'email', pr.email, 'perfil', pr.perfil,
        'ativo', pr.ativo, 'todos_clientes', pr.todos_clientes,
        'ultimo', to_char(pr.ultimo_acesso, 'YYYY-MM-DD'), 'convite', false, 'db', true
      ) u from public.profiles pr where pr.tenant_id = p.tenant_id
      union all
      select jsonb_build_object(
        'id', 'inv_' || i.email, 'nome', 'Convite pendente', 'email', i.email, 'perfil', i.perfil,
        'ativo', true, 'todos_clientes', false, 'ultimo', '', 'convite', true, 'db', true
      ) u from public.tenant_invites i where i.tenant_id = p.tenant_id and i.usado_em is null
    ) x;

    select coalesce(jsonb_agg(jsonb_build_object(
      'arquivo', ii.arquivo, 'formato', ii.formato, 'n_secoes', ii.n_secoes,
      'n_perguntas', ii.n_perguntas, 'created_at', ii.created_at, 'instrument_id', ii.instrument_id
    ) order by ii.created_at desc), '[]'::jsonb)
    into v_imports from (
      select * from public.instrument_imports where tenant_id = p.tenant_id order by created_at desc limit 10
    ) ii;
  else
    v_counts := '{}'::jsonb;
    v_team := '[]'::jsonb;
    v_imports := '[]'::jsonb;
  end if;

  v_milestones := jsonb_build_object(
    'has_client', coalesce((v_counts->>'clients')::int, 0) > 0,
    'has_instrument', coalesce((v_counts->>'instruments')::int, 0) > 0,
    'has_published', exists (select 1 from public.instruments where tenant_id = p.tenant_id and status = 'publicado')
                  or coalesce((v_counts->>'public_links')::int, 0) > 0,
    'has_response', coalesce((v_counts->>'responses')::int, 0) > 0,
    'has_report', coalesce((v_counts->>'reports')::int, 0) > 0
  );

  return jsonb_build_object(
    'ctx', jsonb_build_object(
      'user_id', p.id, 'nome', p.nome, 'email', p.email, 'perfil', p.perfil,
      'tenant_id', p.tenant_id, 'consultoria', t.nome, 'logo_url', t.logo_url,
      'meta_trimestre', t.meta_trimestre, 'todos_clientes', p.todos_clientes,
      'admin_global', public.is_platform_admin(),
      'permissoes', coalesce(perm, '{}'::jsonb),
      'politicas', coalesce(to_jsonb(pol) - 'tenant_id' - 'updated_at', '{}'::jsonb)
    ),
    'diagnostic_types', v_tipos,
    'counts', v_counts,
    'team', v_team,
    'recent_imports', v_imports,
    'onboarding', coalesce(pref.onboarding, '{}'::jsonb) || jsonb_build_object('milestones', v_milestones),
    'ui_prefs', coalesce(pref.ui_prefs, '{}'::jsonb)
  );
end $$;

-- 6.2) Salvar preferências e progresso guiado no banco
create or replace function public.nx_save_preferences(p_onboarding jsonb default null, p_ui_prefs jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); uid uuid := auth.uid(); res public.user_preferences;
begin
  if t is null or uid is null then raise exception 'Faça login.'; end if;
  insert into public.user_preferences (user_id, tenant_id, onboarding, ui_prefs, updated_at)
    values (uid, t, coalesce(p_onboarding, '{}'::jsonb), coalesce(p_ui_prefs, '{}'::jsonb), now())
    on conflict (user_id) do update set
      tenant_id = t,
      onboarding = case when p_onboarding is not null then user_preferences.onboarding || p_onboarding else user_preferences.onboarding end,
      ui_prefs = case when p_ui_prefs is not null then user_preferences.ui_prefs || p_ui_prefs else user_preferences.ui_prefs end,
      updated_at = now()
    returning * into res;
  return jsonb_build_object('onboarding', res.onboarding, 'ui_prefs', res.ui_prefs);
end $$;

-- 6.3) Salvar instrumento completo de forma atômica nas tabelas relacionais (instruments + sections + questions + rules + rule_tests)
create or replace function public.nx_save_instrument_full(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  inst_id uuid;
  existing public.instruments;
  sec jsonb; q jsonb; r jsonb; tc jsonb;
  sec_id uuid; q_id uuid; r_id uuid;
  sec_map jsonb := '{}'::jsonb;
  q_map jsonb := '{}'::jsonb;
  r_map jsonb := '{}'::jsonb;
  si int := 0; qi int; ri int := 0;
  v_status public.instrumento_status;
  v_tipo_q public.pergunta_tipo;
  v_op public.regra_op;
  v_acao public.regra_acao;
begin
  if t is null or not public.has_cap('editar') then
    raise exception 'Sem permissão para salvar diagnósticos.';
  end if;
  if coalesce(trim(p_payload->>'nome'), '') = '' then
    raise exception 'Informe o nome do diagnóstico.';
  end if;

  if nullif(p_payload->>'id', '') is not null and (p_payload->>'id') ~ '^[0-9a-f-]{36}$' then
    select * into existing from public.instruments where id = (p_payload->>'id')::uuid and tenant_id = t;
  end if;

  if existing.id is not null then
    inst_id := existing.id;
    -- Se já estiver publicado/arquivado, permite atualizar apenas metadados editáveis (RN-09 protege perguntas/regras)
    update public.instruments set
      nome = trim(p_payload->>'nome'),
      descricao = coalesce(p_payload->>'descricao', descricao),
      objetivo = coalesce(p_payload->>'objetivo', objetivo),
      tipo = coalesce(nullif(trim(p_payload->>'tipo'), ''), tipo),
      metodologia = coalesce(nullif(trim(p_payload->>'metodologia'), ''), metodologia),
      tempo_minutos = coalesce((p_payload->>'tempo_minutos')::int, tempo_minutos),
      tempo_estimado = case when (p_payload->>'tempo_minutos')::int > 0 then (p_payload->>'tempo_minutos') || ' min' else 'sem tempo definido' end,
      data_inicio = nullif(p_payload->>'data_inicio', '')::date,
      data_limite = nullif(p_payload->>'data_limite', '')::date,
      identificacao = coalesce(p_payload->'identificacao', identificacao),
      anonimo = coalesce((p_payload->'identificacao'->>'modo') = 'anonimo', (p_payload->>'anonimo')::boolean, anonimo),
      resultado_exibir = coalesce((p_payload->>'resultado_exibir')::boolean, resultado_exibir),
      resultado_email = coalesce((p_payload->>'resultado_email')::boolean, resultado_email),
      mensagem_final = coalesce(p_payload->>'mensagem_final', mensagem_final),
      updated_at = now()
    where id = inst_id and tenant_id = t;

    if existing.status <> 'rascunho' then
      return jsonb_build_object('instrument_id', inst_id, 'status', existing.status, 'versao', existing.versao, 'metadata_only', true);
    end if;

    -- Recria estrutura do rascunho de forma atômica
    delete from public.rule_tests where instrument_id = inst_id and tenant_id = t;
    delete from public.rules where instrument_id = inst_id and tenant_id = t;
    delete from public.questions where instrument_id = inst_id and tenant_id = t;
    delete from public.instrument_sections where instrument_id = inst_id and tenant_id = t;
  else
    v_status := case lower(coalesce(p_payload->>'status', 'rascunho'))
      when 'publicado' then 'publicado'::public.instrumento_status
      when 'arquivado' then 'arquivado'::public.instrumento_status
      else 'rascunho'::public.instrumento_status
    end;
    insert into public.instruments (
      tenant_id, nome, metodologia, tipo, descricao, objetivo, versao, status,
      tempo_minutos, tempo_estimado, data_inicio, data_limite,
      identificacao, anonimo, resultado_exibir, resultado_email, mensagem_final
    ) values (
      t, trim(p_payload->>'nome'),
      coalesce(nullif(trim(p_payload->>'metodologia'), ''), 'custom'),
      coalesce(nullif(trim(p_payload->>'tipo'), ''), 'Diagnóstico'),
      p_payload->>'descricao', p_payload->>'objetivo',
      greatest(1, coalesce((p_payload->>'versao')::int, 1)),
      'rascunho',
      greatest(0, coalesce((p_payload->>'tempo_minutos')::int, 0)),
      case when coalesce((p_payload->>'tempo_minutos')::int, 0) > 0 then (p_payload->>'tempo_minutos') || ' min' else 'sem tempo definido' end,
      nullif(p_payload->>'data_inicio', '')::date,
      nullif(p_payload->>'data_limite', '')::date,
      coalesce(p_payload->'identificacao', '{"modo":"anonimo","campos":[]}'::jsonb),
      coalesce((p_payload->'identificacao'->>'modo') = 'anonimo', (p_payload->>'anonimo')::boolean, true),
      coalesce((p_payload->>'resultado_exibir')::boolean, false),
      coalesce((p_payload->>'resultado_email')::boolean, false),
      p_payload->>'mensagem_final'
    ) returning id into inst_id;
  end if;

  -- Seções e perguntas
  if jsonb_typeof(p_payload->'secoes') = 'array' then
    for sec in select * from jsonb_array_elements(p_payload->'secoes') loop
      si := si + 1;
      insert into public.instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao, peso, descricao)
        values (t, inst_id, si, coalesce(nullif(trim(sec->>'nome'), ''), 'Seção ' || si),
                coalesce(nullif(trim(sec->>'dim'), ''), nullif(trim(sec->>'dimensao'), ''), nullif(trim(sec->>'nome'), ''), 'Geral'),
                coalesce((sec->>'peso')::numeric, 1), sec->>'descricao')
        returning id into sec_id;
      if coalesce(sec->>'id', '') <> '' then
        sec_map := sec_map || jsonb_build_object(sec->>'id', sec_id::text);
      end if;

      qi := 0;
      if jsonb_typeof(sec->'perguntas') = 'array' then
        for q in select * from jsonb_array_elements(sec->'perguntas') loop
          continue when coalesce(trim(coalesce(q->>'t', q->>'enunciado', '')), '') = '';
          qi := qi + 1;
          begin
            v_tipo_q := coalesce(q->>'tipo', 'escala5')::public.pergunta_tipo;
          exception when others then
            v_tipo_q := 'escala5'::public.pergunta_tipo;
          end;
          insert into public.questions (
            tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes,
            escala_min, escala_max, rotulo_min, rotulo_max, obrigatoria, permite_na, item_reverso
          ) values (
            t, inst_id, sec_id, qi,
            trim(coalesce(q->>'t', q->>'enunciado')),
            v_tipo_q,
            coalesce(q->'opcoes', '[]'::jsonb),
            (q->>'min')::int, (q->>'max')::int, q->>'rotMin', q->>'rotMax',
            coalesce((q->>'obrig')::boolean, true),
            coalesce((q->>'na')::boolean, false),
            coalesce((q->>'rev')::boolean, false)
          ) returning id into q_id;
          if coalesce(q->>'id', '') <> '' then
            q_map := q_map || jsonb_build_object(q->>'id', q_id::text);
          end if;
        end loop;
      end if;
    end loop;
  end if;

  -- Regras condicionais
  if jsonb_typeof(p_payload->'regras') = 'array' then
    for r in select * from jsonb_array_elements(p_payload->'regras') loop
      continue when coalesce(r->>'src', '') = '' or not (q_map ? (r->>'src'));
      ri := ri + 1;
      begin
        v_op := coalesce(r->>'op', 'eq')::public.regra_op;
        v_acao := coalesce(r->>'acao', 'mostrar')::public.regra_acao;
      exception when others then continue; end;
      insert into public.rules (
        tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao,
        alvo_question_id, alvo_section_id, pontos, terminal
      ) values (
        t, inst_id, ri, (q_map->>(r->>'src'))::uuid, v_op, r->>'val', v_acao,
        case when v_acao in ('mostrar','ocultar') and (q_map ? coalesce(r->>'alvo','')) then (q_map->>(r->>'alvo'))::uuid else null end,
        case when v_acao = 'ir' and (sec_map ? coalesce(r->>'alvo','')) then (sec_map->>(r->>'alvo'))::uuid else null end,
        (r->>'pts')::numeric, coalesce((r->>'terminal')::boolean, false)
      ) returning id into r_id;
      if coalesce(r->>'id', '') <> '' then
        r_map := r_map || jsonb_build_object(r->>'id', r_id::text);
      end if;
    end loop;
  end if;

  -- Casos de teste
  if jsonb_typeof(p_payload->'testes') = 'array' then
    for tc in select * from jsonb_array_elements(p_payload->'testes') loop
      continue when coalesce(trim(tc->>'nome'), '') = '';
      insert into public.rule_tests (tenant_id, instrument_id, rule_id, nome, entrada, esperado)
        values (
          t, inst_id,
          case when r_map ? coalesce(tc->>'regra','') then (r_map->>(tc->>'regra'))::uuid else null end,
          trim(tc->>'nome'), coalesce(tc->>'entrada',''), coalesce(tc->>'esperado','Disparar')
        );
    end loop;
  end if;

  return jsonb_build_object('instrument_id', inst_id, 'status', 'rascunho', 'sec_map', sec_map, 'q_map', q_map);
end $$;

-- 6.4) Analytics unificado de diagnósticos (Public Links + Campanhas) no banco com k-anonimato
create or replace function public.nx_diagnostic_analytics(
  p_link_id uuid default null,
  p_campaign_id uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  k_min int;
  can_ident boolean;
  l public.public_links;
  v_res jsonb;
begin
  if t is null or not public.is_staff() then raise exception 'Acesso negado.'; end if;
  select coalesce(k_anonimato, 5) into k_min from public.politicas where tenant_id = t;
  can_ident := public.has_cap('respostas_identificadas');

  if p_campaign_id is not null then
    return public.campaign_results(p_campaign_id);
  end if;

  if p_link_id is not null then
    select * into l from public.public_links where id = p_link_id and tenant_id = t;
    if l.id is null then raise exception 'Link não encontrado.'; end if;

    with resp_rows as (
      select id, anonimo, identificacao, respostas,
             coalesce(resultado, public.nx_compute_result(l.snapshot, respostas)) res,
             created_at
      from public.public_responses
      where link_id = l.id and tenant_id = t
    ),
    dim_flat as (
      select d->>'d' as d, (d->>'pct')::numeric as pct
      from resp_rows, jsonb_array_elements(coalesce(res->'dims', '[]'::jsonb)) d
      where d->>'pct' is not null
    ),
    dim_agg as (
      select d, round(avg(pct), 1) as pct, count(*) as n
      from dim_flat group by d order by avg(pct) asc
    ),
    daily as (
      select to_char(created_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as dia, count(*) as n
      from resp_rows
      where created_at >= now() - interval '14 days'
      group by 1 order by 1
    ),
    recent as (
      select jsonb_build_object(
        'id', id,
        'data', created_at,
        'anon', anonimo,
        'ident', case when not anonimo and can_ident then identificacao else '{}'::jsonb end,
        'geral', res->'geral',
        'dims', res->'dims'
      ) item
      from resp_rows order by created_at desc limit 100
    )
    select jsonb_build_object(
      'fonte', 'public_link',
      'id', l.id,
      'slug', l.slug,
      'nome', l.nome,
      'ativo', l.ativo,
      'anonimo', coalesce((l.config->'identificacao'->>'modo') = 'anonimo', true),
      'k', k_min,
      'total', (select count(*) from resp_rows),
      'indice', (select round(avg((res->>'geral')::numeric), 1) from resp_rows where res->>'geral' is not null),
      'favorabilidade', (select round(avg((res->>'fav')::numeric), 1) from resp_rows where res->>'fav' is not null),
      'enps', (select round(avg((res->>'enps')::numeric), 1) from resp_rows where res->>'enps' is not null),
      'dimensoes', coalesce((select jsonb_agg(to_jsonb(dim_agg)) from dim_agg), '[]'::jsonb),
      'diario', coalesce((select jsonb_agg(to_jsonb(daily)) from daily), '[]'::jsonb),
      'respostas', coalesce((select jsonb_agg(item) from recent), '[]'::jsonb)
    ) into v_res;

    return v_res;
  end if;

  -- Lista resumida de todas as fontes com respostas (links públicos + campanhas)
  return jsonb_build_object(
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pl.id, 'instrument_id', pl.instrument_id, 'instrument_ref', pl.instrument_ref,
        'client_id', pl.client_id, 'slug', pl.slug, 'nome', pl.nome, 'ativo', pl.ativo,
        'anonimo', coalesce((pl.config->'identificacao'->>'modo') = 'anonimo', true),
        'total', coalesce(st.n, 0),
        'indice', st.ind,
        'ultima_resposta', st.ult
      ) order by coalesce(st.n, 0) desc, pl.updated_at desc)
      from public.public_links pl
      left join lateral (
        select count(*) n,
               round(avg((coalesce(pr.resultado, public.nx_compute_result(pl.snapshot, pr.respostas))->>'geral')::numeric), 1) ind,
               max(pr.created_at) ult
        from public.public_responses pr where pr.link_id = pl.id
      ) st on true
      where pl.tenant_id = t
    ), '[]'::jsonb),
    'campanhas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cp.id, 'client_id', cp.client_id, 'instrument_id', cp.instrument_id,
        'nome', cp.nome, 'status', cp.status, 'versao', cp.versao, 'volume', cp.volume, 'prazo', cp.prazo,
        'total', (select count(*) from public.responses r where r.campaign_id = cp.id and r.concluida)
      ) order by cp.updated_at desc)
      from public.campaigns cp
      where cp.tenant_id = t and public.client_ok(cp.client_id)
    ), '[]'::jsonb)
  );
end $$;

-- 6.5) Salvar e listar relatórios versionados no banco
create or replace function public.nx_save_report(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  r public.reports;
  v_html text := coalesce(p_payload->>'html', '');
  v_hash text;
  v_cli uuid; v_inst uuid; v_camp uuid; v_link uuid;
begin
  if t is null or not (public.has_cap('editar') or public.has_cap('exportar')) then
    raise exception 'Sem permissão para salvar relatórios.';
  end if;
  if coalesce(trim(p_payload->>'titulo'), '') = '' or v_html = '' then
    raise exception 'Título e conteúdo do relatório são obrigatórios.';
  end if;
  if octet_length(v_html) > 2000000 then
    raise exception 'Relatório excede o tamanho máximo permitido.';
  end if;

  if nullif(p_payload->>'client_id', '') is not null and (p_payload->>'client_id') ~ '^[0-9a-f-]{36}$' then
    select id into v_cli from public.clients where id = (p_payload->>'client_id')::uuid and tenant_id = t;
  end if;
  if nullif(p_payload->>'instrument_id', '') is not null and (p_payload->>'instrument_id') ~ '^[0-9a-f-]{36}$' then
    select id into v_inst from public.instruments where id = (p_payload->>'instrument_id')::uuid and tenant_id = t;
  end if;
  if nullif(p_payload->>'campaign_id', '') is not null and (p_payload->>'campaign_id') ~ '^[0-9a-f-]{36}$' then
    select id into v_camp from public.campaigns where id = (p_payload->>'campaign_id')::uuid and tenant_id = t;
  end if;
  if nullif(p_payload->>'link_id', '') is not null and (p_payload->>'link_id') ~ '^[0-9a-f-]{36}$' then
    select id into v_link from public.public_links where id = (p_payload->>'link_id')::uuid and tenant_id = t;
  end if;

  v_hash := encode(digest(v_html || coalesce(p_payload->'snapshot','{}'::jsonb)::text, 'sha256'), 'hex');

  insert into public.reports (tenant_id, client_id, instrument_id, campaign_id, link_id, titulo, modelo, recorte, config, snapshot, html, sha256)
    values (t, v_cli, v_inst, v_camp, v_link, trim(p_payload->>'titulo'),
            coalesce(nullif(p_payload->>'modelo',''), 'exec'),
            nullif(trim(coalesce(p_payload->>'recorte','')), ''),
            coalesce(p_payload->'config', '{}'::jsonb),
            coalesce(p_payload->'snapshot', '{}'::jsonb),
            v_html, v_hash)
    returning * into r;

  perform public.log_event('Gerou e salvou relatório', 'reports', r.titulo || ' (' || r.modelo || ')');
  return jsonb_build_object('id', r.id, 'titulo', r.titulo, 'modelo', r.modelo, 'sha256', r.sha256, 'created_at', r.created_at);
end $$;

create or replace function public.nx_list_reports(p_client_id uuid default null, p_limit int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'client_id', r.client_id, 'instrument_id', r.instrument_id,
    'campaign_id', r.campaign_id, 'link_id', r.link_id,
    'titulo', r.titulo, 'modelo', r.modelo, 'recorte', r.recorte,
    'config', r.config, 'snapshot', r.snapshot, 'sha256', r.sha256, 'created_at', r.created_at
  ) order by r.created_at desc), '[]'::jsonb)
  from (
    select * from public.reports
    where tenant_id = public.current_tenant()
      and public.client_ok(client_id)
      and (p_client_id is null or client_id = p_client_id)
    order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 30), 100))
  ) r
$$;

-- 6.6) Hidratação relacional consolidada (1 round-trip, respeitando RBAC e escopo por cliente)
create or replace function public.nx_load_relational_workspace() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  p public.profiles; t uuid; staff boolean; can_fin boolean; can_ident boolean;
begin
  select * into p from public.profiles where id = auth.uid() and ativo = true;
  if p.id is null then return null; end if;
  t := p.tenant_id;
  staff := p.perfil in ('dono','consultor','analista');
  can_fin := public.has_cap('financeiro');
  can_ident := public.has_cap('respostas_identificadas');

  return jsonb_build_object(
    'clients', coalesce((select jsonb_agg(to_jsonb(c) order by c.nome_fantasia) from public.clients c where c.tenant_id = t and public.client_ok(c.id)), '[]'::jsonb),
    'contacts', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.nome) from public.contacts x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'units', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.nome) from public.units x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'employees', case when staff then coalesce((select jsonb_agg(to_jsonb(x) - 'cpf_enc' order by x.nome) from public.employees x where x.tenant_id = t and public.client_ok(x.client_id) and x.ativo), '[]'::jsonb) else '[]'::jsonb end,
    'services', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.categoria, x.codigo) from public.services x where x.tenant_id = t and x.ativo), '[]'::jsonb) else '[]'::jsonb end,
    'opportunities', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.opportunities x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'proposals', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.proposals x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'contracts', case when can_fin or p.perfil = 'rh_cliente' then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.contracts x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'installments', case when can_fin or p.perfil = 'rh_cliente' then coalesce((select jsonb_agg(to_jsonb(v) order by v.vencimento) from public.v_installments v where v.tenant_id = t and (can_fin or public.client_ok((select client_id from public.contracts c where c.id = v.contract_id)))), '[]'::jsonb) else '[]'::jsonb end,
    'projects', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.projects x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'project_tasks', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.project_tasks x where x.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'time_entries', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.data desc) from (select * from public.time_entries where tenant_id = t order by data desc limit 300) x), '[]'::jsonb) else '[]'::jsonb end,
    'deliverables', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.deliverables x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'events', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.inicio) from public.events x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'instruments', case when staff then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'nome', i.nome, 'metodologia', i.metodologia, 'tipo', i.tipo, 'descricao', i.descricao,
        'objetivo', i.objetivo, 'versao', i.versao, 'status', i.status, 'tempo_minutos', i.tempo_minutos,
        'tempo_estimado', i.tempo_estimado, 'data_inicio', i.data_inicio, 'data_limite', i.data_limite,
        'identificacao', i.identificacao, 'anonimo', i.anonimo, 'resultado_exibir', i.resultado_exibir,
        'resultado_email', i.resultado_email, 'mensagem_final', i.mensagem_final, 'public_slug', i.public_slug,
        'updated_at', i.updated_at,
        'secoes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', s.id, 'nome', s.nome, 'dim', coalesce(s.dimensao, s.nome), 'peso', s.peso, 'descricao', s.descricao,
            'perguntas', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', q.id, 't', q.enunciado, 'tipo', q.tipo, 'opcoes', q.opcoes,
                'min', q.escala_min, 'max', q.escala_max, 'rotMin', q.rotulo_min, 'rotMax', q.rotulo_max,
                'obrig', q.obrigatoria, 'na', q.permite_na, 'rev', q.item_reverso, 'serv', q.servico_recomendado
              ) order by q.ordem) from public.questions q where q.section_id = s.id
            ), '[]'::jsonb)
          ) order by s.ordem) from public.instrument_sections s where s.instrument_id = i.id
        ), '[]'::jsonb),
        'regras', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', r.id, 'src', r.origem_question_id, 'op', r.operador, 'val', r.valor,
            'acao', r.acao, 'alvo', coalesce(r.alvo_question_id, r.alvo_section_id), 'pts', r.pontos, 'terminal', r.terminal
          ) order by r.ordem) from public.rules r where r.instrument_id = i.id
        ), '[]'::jsonb),
        'testes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', tc.id, 'nome', tc.nome, 'regra', tc.rule_id, 'entrada', tc.entrada, 'esperado', tc.esperado
          )) from public.rule_tests tc where tc.instrument_id = i.id
        ), '[]'::jsonb),
        'versoes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'v', iv.versao, 'status', iv.status, 'data', to_char(iv.publicado_em, 'YYYY-MM-DD'),
            'autor', iv.autor_nome, 'nota', iv.nota, 'hash', iv.hash_sha256, 'snap', iv.snapshot
          ) order by iv.versao desc) from public.instrument_versions iv where iv.instrument_id = i.id
        ), '[]'::jsonb),
        'link', (
          select jsonb_build_object('id', pl.id, 'slug', pl.slug, 'ativo', pl.ativo, 'db', true,
            'n', (select count(*) from public.public_responses pr where pr.link_id = pl.id))
          from public.public_links pl where pl.tenant_id = t and (pl.instrument_id = i.id or pl.instrument_ref = i.id::text)
          limit 1
        )
      ) order by i.updated_at desc) from public.instruments i where i.tenant_id = t
    ), '[]'::jsonb) else '[]'::jsonb end,
    'public_links', case when staff then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pl.id, 'instrument_id', pl.instrument_id, 'instrument_ref', pl.instrument_ref,
        'client_id', pl.client_id, 'slug', pl.slug, 'nome', pl.nome, 'ativo', pl.ativo,
        'config', pl.config, 'updated_at', pl.updated_at,
        'n', (select count(*) from public.public_responses pr where pr.link_id = pl.id)
      ) order by pl.updated_at desc) from public.public_links pl where pl.tenant_id = t
    ), '[]'::jsonb) else '[]'::jsonb end,
    'campaigns', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.campaigns x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'controls', case when staff then coalesce((select jsonb_agg(to_jsonb(v) order by v.validade nulls last) from public.v_controls v where v.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'action_plans', coalesce((select jsonb_agg(to_jsonb(v) order by v.prazo) from public.v_action_plans v where v.tenant_id = t and public.client_ok(v.client_id)), '[]'::jsonb),
    'notification_rules', case when staff then coalesce((select jsonb_agg(to_jsonb(x)) from public.notification_rules x where x.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'notifications', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.notifications where tenant_id = t order by created_at desc limit 100) x), '[]'::jsonb) else '[]'::jsonb end,
    'nr01_inventories', case when staff then coalesce((
      select jsonb_agg(to_jsonb(inv) || jsonb_build_object('riscos', coalesce((select jsonb_agg(to_jsonb(rk)) from public.nr01_risks rk where rk.inventory_id = inv.id), '[]'::jsonb)) order by inv.created_at desc)
      from public.nr01_inventories inv where inv.tenant_id = t and public.client_ok(inv.client_id)
    ), '[]'::jsonb) else '[]'::jsonb end,
    'cycles', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.cycles x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'disc_results', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.disc_results x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'competencies', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.nome) from public.competencies x where x.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'job_roles', case when staff then coalesce((select jsonb_agg(to_jsonb(x) order by x.nome) from public.job_roles x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb) else '[]'::jsonb end,
    'salaries', case when can_fin then coalesce((select jsonb_agg(to_jsonb(x) order by x.vigencia desc) from public.salaries x where x.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'trainings', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.trainings x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'pdis', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.pdis x where x.tenant_id = t and public.client_ok(x.client_id)), '[]'::jsonb),
    'mentorships', case when staff then coalesce((select jsonb_agg(to_jsonb(x)) from public.mentorships x where x.tenant_id = t), '[]'::jsonb) else '[]'::jsonb end,
    'documents', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from public.documents x where x.tenant_id = t and public.client_ok(x.client_id) and (staff or x.permissao = 'compartilhado')), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(x) - 'html' order by x.created_at desc) from (select * from public.reports where tenant_id = t and public.client_ok(client_id) order by created_at desc limit 50) x), '[]'::jsonb),
    'permissoes', coalesce((select jsonb_agg(to_jsonb(x) - 'tenant_id' - 'updated_at') from public.permissoes x where x.tenant_id = t), '[]'::jsonb),
    'audit_events', case when p.perfil in ('dono','consultor') then coalesce((select jsonb_agg(to_jsonb(x) order by x.ocorrido_em desc) from (select * from public.audit_events where tenant_id = t order by ocorrido_em desc limit 200) x), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- ---------------------------------------------------------------------
-- 7) GRANTS E REVOKE (princípio do menor privilégio)
-- ---------------------------------------------------------------------
grant select, insert, update on public.user_preferences to authenticated;
grant select, insert, delete on public.reports to authenticated;

revoke execute on function public.nx_esc(text), public.nx_email_html(text, text, text, text), public.nx_resultado_html(jsonb), public.nx_compute_result(jsonb, jsonb) from public, anon;
revoke execute on function public.protect_profile_escalation() from public, anon, authenticated;
revoke execute on function public.nx_claim_email_outbox(uuid, int) from public, anon, authenticated;
grant execute on function public.nx_claim_email_outbox(uuid, int) to service_role;

revoke execute on function
  public.nx_bootstrap(),
  public.nx_save_preferences(jsonb, jsonb),
  public.nx_save_instrument_full(jsonb),
  public.nx_diagnostic_analytics(uuid, uuid),
  public.nx_save_report(jsonb),
  public.nx_list_reports(uuid, int),
  public.nx_load_relational_workspace(),
  public.tenant_invite(text, public.perfil, uuid[]),
  public.publish_public_link(text, text, jsonb, jsonb, boolean, uuid, uuid)
from public, anon;

grant execute on function
  public.nx_bootstrap(),
  public.nx_save_preferences(jsonb, jsonb),
  public.nx_save_instrument_full(jsonb),
  public.nx_diagnostic_analytics(uuid, uuid),
  public.nx_save_report(jsonb),
  public.nx_list_reports(uuid, int),
  public.nx_load_relational_workspace(),
  public.tenant_invite(text, public.perfil, uuid[]),
  public.publish_public_link(text, text, jsonb, jsonb, boolean, uuid, uuid)
to authenticated;
