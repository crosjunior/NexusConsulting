-- =====================================================================
-- NEXUSCONSULTING — Migração 010
-- 1) Módulo de Trilhas de Desenvolvimento e Avaliações (etapas sequenciais)
-- 2) Configuração de formato/informações do resultado por diagnóstico
-- 3) Controle de visibilidade de resultados e relatórios pelo Admin
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) CONFIGURAÇÃO DE RESULTADO E VISIBILIDADE
-- ---------------------------------------------------------------------
alter table public.instruments
  add column if not exists result_config jsonb not null default '{
    "formato": "completo",
    "mostrar_indice": true,
    "mostrar_dimensoes": true,
    "mostrar_forcas_riscos": true,
    "mostrar_recomendacoes": true,
    "mostrar_comentarios": true,
    "visibilidade": "equipe",
    "perfis": ["dono", "consultor", "analista"],
    "usuarios": []
  }'::jsonb;

alter table public.permissoes
  add column if not exists ver_resultados boolean not null default true,
  add column if not exists ver_relatorios boolean not null default true;

update public.permissoes
  set ver_resultados = case when perfil = 'respondente' then false else true end,
      ver_relatorios = case when perfil = 'respondente' then false else true end;

-- Atualiza helper has_cap para suportar ver_resultados e ver_relatorios
create or replace function public.has_cap(cap text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles pr
    join public.permissoes pm on pm.tenant_id = pr.tenant_id and pm.perfil = pr.perfil
    where pr.id = auth.uid() and pr.ativo = true and (
      pr.perfil = 'dono'
      or (cap = 'editar' and pm.editar)
      or (cap = 'publicar' and pm.publicar)
      or (cap = 'exportar' and pm.exportar)
      or (cap = 'respostas_identificadas' and pm.respostas_identificadas)
      or (cap = 'financeiro' and pm.financeiro)
      or (cap = 'acessos' and pm.acessos)
      or (cap = 'todos_clientes' and pr.todos_clientes)
      or (cap = 'ver_resultados' and pm.ver_resultados)
      or (cap = 'ver_relatorios' and pm.ver_relatorios)
    )
  );
$$;

-- Atualiza helper de visibilidade por diagnóstico (respeita dono, perfil e lista de usuários autorizados)
create or replace function public.nx_can_view_instrument_results(p_inst_id uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  p public.profiles;
  rc jsonb;
  vis text;
begin
  select * into p from public.profiles where id = auth.uid() and ativo = true;
  if p.id is null then return false; end if;
  if p.perfil = 'dono' or public.is_platform_admin() then return true; end if;
  if not public.has_cap('ver_resultados') then return false; end if;

  if p_inst_id is null then return true; end if;
  select result_config into rc from public.instruments where id = p_inst_id and tenant_id = p.tenant_id;
  if rc is null then return true; end if;

  vis := coalesce(rc->>'visibilidade', 'equipe');
  if vis = 'admin_apenas' then
    return p.perfil = 'dono';
  elsif vis = 'admin_consultor' then
    return p.perfil in ('dono', 'consultor');
  elsif vis = 'personalizado' then
    return (
      (jsonb_typeof(rc->'perfis') = 'array' and (rc->'perfis') ? p.perfil::text)
      or (jsonb_typeof(rc->'usuarios') = 'array' and (rc->'usuarios') ? p.id::text)
    );
  elsif vis = 'todos_clientes' then
    return p.perfil in ('dono', 'consultor', 'analista', 'gestor', 'rh_cliente');
  else
    return p.perfil in ('dono', 'consultor', 'analista');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2) TABELAS DE TRILHAS DE DESENVOLVIMENTO E AVALIAÇÕES
