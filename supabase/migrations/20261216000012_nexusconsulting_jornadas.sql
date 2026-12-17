-- NexusConsulting · 012 · JORNADAS DE DIAGNÓSTICO
-- Fluxo: cliente → público (lista de e-mails) → trilha de diagnósticos → convites com link individual →
-- confirmação → próxima etapa automática → lembretes → resultados/9 Box → PDI → devolutiva ao profissional e gestor
-- → página do profissional para acompanhar e atualizar o plano.
-- Tudo relacional, por consultoria (RLS), com índices para centenas de empresas e milhares de pessoas.

-- ============ TABELAS ============
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_ref text,
  client_nome text,
  nome text not null,
  status text not null default 'rascunho' check (status in ('rascunho','ativa','encerrada')),
  config jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journeys_tenant_idx on public.journeys (tenant_id, created_at desc);
create index if not exists journeys_client_idx on public.journeys (tenant_id, client_ref);

create table if not exists public.journey_steps (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  ordem int not null default 1,
  titulo text not null,
  link_slug text not null,
  instrument_ref text,
  finalidade text not null default 'diagnostico' check (finalidade in ('diagnostico','desempenho','potencial','comportamento','cultura','softskills','outro')),
  disparo text not null default 'auto' check (disparo in ('auto','manual')),
  liberada boolean not null default false,
  prazo_dias int not null default 7 check (prazo_dias between 1 and 180)
);
create index if not exists journey_steps_j_idx on public.journey_steps (journey_id, ordem);

create table if not exists public.journey_people (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  nome text not null,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  setor text, cargo text, gestor_nome text,
  gestor_email text check (gestor_email is null or gestor_email = lower(gestor_email)),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  gestor_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  unique (journey_id, email)
);
create index if not exists journey_people_j_idx on public.journey_people (journey_id);

create table if not exists public.journey_invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  step_id uuid not null references public.journey_steps(id) on delete cascade,
  person_id uuid not null references public.journey_people(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status text not null default 'pendente' check (status in ('pendente','enviado','respondido','cancelado')),
  enviado_em timestamptz, prazo date,
  lembretes int not null default 0, ultimo_lembrete timestamptz,
  respondido_em timestamptz,
  response_id uuid references public.public_responses(id) on delete set null,
  unique (step_id, person_id)
);
create index if not exists journey_invites_j_idx on public.journey_invites (journey_id, status);
create index if not exists journey_invites_p_idx on public.journey_invites (person_id);
create index if not exists journey_invites_rem_idx on public.journey_invites (status, enviado_em) where status = 'enviado';

create table if not exists public.journey_pdis (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  person_id uuid not null unique references public.journey_people(id) on delete cascade,
  status text not null default 'rascunho' check (status in ('rascunho','publicado')),
  resumo text,
  ninebox jsonb,
  acoes jsonb not null default '[]'::jsonb,
  historico jsonb not null default '[]'::jsonb,
  publicado_em timestamptz,
  atualizado_em timestamptz not null default now()
);
create index if not exists journey_pdis_j_idx on public.journey_pdis (journey_id);

-- ============ RLS: equipe da consultoria ============
do $$ declare t text; begin
  foreach t in array array['journeys','journey_steps','journey_people','journey_invites','journey_pdis'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists p_staff on public.%I', t);
    execute format('create policy p_staff on public.%I for all to authenticated using (tenant_id = (select public.current_tenant()) and (select public.is_staff())) with check (tenant_id = (select public.current_tenant()) and (select public.is_staff()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ============ E-MAIL ============
alter table public.email_outbox drop constraint if exists email_outbox_tipo_check;
alter table public.email_outbox add constraint email_outbox_tipo_check
  check (tipo in ('admin','respondente','j_convite','j_lembrete','j_confirmacao','j_devolutiva','j_devolutiva_gestor'));
create index if not exists email_outbox_fila_idx on public.email_outbox (status, created_at) where status in ('pendente','processando');

create or replace function public.nx_j_btn(p_url text, p_txt text) returns text language sql immutable set search_path = public as $$
  select '<p style="margin:22px 0"><a href="' || public.nx_esc(p_url) || '" style="background:#465fff;color:#fff;padding:12px 22px;border-radius:9px;text-decoration:none;font-weight:bold;display:inline-block">' || public.nx_esc(p_txt) || '</a></p>'
      || '<p style="font-size:12px;color:#98a2b3">Se o botão não funcionar, copie este endereço: ' || public.nx_esc(p_url) || '</p>'
$$;
create or replace function public.nx_j_url(j public.journeys) returns text language sql stable set search_path = public as $$
  select rtrim(coalesce(nullif(j.config->>'app_url',''), 'https://rh.carlossilvajr.com.br'), '/')
$$;

-- enfileira convite ou lembrete de uma etapa para uma pessoa
create or replace function public.nx_j_enfileirar(p_invite uuid, p_tipo text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.journey_invites; s public.journey_steps; p public.journey_people; j public.journeys; emp public.tenants; url text; corpo text; tit text; msg text;
begin
  select * into i from public.journey_invites where id = p_invite;
  select * into s from public.journey_steps where id = i.step_id;
  select * into p from public.journey_people where id = i.person_id;
  select * into j from public.journeys where id = i.journey_id;
  select * into emp from public.tenants where id = j.tenant_id;
  url := public.nx_j_url(j) || '/#j-' || i.token;
  msg := nullif(trim(j.config->>'mensagem'), '');
  tit := case when p_tipo = 'j_lembrete' then 'Lembrete: ' || s.titulo else s.titulo end;
  corpo := '<p>Olá, ' || public.nx_esc(split_part(p.nome, ' ', 1)) || '!</p>'
    || case when p_tipo = 'j_lembrete'
         then '<p>Ainda não recebemos a sua participação em <b>' || public.nx_esc(s.titulo) || '</b>. Leva poucos minutos.</p>'
         else '<p>Você foi convidado(a) a participar de <b>' || public.nx_esc(s.titulo) || '</b>' || coalesce(', parte do programa <b>' || public.nx_esc(j.nome) || '</b>', '') || '.</p>' end
    || case when msg is not null and p_tipo <> 'j_lembrete' then '<p style="white-space:pre-line">' || public.nx_esc(msg) || '</p>' else '' end
    || public.nx_j_btn(url, 'Responder agora')
    || case when i.prazo is not null then '<p>Prazo: <b>' || to_char(i.prazo, 'DD/MM/YYYY') || '</b></p>' else '' end
    || '<p style="font-size:12px;color:#667085">Este link é pessoal. Suas respostas são tratadas com sigilo, conforme a LGPD.</p>';
  insert into public.email_outbox (tenant_id, tipo, para, assunto, html)
    values (j.tenant_id, p_tipo, p.email, tit || coalesce(' · ' || emp.nome, ''), public.nx_email_html(emp.nome, emp.logo_url, tit, corpo));
end $$;

-- cria (se preciso) e envia o convite de uma etapa para uma pessoa
create or replace function public.nx_j_convidar(p_step uuid, p_person uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare s public.journey_steps; iid uuid; st text;
begin
  select * into s from public.journey_steps where id = p_step;
  insert into public.journey_invites (tenant_id, journey_id, step_id, person_id, prazo)
    values (s.tenant_id, s.journey_id, s.id, p_person, current_date + s.prazo_dias)
    on conflict (step_id, person_id) do nothing;
  select id, status into iid, st from public.journey_invites where step_id = p_step and person_id = p_person;
  if st <> 'pendente' then return false; end if;
  update public.journey_invites set status = 'enviado', enviado_em = now(), prazo = coalesce(prazo, current_date + s.prazo_dias) where id = iid;
  perform public.nx_j_enfileirar(iid, 'j_convite');
  return true;
end $$;

-- ============ AÇÕES DA CONSULTORA ============
create or replace function public.nx_j_check(p_journey uuid) returns public.journeys
language plpgsql stable security definer set search_path = public as $$
declare j public.journeys;
begin
  select * into j from public.journeys where id = p_journey;
  if j.id is null or j.tenant_id <> public.current_tenant() or not public.is_staff() then raise exception 'Jornada não encontrada.'; end if;
  return j;
end $$;

-- inicia a jornada: libera a 1ª etapa para todos
create or replace function public.nx_jornada_iniciar(p_journey uuid, p_app_url text default null) returns int
language plpgsql security definer set search_path = public as $$
declare j public.journeys; s public.journey_steps; p record; n int := 0;
begin
  j := public.nx_j_check(p_journey);
  if not exists (select 1 from public.journey_steps where journey_id = j.id) then raise exception 'Adicione pelo menos uma etapa à trilha.'; end if;
  if not exists (select 1 from public.journey_people where journey_id = j.id) then raise exception 'Adicione o público (lista de e-mails).'; end if;
  update public.journeys set status = 'ativa', updated_at = now(),
    config = config || case when coalesce(p_app_url,'') ~ '^https://' then jsonb_build_object('app_url', p_app_url) else '{}'::jsonb end
    where id = j.id;
  select * into s from public.journey_steps where journey_id = j.id order by ordem limit 1;
  update public.journey_steps set liberada = true where id = s.id;
  for p in select id from public.journey_people where journey_id = j.id loop
    if public.nx_j_convidar(s.id, p.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- libera uma etapa (manual): envia para quem já concluiu a etapa anterior
create or replace function public.nx_jornada_liberar(p_step uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s public.journey_steps; ant uuid; p record; n int := 0;
begin
  select * into s from public.journey_steps where id = p_step;
  perform public.nx_j_check(s.journey_id);
  update public.journey_steps set liberada = true where id = s.id;
  select id into ant from public.journey_steps where journey_id = s.journey_id and ordem < s.ordem order by ordem desc limit 1;
  for p in select pp.id from public.journey_people pp where pp.journey_id = s.journey_id
      and (ant is null or exists (select 1 from public.journey_invites x where x.step_id = ant and x.person_id = pp.id and x.status = 'respondido')) loop
    if public.nx_j_convidar(s.id, p.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- convida pessoas incluídas depois do início (todas as etapas já liberadas, na ordem)
create or replace function public.nx_jornada_sincronizar(p_journey uuid) returns int
language plpgsql security definer set search_path = public as $$
declare j public.journeys; s public.journey_steps; n int := 0;
begin
  j := public.nx_j_check(p_journey);
  if j.status <> 'ativa' then return 0; end if;
  select * into s from public.journey_steps where journey_id = j.id order by ordem limit 1;
  select count(*) into n from (select public.nx_j_convidar(s.id, pp.id) ok from public.journey_people pp where pp.journey_id = j.id) x where ok;
  return n;
end $$;

-- lembrete manual para quem ainda não respondeu
create or replace function public.nx_jornada_lembrar(p_journey uuid) returns int
language plpgsql security definer set search_path = public as $$
declare j public.journeys; i record; n int := 0;
begin
  j := public.nx_j_check(p_journey);
  for i in select id from public.journey_invites where journey_id = j.id and status = 'enviado'
      and coalesce(ultimo_lembrete, enviado_em) < now() - interval '12 hours' loop
    update public.journey_invites set lembretes = lembretes + 1, ultimo_lembrete = now() where id = i.id;
    perform public.nx_j_enfileirar(i.id, 'j_lembrete'); n := n + 1;
  end loop;
  return n;
end $$;

-- lembretes automáticos (agendado): a cada N dias, no máximo M lembretes
create or replace function public.nx_jornada_lembretes_auto() returns int
language plpgsql security definer set search_path = public as $$
declare i record; n int := 0;
begin
  for i in
    select x.id from public.journey_invites x join public.journeys j on j.id = x.journey_id
    where j.status = 'ativa' and x.status = 'enviado'
      and coalesce((j.config->>'lembretes_auto')::boolean, true)
      and x.lembretes < coalesce((j.config->>'max_lembretes')::int, 2)
      and coalesce(x.ultimo_lembrete, x.enviado_em) < now() - make_interval(days => greatest(1, coalesce((j.config->>'lembrete_dias')::int, 3)))
    limit 2000
  loop
    update public.journey_invites set lembretes = lembretes + 1, ultimo_lembrete = now() where id = i.id;
    perform public.nx_j_enfileirar(i.id, 'j_lembrete'); n := n + 1;
  end loop;
  return n;
end $$;

-- lista de jornadas com indicadores
create or replace function public.nx_jornada_lista() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
    select j.id, j.nome, j.status, j.client_ref, j.client_nome, j.created_at,
      (select count(*) from public.journey_people p where p.journey_id = j.id) pessoas,
      (select count(*) from public.journey_steps s where s.journey_id = j.id) etapas,
      (select count(*) from public.journey_invites i where i.journey_id = j.id and i.status in ('enviado','respondido')) convites,
      (select count(*) from public.journey_invites i where i.journey_id = j.id and i.status = 'respondido') respostas,
      (select count(*) from public.journey_pdis d where d.journey_id = j.id and d.status = 'publicado') pdis
    from public.journeys j where j.tenant_id = public.current_tenant() and public.is_staff()
  ) x
$$;

-- painel completo de uma jornada
create or replace function public.nx_jornada_painel(p_journey uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare j public.journeys;
begin
  j := public.nx_j_check(p_journey);
  return jsonb_build_object(
    'jornada', to_jsonb(j),
    'etapas', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object(
        'enviados', (select count(*) from public.journey_invites i where i.step_id = s.id and i.status in ('enviado','respondido')),
        'respondidos', (select count(*) from public.journey_invites i where i.step_id = s.id and i.status = 'respondido')) order by s.ordem)
      from public.journey_steps s where s.journey_id = j.id), '[]'::jsonb),
    'pessoas', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'setor', p.setor, 'cargo', p.cargo,
        'gestor_nome', p.gestor_nome, 'gestor_email', p.gestor_email, 'token', p.token,
        'convites', coalesce((select jsonb_agg(jsonb_build_object('step_id', i.step_id, 'status', i.status, 'enviado_em', i.enviado_em, 'respondido_em', i.respondido_em,
              'lembretes', i.lembretes, 'prazo', i.prazo, 'resultado', r.resultado))
            from public.journey_invites i left join public.public_responses r on r.id = i.response_id where i.person_id = p.id), '[]'::jsonb),
        'pdi', (select to_jsonb(d) - 'historico' from public.journey_pdis d where d.person_id = p.id)) order by p.nome)
      from public.journey_people p where p.journey_id = j.id), '[]'::jsonb),
    'emails', jsonb_build_object(
        'pendentes', (select count(*) from public.email_outbox e where e.tenant_id = j.tenant_id and e.tipo like 'j\_%' and e.status in ('pendente','processando')),
        'erros', (select count(*) from public.email_outbox e where e.tenant_id = j.tenant_id and e.tipo like 'j\_%' and e.status = 'erro' and e.created_at > now() - interval '7 days'))
  );