-- ---------------------------------------------------------------------
create table if not exists public.development_tracks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  nome text not null,
  descricao text,
  obrigatoria boolean not null default true,
  ativa boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.track_steps (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  track_id uuid not null references public.development_tracks(id) on delete cascade,
  ordem int not null default 1,
  titulo text not null,
  descricao text,
  tipo text not null default 'diagnostico' check (tipo in ('diagnostico', 'treinamento')),
  instrument_id uuid references public.instruments(id) on delete set null,
  instrument_ref text,
  training_id uuid references public.trainings(id) on delete set null,
  obrigatoria boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.track_enrollments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  track_id uuid not null references public.development_tracks(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  participante_nome text,
  status text not null default 'nao_iniciada' check (status in ('nao_iniciada', 'em_andamento', 'concluida')),
  etapa_atual int not null default 1,
  progresso int not null default 0,
  iniciado_em timestamptz,
  concluido_em timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists track_enrollments_emp_uniq
  on public.track_enrollments (track_id, employee_id) where employee_id is not null;
create unique index if not exists track_enrollments_user_uniq
  on public.track_enrollments (track_id, user_id) where user_id is not null;

create table if not exists public.track_step_progress (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  enrollment_id uuid not null references public.track_enrollments(id) on delete cascade,
  step_id uuid not null references public.track_steps(id) on delete cascade,
  status text not null default 'bloqueada' check (status in ('bloqueada', 'disponivel', 'concluida')),
  public_response_id uuid references public.public_responses(id) on delete set null,
  score numeric,
  observacao text,
  concluido_em timestamptz,
  unique (enrollment_id, step_id)
);

-- Índices
create index if not exists dev_tracks_tenant_idx on public.development_tracks (tenant_id, ativa, created_at desc);
create index if not exists track_steps_track_ordem_idx on public.track_steps (track_id, ordem);
create index if not exists track_enrollments_tenant_track_idx on public.track_enrollments (tenant_id, track_id);
create index if not exists track_enrollments_user_idx on public.track_enrollments (user_id) where user_id is not null;
create index if not exists track_step_progress_enr_idx on public.track_step_progress (enrollment_id, step_id);

-- RLS com InitPlan
alter table public.development_tracks enable row level security;
alter table public.track_steps enable row level security;
alter table public.track_enrollments enable row level security;
alter table public.track_step_progress enable row level security;

drop policy if exists p_sel on public.development_tracks;
drop policy if exists p_ins on public.development_tracks;
drop policy if exists p_upd on public.development_tracks;
drop policy if exists p_del on public.development_tracks;
create policy p_sel on public.development_tracks for select to authenticated
  using (tenant_id = (select public.current_tenant()) and (client_id is null or public.client_ok(client_id)));
create policy p_ins on public.development_tracks for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')) and (client_id is null or public.client_ok(client_id)));
create policy p_upd on public.development_tracks for update to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')) and (client_id is null or public.client_ok(client_id)))
  with check (tenant_id = (select public.current_tenant()));
create policy p_del on public.development_tracks for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));

drop policy if exists p_sel on public.track_steps;
drop policy if exists p_ins on public.track_steps;
drop policy if exists p_upd on public.track_steps;
drop policy if exists p_del on public.track_steps;
create policy p_sel on public.track_steps for select to authenticated
  using (tenant_id = (select public.current_tenant()));
create policy p_ins on public.track_steps for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));
create policy p_upd on public.track_steps for update to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')))
  with check (tenant_id = (select public.current_tenant()));
create policy p_del on public.track_steps for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));

drop policy if exists p_sel on public.track_enrollments;
drop policy if exists p_ins on public.track_enrollments;
drop policy if exists p_upd on public.track_enrollments;
drop policy if exists p_del on public.track_enrollments;
create policy p_sel on public.track_enrollments for select to authenticated
  using (tenant_id = (select public.current_tenant()) and ((select public.is_staff()) or user_id = (select auth.uid()) or (select public.current_perfil()) in ('gestor','rh_cliente')));
create policy p_ins on public.track_enrollments for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));
create policy p_upd on public.track_enrollments for update to authenticated
  using (tenant_id = (select public.current_tenant()) and ((select public.has_cap('editar')) or user_id = (select auth.uid())))
  with check (tenant_id = (select public.current_tenant()));
create policy p_del on public.track_enrollments for delete to authenticated
  using (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));

drop policy if exists p_sel on public.track_step_progress;
drop policy if exists p_ins on public.track_step_progress;
drop policy if exists p_upd on public.track_step_progress;
create policy p_sel on public.track_step_progress for select to authenticated
  using (tenant_id = (select public.current_tenant()));
create policy p_ins on public.track_step_progress for insert to authenticated
  with check (tenant_id = (select public.current_tenant()) and (select public.has_cap('editar')));
create policy p_upd on public.track_step_progress for update to authenticated
  using (tenant_id = (select public.current_tenant()));

-- ---------------------------------------------------------------------
-- 3) RPCs CONSOLIDADOS PARA TRILHAS
-- ---------------------------------------------------------------------
create or replace function public.nx_load_tracks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t uuid := public.current_tenant(); uid uuid := auth.uid(); staff boolean := public.is_staff();
begin
  if t is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', tr.id, 'client_id', tr.client_id, 'nome', tr.nome, 'descricao', tr.descricao,
      'obrigatoria', tr.obrigatoria, 'ativa', tr.ativa, 'created_at', tr.created_at,
      'etapas', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', st.id, 'ordem', st.ordem, 'titulo', st.titulo, 'descricao', st.descricao,
          'tipo', st.tipo, 'instrument_id', st.instrument_id, 'instrument_ref', st.instrument_ref,
          'training_id', st.training_id, 'obrigatoria', st.obrigatoria
        ) order by st.ordem) from public.track_steps st where st.track_id = tr.id
      ), '[]'::jsonb),
      'inscricoes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', en.id, 'employee_id', en.employee_id, 'user_id', en.user_id,
          'participante_nome', coalesce(en.participante_nome, emp.nome, pr.nome, 'Participante'),
          'status', en.status, 'etapa_atual', en.etapa_atual, 'progresso', en.progresso,
          'iniciado_em', en.iniciado_em, 'concluido_em', en.concluido_em,
          'etapas_status', coalesce((
            select jsonb_agg(jsonb_build_object(
              'step_id', sp.step_id, 'status', sp.status, 'score', sp.score,
              'observacao', sp.observacao, 'concluido_em', sp.concluido_em,
              'public_response_id', sp.public_response_id
            )) from public.track_step_progress sp where sp.enrollment_id = en.id
          ), '[]'::jsonb)
        ) order by en.created_at desc)
        from public.track_enrollments en
        left join public.employees emp on emp.id = en.employee_id
        left join public.profiles pr on pr.id = en.user_id
        where en.track_id = tr.id
          and (staff or en.user_id = uid or public.current_perfil() in ('gestor','rh_cliente'))
      ), '[]'::jsonb)
    ) order by tr.created_at desc)
    from public.development_tracks tr
    where tr.tenant_id = t and (tr.client_id is null or public.client_ok(tr.client_id))
  ), '[]'::jsonb);
end $$;