end $$;

-- PDI: salvar e (opcional) publicar com devolutiva ao profissional e ao gestor
create or replace function public.nx_pdi_salvar(p_person uuid, p_resumo text, p_ninebox jsonb, p_acoes jsonb, p_publicar boolean default false, p_avisar_gestor boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.journey_people; j public.journeys; emp public.tenants; d public.journey_pdis; url text; corpo text; ja boolean;
begin
  select * into p from public.journey_people where id = p_person;
  if p.id is null then raise exception 'Pessoa não encontrada.'; end if;
  j := public.nx_j_check(p.journey_id);
  if jsonb_typeof(coalesce(p_acoes,'[]'::jsonb)) <> 'array' then raise exception 'Ações inválidas.'; end if;
  select (status = 'publicado') into ja from public.journey_pdis where person_id = p.id;
  insert into public.journey_pdis (tenant_id, journey_id, person_id, resumo, ninebox, acoes, status, publicado_em, atualizado_em)
    values (j.tenant_id, j.id, p.id, p_resumo, p_ninebox, coalesce(p_acoes,'[]'::jsonb), case when p_publicar then 'publicado' else 'rascunho' end, case when p_publicar then now() end, now())
    on conflict (person_id) do update set resumo = excluded.resumo, ninebox = excluded.ninebox, acoes = excluded.acoes,
      status = case when p_publicar then 'publicado' else journey_pdis.status end,
      publicado_em = case when p_publicar then coalesce(journey_pdis.publicado_em, now()) else journey_pdis.publicado_em end,
      atualizado_em = now()
    returning * into d;
  if p_publicar and not coalesce(ja, false) then
    select * into emp from public.tenants where id = j.tenant_id;
    url := public.nx_j_url(j) || '/#meu-' || p.token;
    corpo := '<p>Olá, ' || public.nx_esc(split_part(p.nome, ' ', 1)) || '!</p><p>Seus resultados e o seu <b>Plano de Desenvolvimento Individual (PDI)</b> estão prontos.</p>'
      || '<p>Na sua página você acompanha os resultados, marca as ações concluídas e registra o seu progresso.</p>' || public.nx_j_btn(url, 'Ver meus resultados e meu plano');
    insert into public.email_outbox (tenant_id, tipo, para, assunto, html)
      values (j.tenant_id, 'j_devolutiva', p.email, 'Seus resultados e seu plano de desenvolvimento · ' || emp.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Seu plano de desenvolvimento', corpo));
    if p_avisar_gestor and p.gestor_email is not null then
      url := public.nx_j_url(j) || '/#meu-' || p.gestor_token;
      corpo := '<p>Olá' || coalesce(', ' || public.nx_esc(split_part(p.gestor_nome, ' ', 1)), '') || '!</p><p>Os resultados e o plano de desenvolvimento de <b>' || public.nx_esc(p.nome) || '</b> estão disponíveis.</p>'
        || '<p>Acompanhe a evolução e deixe comentários para apoiar o desenvolvimento.</p>' || public.nx_j_btn(url, 'Acompanhar o plano');
      insert into public.email_outbox (tenant_id, tipo, para, assunto, html)
        values (j.tenant_id, 'j_devolutiva_gestor', p.gestor_email, 'Plano de desenvolvimento de ' || p.nome || ' · ' || emp.nome, public.nx_email_html(emp.nome, emp.logo_url, 'Plano de desenvolvimento da equipe', corpo));
    end if;
  end if;
  return to_jsonb(d);
end $$;

-- ============ RESPONDENTE (acesso por link pessoal, sem login) ============
create or replace function public.nx_jornada_convite(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i public.journey_invites; s public.journey_steps; p public.journey_people; j public.journeys; emp public.tenants;
begin
  select * into i from public.journey_invites where token = p_token;
  if i.id is null or i.status = 'cancelado' then return null; end if;
  select * into s from public.journey_steps where id = i.step_id;
  select * into p from public.journey_people where id = i.person_id;
  select * into j from public.journeys where id = i.journey_id;
  select * into emp from public.tenants where id = j.tenant_id;
  return jsonb_build_object('slug', s.link_slug, 'etapa', s.titulo, 'jornada', j.nome, 'status', i.status, 'prazo', i.prazo,
    'encerrada', j.status = 'encerrada', 'nome', p.nome, 'email', p.email, 'meu', p.token,
    'empresa', jsonb_build_object('nome', emp.nome, 'logo_url', emp.logo_url));
end $$;

create or replace function public.nx_jornada_submit(p_token text, p_respostas jsonb, p_consent text default null, p_ua text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.journey_invites; s public.journey_steps; p public.journey_people; j public.journeys; l public.public_links; emp public.tenants;
  rid uuid; res jsonb; prox public.journey_steps; corpo text; nprox boolean := false;
begin
  select * into i from public.journey_invites where token = p_token for update;
  if i.id is null or i.status = 'cancelado' then raise exception 'Convite inválido.'; end if;
  if i.status = 'respondido' then raise exception 'Você já respondeu esta etapa. Obrigado!'; end if;
  select * into j from public.journeys where id = i.journey_id;
  if j.status = 'encerrada' then raise exception 'Este programa já foi encerrado.'; end if;
  select * into s from public.journey_steps where id = i.step_id;
  select * into p from public.journey_people where id = i.person_id;
  select * into l from public.public_links where slug = s.link_slug;
  if l.id is null then raise exception 'Questionário indisponível.'; end if;
  if octet_length(coalesce(p_respostas,'{}'::jsonb)::text) > 300000 then raise exception 'Resposta grande demais.'; end if;
  res := public.nx_compute_result(l.snapshot, coalesce(p_respostas, '{}'::jsonb));
  insert into public.public_responses (tenant_id, link_id, anonimo, identificacao, respostas, resultado, consentimento_versao, user_agent)
    values (l.tenant_id, l.id, false, jsonb_strip_nulls(jsonb_build_object('nome', p.nome, 'email', p.email, 'setor', p.setor, 'cargo', p.cargo, 'jornada', j.nome)),
            coalesce(p_respostas,'{}'::jsonb), res, p_consent, left(p_ua, 300))
    returning id into rid;
  update public.journey_invites set status = 'respondido', respondido_em = now(), response_id = rid where id = i.id;
  if coalesce(p_consent,'') <> '' then
    insert into public.consents (tenant_id, titular, finalidade, termo_versao) values (j.tenant_id, p.nome, 'Programa ' || j.nome || ' · ' || s.titulo, p_consent);
  end if;
  -- próxima etapa automática
  select * into prox from public.journey_steps where journey_id = j.id and ordem > s.ordem order by ordem limit 1;
  if prox.id is not null and (prox.disparo = 'auto' or prox.liberada) then
    update public.journey_steps set liberada = true where id = prox.id and not liberada;
    nprox := public.nx_j_convidar(prox.id, p.id);
  end if;
  select * into emp from public.tenants where id = j.tenant_id;
  corpo := '<p>Olá, ' || public.nx_esc(split_part(p.nome,' ',1)) || '!</p><p>Recebemos a sua participação em <b>' || public.nx_esc(s.titulo) || '</b>. Obrigado!</p>'
    || case when nprox then '<p>A próxima etapa do programa já foi enviada para você em outro e-mail.</p>'
            when prox.id is not null then '<p>A próxima etapa será enviada assim que for liberada pela consultoria.</p>'
            else '<p>Você concluiu todas as etapas. Assim que os resultados forem analisados, você receberá a sua devolutiva por e-mail.</p>' end;
  insert into public.email_outbox (tenant_id, response_id, tipo, para, assunto, html)
    values (j.tenant_id, rid, 'j_confirmacao', p.email, 'Recebemos sua participação · ' || s.titulo, public.nx_email_html(emp.nome, emp.logo_url, 'Participação confirmada', corpo));
  return jsonb_build_object('id', rid, 'proxima', nprox, 'ultima', prox.id is null,
    'resultado', case when coalesce((l.config->>'resultado_exibir')::boolean, false) then res else null end);
end $$;

-- ============ PÁGINA DO PROFISSIONAL / GESTOR ============
create or replace function public.nx_meu_plano(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.journey_people; papel text; j public.journeys; emp public.tenants; d public.journey_pdis;
begin
  select * into p from public.journey_people where token = p_token;
  if p.id is not null then papel := 'profissional';
  else select * into p from public.journey_people where gestor_token = p_token; if p.id is not null then papel := 'gestor'; end if; end if;
  if p.id is null then return null; end if;
  select * into j from public.journeys where id = p.journey_id;
  select * into emp from public.tenants where id = j.tenant_id;
  select * into d from public.journey_pdis where person_id = p.id and status = 'publicado';
  return jsonb_build_object('papel', papel, 'nome', p.nome, 'cargo', p.cargo, 'setor', p.setor, 'gestor_nome', p.gestor_nome,
    'jornada', j.nome, 'cliente', j.client_nome, 'empresa', jsonb_build_object('nome', emp.nome, 'logo_url', emp.logo_url),
    'etapas', coalesce((select jsonb_agg(jsonb_build_object('titulo', s.titulo, 'finalidade', s.finalidade, 'status', coalesce(i.status, 'aguardando'),
        'respondido_em', i.respondido_em, 'prazo', i.prazo, 'link', case when i.status = 'enviado' and papel = 'profissional' then i.token end,
        'resultado', case when d.id is not null then r.resultado end) order by s.ordem)
      from public.journey_steps s left join public.journey_invites i on i.step_id = s.id and i.person_id = p.id
      left join public.public_responses r on r.id = i.response_id where s.journey_id = j.id), '[]'::jsonb),
    'pdi', case when d.id is null then null else jsonb_build_object('resumo', d.resumo, 'ninebox', d.ninebox, 'acoes', d.acoes,
      'historico', d.historico, 'publicado_em', d.publicado_em, 'atualizado_em', d.atualizado_em) end);
end $$;

create or replace function public.nx_meu_plano_atualizar(p_token text, p_acao text, p_status text default null, p_progresso int default null, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.journey_people; papel text; d public.journey_pdis; novas jsonb := '[]'::jsonb; a jsonb; achou boolean := false; nota text := left(trim(coalesce(p_nota,'')), 1000);
begin
  select * into p from public.journey_people where token = p_token;
  if p.id is not null then papel := 'profissional';
  else select * into p from public.journey_people where gestor_token = p_token; if p.id is not null then papel := 'gestor'; end if; end if;
  if p.id is null then raise exception 'Link inválido.'; end if;
  select * into d from public.journey_pdis where person_id = p.id and status = 'publicado' for update;
  if d.id is null then raise exception 'Plano ainda não publicado.'; end if;
  if p_status is not null and p_status not in ('a_fazer','em_andamento','concluida') then raise exception 'Status inválido.'; end if;
  if papel = 'gestor' and (p_status is not null or p_progresso is not null) then raise exception 'O gestor pode apenas comentar.'; end if;
  for a in select * from jsonb_array_elements(d.acoes) loop
    if a->>'id' = p_acao then
      achou := true;
      if p_status is not null then a := a || jsonb_build_object('status', p_status); end if;
      if p_progresso is not null then a := a || jsonb_build_object('progresso', greatest(0, least(100, p_progresso))); end if;
      if nota <> '' then a := jsonb_set(a, '{notas}', coalesce(a->'notas','[]'::jsonb) || jsonb_build_array(jsonb_build_object('autor', papel, 'nome', case when papel='gestor' then coalesce(p.gestor_nome,'Gestor') else p.nome end, 'texto', nota, 'em', now()))); end if;
    end if;
    novas := novas || jsonb_build_array(a);
  end loop;
  if not achou then raise exception 'Ação não encontrada.'; end if;
  update public.journey_pdis set acoes = novas, atualizado_em = now(),
    historico = (historico || jsonb_build_array(jsonb_build_object('acao', p_acao, 'papel', papel, 'status', p_status, 'progresso', p_progresso, 'nota', nullif(nota,''), 'em', now())))
  where id = d.id;
  return novas;
end $$;

-- ============ FILA DE E-MAIL DA JORNADA ============
create or replace function public.nx_claim_jornada_outbox(p_limit int default 100) returns setof public.email_outbox
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select id from public.email_outbox
    where tipo like 'j\_%' and tentativas < 5
      and (status = 'pendente' or (status = 'processando' and claimed_at < now() - interval '5 minutes'))
    order by created_at limit greatest(1, least(coalesce(p_limit, 100), 100))
    for update skip locked)
  update public.email_outbox e set status = 'processando', claimed_at = now(), tentativas = e.tentativas + 1
    from picked where e.id = picked.id returning e.*;
end $$;

-- ============ PERMISSÕES ============
revoke execute on function public.nx_j_btn(text, text), public.nx_j_url(public.journeys), public.nx_j_enfileirar(uuid, text),
  public.nx_j_convidar(uuid, uuid), public.nx_j_check(uuid), public.nx_jornada_lembretes_auto(), public.nx_claim_jornada_outbox(int) from public, anon, authenticated;
grant execute on function public.nx_claim_jornada_outbox(int), public.nx_jornada_lembretes_auto() to service_role;
revoke execute on function public.nx_jornada_iniciar(uuid, text), public.nx_jornada_liberar(uuid), public.nx_jornada_sincronizar(uuid),
  public.nx_jornada_lembrar(uuid), public.nx_jornada_lista(), public.nx_jornada_painel(uuid),
  public.nx_pdi_salvar(uuid, text, jsonb, jsonb, boolean, boolean) from public, anon;
grant execute on function public.nx_jornada_iniciar(uuid, text), public.nx_jornada_liberar(uuid), public.nx_jornada_sincronizar(uuid),
  public.nx_jornada_lembrar(uuid), public.nx_jornada_lista(), public.nx_jornada_painel(uuid),
  public.nx_pdi_salvar(uuid, text, jsonb, jsonb, boolean, boolean) to authenticated;
revoke execute on function public.nx_jornada_convite(text), public.nx_jornada_submit(text, jsonb, text, text),
  public.nx_meu_plano(text), public.nx_meu_plano_atualizar(text, text, text, int, text) from public;
grant execute on function public.nx_jornada_convite(text), public.nx_jornada_submit(text, jsonb, text, text),
  public.nx_meu_plano(text), public.nx_meu_plano_atualizar(text, text, text, int, text) to anon, authenticated;

-- ============ AGENDAMENTO: lembretes + envio da fila a cada 10 minutos ============
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'nx-jornada-automacao';
  perform cron.schedule('nx-jornada-automacao', '*/10 * * * *', $c$
    select public.nx_jornada_lembretes_auto();
    select net.http_post(url := 'https://imbpwknjiumqerppztia.supabase.co/functions/v1/nx-jornada',
      body := '{"acao":"processar"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 55000)
    where exists (select 1 from public.email_outbox where tipo like 'j\_%' and status = 'pendente');
  $c$);
end $$;