create or replace function public.nx_save_track(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  tr_id uuid;
  v_cli uuid;
  st jsonb; st_id uuid; ord int := 0;
  v_inst uuid; v_trn uuid;
begin
  if t is null or not public.has_cap('editar') then raise exception 'Sem permissão para salvar trilhas.'; end if;
  if coalesce(trim(p_payload->>'nome'), '') = '' then raise exception 'Informe o nome da trilha.'; end if;

  if nullif(p_payload->>'client_id', '') is not null and (p_payload->>'client_id') ~ '^[0-9a-f-]{36}$' then
    select id into v_cli from public.clients where id = (p_payload->>'client_id')::uuid and tenant_id = t;
  end if;

  if nullif(p_payload->>'id', '') is not null and (p_payload->>'id') ~ '^[0-9a-f-]{36}$' then
    update public.development_tracks set
      nome = trim(p_payload->>'nome'),
      descricao = p_payload->>'descricao',
      client_id = v_cli,
      obrigatoria = coalesce((p_payload->>'obrigatoria')::boolean, true),
      ativa = coalesce((p_payload->>'ativa')::boolean, true),
      updated_at = now()
    where id = (p_payload->>'id')::uuid and tenant_id = t
    returning id into tr_id;
  end if;

  if tr_id is null then
    insert into public.development_tracks (tenant_id, client_id, nome, descricao, obrigatoria, ativa, created_by)
      values (t, v_cli, trim(p_payload->>'nome'), p_payload->>'descricao',
              coalesce((p_payload->>'obrigatoria')::boolean, true),
              coalesce((p_payload->>'ativa')::boolean, true), auth.uid())
      returning id into tr_id;
  else
    delete from public.track_steps where track_id = tr_id and tenant_id = t;
  end if;

  if jsonb_typeof(p_payload->'etapas') = 'array' then
    for st in select * from jsonb_array_elements(p_payload->'etapas') loop
      ord := ord + 1;
      v_inst := null; v_trn := null;
      if nullif(st->>'instrument_id','') is not null and (st->>'instrument_id') ~ '^[0-9a-f-]{36}$' then
        select id into v_inst from public.instruments where id = (st->>'instrument_id')::uuid and tenant_id = t;
      end if;
      if nullif(st->>'training_id','') is not null and (st->>'training_id') ~ '^[0-9a-f-]{36}$' then
        select id into v_trn from public.trainings where id = (st->>'training_id')::uuid and tenant_id = t;
      end if;
      insert into public.track_steps (tenant_id, track_id, ordem, titulo, descricao, tipo, instrument_id, instrument_ref, training_id, obrigatoria)
        values (t, tr_id, ord, coalesce(nullif(trim(st->>'titulo'),''), 'Etapa ' || ord), st->>'descricao',
                case when st->>'tipo' = 'treinamento' then 'treinamento' else 'diagnostico' end,
                v_inst, nullif(st->>'instrument_ref',''), v_trn, coalesce((st->>'obrigatoria')::boolean, true))
        returning id into st_id;
    end loop;
  end if;

  perform public.log_event('Salvou trilha de desenvolvimento', 'development_tracks', trim(p_payload->>'nome'));
  return jsonb_build_object('track_id', tr_id);
end $$;

create or replace function public.nx_enroll_track(p_track_id uuid, p_employee_ids uuid[] default '{}', p_user_ids uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  tr public.development_tracks;
  eid uuid; uid uuid; enr_id uuid;
  st record; first_step boolean; cnt int := 0;
begin
  if t is null or not public.has_cap('editar') then raise exception 'Sem permissão.'; end if;
  select * into tr from public.development_tracks where id = p_track_id and tenant_id = t;
  if tr.id is null then raise exception 'Trilha não encontrada.'; end if;

  foreach eid in array coalesce(p_employee_ids, '{}') loop
    insert into public.track_enrollments (tenant_id, track_id, employee_id, participante_nome)
      select t, tr.id, e.id, e.nome from public.employees e where e.id = eid and e.tenant_id = t
      on conflict (track_id, employee_id) where employee_id is not null do nothing
      returning id into enr_id;
    if enr_id is not null then
      first_step := true;
      for st in select id from public.track_steps where track_id = tr.id order by ordem loop
        insert into public.track_step_progress (tenant_id, enrollment_id, step_id, status)
          values (t, enr_id, st.id, case when first_step then 'disponivel' else 'bloqueada' end)
          on conflict (enrollment_id, step_id) do nothing;
        first_step := false;
      end loop;
      cnt := cnt + 1;
    end if;
  end loop;

  foreach uid in array coalesce(p_user_ids, '{}') loop
    insert into public.track_enrollments (tenant_id, track_id, user_id, participante_nome)
      select t, tr.id, pr.id, pr.nome from public.profiles pr where pr.id = uid and pr.tenant_id = t
      on conflict (track_id, user_id) where user_id is not null do nothing
      returning id into enr_id;
    if enr_id is not null then
      first_step := true;
      for st in select id from public.track_steps where track_id = tr.id order by ordem loop
        insert into public.track_step_progress (tenant_id, enrollment_id, step_id, status)
          values (t, enr_id, st.id, case when first_step then 'disponivel' else 'bloqueada' end)
          on conflict (enrollment_id, step_id) do nothing;
        first_step := false;
      end loop;
      cnt := cnt + 1;
    end if;
  end loop;

  return jsonb_build_object('enrolled', cnt);
end $$;

create or replace function public.nx_complete_track_step(
  p_enrollment_id uuid, p_step_id uuid, p_score numeric default null,
  p_observacao text default null, p_public_response_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  enr public.track_enrollments;
  cur_step public.track_steps;
  prev_pending boolean;
  next_step public.track_steps;
  tot_steps int; done_steps int; pct int;
begin
  if t is null then raise exception 'Faça login.'; end if;
  select * into enr from public.track_enrollments where id = p_enrollment_id and tenant_id = t;
  if enr.id is null then raise exception 'Inscrição não encontrada.'; end if;
  if not (public.has_cap('editar') or enr.user_id = auth.uid()) then
    raise exception 'Sem permissão para concluir esta etapa.';
  end if;

  select * into cur_step from public.track_steps where id = p_step_id and track_id = enr.track_id;
  if cur_step.id is null then raise exception 'Etapa não encontrada.'; end if;

  -- Verifica se há alguma etapa obrigatória anterior ainda não concluída (sequência obrigatória)
  select exists (
    select 1 from public.track_steps s
    left join public.track_step_progress sp on sp.enrollment_id = enr.id and sp.step_id = s.id
    where s.track_id = enr.track_id and s.ordem < cur_step.ordem and s.obrigatoria = true
      and coalesce(sp.status, 'bloqueada') <> 'concluida'
  ) into prev_pending;

  if prev_pending then
    raise exception 'Conclua as etapas anteriores obrigatórias antes de avançar.';
  end if;

  insert into public.track_step_progress (tenant_id, enrollment_id, step_id, status, score, observacao, public_response_id, concluido_em)
    values (t, enr.id, cur_step.id, 'concluida', p_score, p_observacao, p_public_response_id, now())
    on conflict (enrollment_id, step_id) do update set
      status = 'concluida', score = coalesce(excluded.score, track_step_progress.score),
      observacao = coalesce(excluded.observacao, track_step_progress.observacao),
      public_response_id = coalesce(excluded.public_response_id, track_step_progress.public_response_id),
      concluido_em = now();

  -- Desbloqueia a próxima etapa na sequência
  select * into next_step from public.track_steps
    where track_id = enr.track_id and ordem > cur_step.ordem order by ordem limit 1;
  if next_step.id is not null then
    insert into public.track_step_progress (tenant_id, enrollment_id, step_id, status)
      values (t, enr.id, next_step.id, 'disponivel')
      on conflict (enrollment_id, step_id) do update set
        status = case when track_step_progress.status = 'concluida' then 'concluida' else 'disponivel' end;
  end if;

  select count(*) into tot_steps from public.track_steps where track_id = enr.track_id;
  select count(*) into done_steps from public.track_step_progress where enrollment_id = enr.id and status = 'concluida';
  pct := case when tot_steps > 0 then round((done_steps::numeric / tot_steps) * 100)::int else 100 end;

  update public.track_enrollments set
    status = case when done_steps >= tot_steps and tot_steps > 0 then 'concluida' else 'em_andamento' end,
    etapa_atual = coalesce(next_step.ordem, cur_step.ordem),
    progresso = pct,
    iniciado_em = coalesce(iniciado_em, now()),
    concluido_em = case when done_steps >= tot_steps and tot_steps > 0 then now() else null end
  where id = enr.id;

  return jsonb_build_object('progresso', pct, 'done', done_steps, 'total', tot_steps);
end $$;

-- ---------------------------------------------------------------------
-- 4) ATUALIZAÇÕES EM nx_save_instrument_full, nx_load_relational_workspace E nx_diagnostic_analytics
-- ---------------------------------------------------------------------

-- nx_diagnostic_analytics passa a respeitar ver_resultados e visibilidade configurada por diagnóstico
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
  if t is null or not public.has_cap('ver_resultados') then raise exception 'Sem permissão para visualizar resultados.'; end if;
  select coalesce(k_anonimato, 5) into k_min from public.politicas where tenant_id = t;
  can_ident := public.has_cap('respostas_identificadas');

  if p_campaign_id is not null then
    return public.campaign_results(p_campaign_id);
  end if;

  if p_link_id is not null then
    select * into l from public.public_links where id = p_link_id and tenant_id = t;
    if l.id is null then raise exception 'Link não encontrado.'; end if;
    if not public.nx_can_view_instrument_results(l.instrument_id) then
      raise exception 'Você não tem permissão para visualizar os resultados deste diagnóstico.';
    end if;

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
      'instrument_id', l.instrument_id,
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
        and public.nx_can_view_instrument_results(pl.instrument_id)
    ), '[]'::jsonb),
    'campanhas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cp.id, 'client_id', cp.client_id, 'instrument_id', cp.instrument_id,
        'nome', cp.nome, 'status', cp.status, 'versao', cp.versao, 'volume', cp.volume, 'prazo', cp.prazo,
        'total', (select count(*) from public.responses r where r.campaign_id = cp.id and r.concluida)
      ) order by cp.updated_at desc)
      from public.campaigns cp
      where cp.tenant_id = t and public.client_ok(cp.client_id)
        and public.nx_can_view_instrument_results(cp.instrument_id)
    ), '[]'::jsonb)
  );
end $$;

-- Atualiza nx_save_instrument_full para persistir result_config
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
      result_config = coalesce(p_payload->'result_config', result_config),
      updated_at = now()
    where id = inst_id and tenant_id = t;

    if existing.status <> 'rascunho' then
      return jsonb_build_object('instrument_id', inst_id, 'status', existing.status, 'versao', existing.versao, 'metadata_only', true);
    end if;

    delete from public.rule_tests where instrument_id = inst_id and tenant_id = t;
    delete from public.rules where instrument_id = inst_id and tenant_id = t;
    delete from public.questions where instrument_id = inst_id and tenant_id = t;
    delete from public.instrument_sections where instrument_id = inst_id and tenant_id = t;
  else
    insert into public.instruments (
      tenant_id, nome, metodologia, tipo, descricao, objetivo, versao, status,
      tempo_minutos, tempo_estimado, data_inicio, data_limite,
      identificacao, anonimo, resultado_exibir, resultado_email, mensagem_final, result_config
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
      p_payload->>'mensagem_final',
      coalesce(p_payload->'result_config', '{"formato":"completo","mostrar_indice":true,"mostrar_dimensoes":true,"mostrar_forcas_riscos":true,"mostrar_recomendacoes":true,"mostrar_comentarios":true,"visibilidade":"equipe","perfis":["dono","consultor","analista"],"usuarios":[]}'::jsonb)
    ) returning id into inst_id;
  end if;

  if jsonb_typeof(p_payload->'secoes') = 'array' then
    for sec in select * from jsonb_array_elements(p_payload->'secoes') loop
      si := si + 1;
      insert into public.instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao, peso, descricao)
        values (t, inst_id, si, coalesce(nullif(trim(sec->>'nome'), ''), 'Seção ' || si),
                coalesce(nullif(trim(sec->>'dim'), ''), nullif(trim(sec->>'dimensao'), ''), nullif(trim(sec->>'nome'), ''), 'Geral'),
                coalesce((sec->>'peso')::numeric, 1), sec->>'descricao')
        returning id into sec_id;
      if coalesce(sec->>'id', '') <> '' then sec_map := sec_map || jsonb_build_object(sec->>'id', sec_id::text); end if;

      qi := 0;
      if jsonb_typeof(sec->'perguntas') = 'array' then
        for q in select * from jsonb_array_elements(sec->'perguntas') loop
          continue when coalesce(trim(coalesce(q->>'t', q->>'enunciado', '')), '') = '';
          qi := qi + 1;
          begin v_tipo_q := coalesce(q->>'tipo', 'escala5')::public.pergunta_tipo;
          exception when others then v_tipo_q := 'escala5'::public.pergunta_tipo; end;
          insert into public.questions (
            tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes,
            escala_min, escala_max, rotulo_min, rotulo_max, obrigatoria, permite_na, item_reverso
          ) values (
            t, inst_id, sec_id, qi, trim(coalesce(q->>'t', q->>'enunciado')), v_tipo_q,
            coalesce(q->'opcoes', '[]'::jsonb), (q->>'min')::int, (q->>'max')::int, q->>'rotMin', q->>'rotMax',
            coalesce((q->>'obrig')::boolean, true), coalesce((q->>'na')::boolean, false), coalesce((q->>'rev')::boolean, false)
          ) returning id into q_id;
          if coalesce(q->>'id', '') <> '' then q_map := q_map || jsonb_build_object(q->>'id', q_id::text); end if;
        end loop;
      end if;
    end loop;
  end if;

  if jsonb_typeof(p_payload->'regras') = 'array' then
    for r in select * from jsonb_array_elements(p_payload->'regras') loop
      continue when coalesce(r->>'src', '') = '' or not (q_map ? (r->>'src'));
      ri := ri + 1;
      begin v_op := coalesce(r->>'op', 'eq')::public.regra_op; v_acao := coalesce(r->>'acao', 'mostrar')::public.regra_acao;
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
      if coalesce(r->>'id', '') <> '' then r_map := r_map || jsonb_build_object(r->>'id', r_id::text); end if;
    end loop;
  end if;

  if jsonb_typeof(p_payload->'testes') = 'array' then
    for tc in select * from jsonb_array_elements(p_payload->'testes') loop
      continue when coalesce(trim(tc->>'nome'), '') = '';
      insert into public.rule_tests (tenant_id, instrument_id, rule_id, nome, entrada, esperado)
        values (t, inst_id, case when r_map ? coalesce(tc->>'regra','') then (r_map->>(tc->>'regra'))::uuid else null end,
                trim(tc->>'nome'), coalesce(tc->>'entrada',''), coalesce(tc->>'esperado','Disparar'));
    end loop;
  end if;

  return jsonb_build_object('instrument_id', inst_id, 'status', 'rascunho', 'sec_map', sec_map, 'q_map', q_map);
end $$;

-- Grants
grant select, insert, update, delete on public.development_tracks to authenticated;
grant select, insert, update, delete on public.track_steps to authenticated;
grant select, insert, update, delete on public.track_enrollments to authenticated;
grant select, insert, update on public.track_step_progress to authenticated;

revoke execute on function
  public.nx_can_view_instrument_results(uuid),
  public.nx_load_tracks(),
  public.nx_save_track(jsonb),
  public.nx_enroll_track(uuid, uuid[], uuid[]),
  public.nx_complete_track_step(uuid, uuid, numeric, text, uuid)
from public, anon;

grant execute on function
  public.nx_can_view_instrument_results(uuid),
  public.nx_load_tracks(),
  public.nx_save_track(jsonb),
  public.nx_enroll_track(uuid, uuid[], uuid[]),
  public.nx_complete_track_step(uuid, uuid, numeric, text, uuid)
to authenticated;
