-- =====================================================================
-- NexusConsulting · Funções, regras de negócio, auditoria, RLS e storage
-- =====================================================================

-- ---------------------------------------------------------------------
-- CONTEXTO DO USUÁRIO
-- ---------------------------------------------------------------------
create or replace function public.current_tenant() returns uuid
language sql stable security definer set search_path = public as $$
  select tenant_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_perfil() returns public.perfil
language sql stable security definer set search_path = public as $$
  select perfil from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select perfil in ('dono','consultor','analista') and ativo from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.has_cap(cap text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p public.permissoes; pf public.perfil; t uuid;
begin
  select perfil, tenant_id into pf, t from public.profiles where id = auth.uid() and ativo;
  if pf is null then return false; end if;
  select * into p from public.permissoes where tenant_id = t and perfil = pf;
  if p is null then return pf = 'dono'; end if;
  return case cap
    when 'editar' then p.editar when 'publicar' then p.publicar when 'exportar' then p.exportar
    when 'acessos' then p.acessos when 'financeiro' then p.financeiro
    when 'respostas_identificadas' then p.respostas_identificadas when 'liberar_resultados' then p.liberar_resultados
    else false end;
end $$;

-- escopo por cliente (RN-01 / R-P1)
create or replace function public.client_ok(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when cid is null then public.is_staff()
    else exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.ativo
        and ( (p.perfil in ('dono','consultor','analista') and (p.todos_clientes or exists (select 1 from public.user_clients uc where uc.user_id = p.id and uc.client_id = cid)))
           or (p.perfil in ('rh_cliente','gestor') and exists (select 1 from public.user_clients uc where uc.user_id = p.id and uc.client_id = cid)) )
    ) end
$$;

create or replace function public.contrato_vigente(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contracts c where c.client_id = cid and c.status = 'assinado' and (c.fim is null or c.fim >= current_date))
$$;

-- ---------------------------------------------------------------------
-- NOVO USUÁRIO: cria consultoria (dono) ou entra por convite
-- metadata de convite: {tenant_id, perfil, nome, client_ids[]}
-- ---------------------------------------------------------------------
create or replace function public.seed_tenant_defaults(t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.permissoes (tenant_id, perfil, editar, publicar, exportar, acessos, financeiro, respostas_identificadas, liberar_resultados) values
    (t,'dono',true,true,true,true,true,true,true),
    (t,'consultor',true,true,true,false,false,true,true),
    (t,'analista',false,false,true,false,false,false,false),
    (t,'gestor',false,false,true,false,false,false,false),
    (t,'respondente',false,false,false,false,false,false,false),
    (t,'rh_cliente',false,false,true,false,false,false,false)
  on conflict do nothing;
  insert into public.politicas (tenant_id) values (t) on conflict do nothing;
  insert into public.notification_rules (tenant_id, prazo_relativo, canal, destinatario) values
    (t,-7,'app','responsavel'),(t,-1,'email','responsavel'),(t,0,'email','ambos'),(t,3,'escalonamento','escalonamento');
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid; pf public.perfil; nm text; c uuid;
begin
  nm := coalesce(new.raw_user_meta_data->>'nome', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1));
  if new.raw_user_meta_data ? 'tenant_id' then
    t := (new.raw_user_meta_data->>'tenant_id')::uuid;
    pf := coalesce((new.raw_user_meta_data->>'perfil')::public.perfil, 'consultor');
    insert into public.profiles (id, tenant_id, nome, email, perfil, todos_clientes)
      values (new.id, t, nm, new.email, pf, pf in ('dono','consultor','analista') and not (new.raw_user_meta_data ? 'client_ids'));
    if new.raw_user_meta_data ? 'client_ids' then
      for c in select (jsonb_array_elements_text(new.raw_user_meta_data->'client_ids'))::uuid loop
        insert into public.user_clients (user_id, client_id, tenant_id) values (new.id, c, t) on conflict do nothing;
      end loop;
    end if;
  else
    insert into public.tenants (nome, consultor_principal) values (coalesce(new.raw_user_meta_data->>'consultoria', 'Minha consultoria'), nm) returning id into t;
    insert into public.profiles (id, tenant_id, nome, email, perfil) values (new.id, t, nm, new.email, 'dono');
    perform public.seed_tenant_defaults(t);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- AUDITORIA (CA-02) — gatilho genérico com antes/depois
-- ---------------------------------------------------------------------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid; pf text; nm text; rid text;
begin
  t := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'tenant_id', null)::uuid;
  if t is null then return coalesce(new, old); end if;
  select perfil::text, nome into pf, nm from public.profiles where id = auth.uid();
  rid := (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id';
  insert into public.audit_events (tenant_id, user_id, usuario, perfil, acao, entidade, entidade_id, resumo, antes, depois)
  values (t, auth.uid(), coalesce(nm,'sistema'), coalesce(pf,'sistema'),
          lower(tg_op), tg_table_name, rid,
          tg_table_name || ' ' || lower(tg_op),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','permissoes','politicas','clients','employees','opportunities','proposals','contracts','contract_installments','contract_amendments','projects','deliverables',
    'instruments','instrument_sections','questions','rules','rule_tests','instrument_versions','campaigns','cycles','calibrations','ninebox_moves','pdis',
    'controls','control_evidences','action_plans','notification_rules','documents','consents','user_clients'] loop
    execute format('drop trigger if exists trg_audit on public.%I; create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_row();', t, t);
  end loop;
end $$;

-- registro manual (exportações, acessos a dados sensíveis, simulações…)
create or replace function public.log_event(p_acao text, p_entidade text default null, p_resumo text default null, p_justificativa text default null, p_antes jsonb default null, p_depois jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
declare pf text; nm text; t uuid;
begin
  select perfil::text, nome, tenant_id into pf, nm, t from public.profiles where id = auth.uid();
  if t is null then raise exception 'Usuário sem consultoria'; end if;
  insert into public.audit_events (tenant_id, user_id, usuario, perfil, acao, entidade, resumo, justificativa, antes, depois)
  values (t, auth.uid(), nm, pf, p_acao, p_entidade, p_resumo, p_justificativa, p_antes, p_depois);
end $$;

-- auditoria é append-only
create or replace function public.block_change() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'Registro imutável (%).', tg_table_name; end $$;
drop trigger if exists trg_audit_immutable on public.audit_events;
create trigger trg_audit_immutable before update or delete on public.audit_events for each row execute function public.block_change();

-- ---------------------------------------------------------------------
-- REGRAS DE NEGÓCIO
-- ---------------------------------------------------------------------
-- Probabilidade padrão por etapa do funil
create or replace function public.opp_defaults() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.etapa is distinct from old.etapa then
    new.probabilidade := case new.etapa when 'lead' then 10 when 'qualificacao' then 20 when 'diagnostico_inicial' then 35
      when 'proposta' then 50 when 'negociacao' then 70 when 'ganho' then 100 else 0 end;
  end if;
  return new;
end $$;
drop trigger if exists trg_opp_defaults on public.opportunities;
create trigger trg_opp_defaults before insert or update on public.opportunities for each row execute function public.opp_defaults();

-- R-C1: projeto só sai de Planejamento com contrato assinado
create or replace function public.check_project_phase() returns trigger language plpgsql set search_path = public as $$
begin
  if new.fase <> 'planejamento' and (tg_op = 'INSERT' or new.fase is distinct from old.fase) then
    if new.contract_id is null or not exists (select 1 from public.contracts c where c.id = new.contract_id and c.status = 'assinado') then
      raise exception 'R-C1: o projeto só sai de Planejamento com contrato assinado.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_project_phase on public.projects;
create trigger trg_project_phase before insert or update on public.projects for each row execute function public.check_project_phase();

-- Horas apontadas somam ao contrato (R-C4 é alertado na view de alertas)
create or replace function public.sum_contract_hours() returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := coalesce(new.contract_id, (select contract_id from public.projects where id = new.project_id));
  if cid is not null then
    update public.contracts set horas_consumidas = coalesce((select sum(te.horas) from public.time_entries te left join public.projects p on p.id = te.project_id where coalesce(te.contract_id, p.contract_id) = cid), 0) where id = cid;
  end if;
  return new;
end $$;
drop trigger if exists trg_hours on public.time_entries;
create trigger trg_hours after insert or update on public.time_entries for each row execute function public.sum_contract_hours();

-- RN-10 / R-C5: campanha ativa e ciclo iniciado exigem contrato vigente; campanha usa versão publicada
create or replace function public.check_campaign() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'ativa' and (tg_op = 'INSERT' or old.status is distinct from 'ativa') then
    if not public.contrato_vigente(new.client_id) then raise exception 'RN-10: cliente sem contrato vigente — ativação bloqueada.'; end if;
    if not exists (select 1 from public.instrument_versions v where v.instrument_id = new.instrument_id and v.versao = new.versao) then
      raise exception 'A campanha precisa de uma versão publicada do instrumento.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_campaign on public.campaigns;
create trigger trg_campaign before insert or update on public.campaigns for each row execute function public.check_campaign();

create or replace function public.check_cycle() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'em_andamento' and (tg_op = 'INSERT' or old.status is distinct from 'em_andamento') and not public.contrato_vigente(new.client_id) then
    raise exception 'RN-10: cliente sem contrato vigente — ciclo bloqueado.';
  end if;
  return new;
end $$;
drop trigger if exists trg_cycle on public.cycles;
create trigger trg_cycle before insert or update on public.cycles for each row execute function public.check_cycle();

-- RN-02: colaborador inativo não entra em novos ciclos
create or replace function public.check_participant() returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from public.employees e where e.id = new.employee_id and e.ativo) then
    raise exception 'RN-02: colaborador inativo não pode entrar em novos ciclos.';
  end if;
  return new;
end $$;
drop trigger if exists trg_participant on public.cycle_participants;
create trigger trg_participant before insert on public.cycle_participants for each row execute function public.check_participant();

-- RN-09: instrumento publicado/arquivado é imutável (perguntas, seções e regras)
create or replace function public.check_instrument_draft() returns trigger language plpgsql set search_path = public as $$
declare iid uuid; st public.instrumento_status;
begin
  iid := coalesce(new.instrument_id, old.instrument_id);
  select status into st from public.instruments where id = iid;
  if st is distinct from 'rascunho' then
    raise exception 'RN-09: versão publicada é imutável — derive uma nova versão para editar.';
  end if;
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['instrument_sections','questions','rules'] loop
    execute format('drop trigger if exists trg_draft_only on public.%I; create trigger trg_draft_only before insert or update or delete on public.%I for each row execute function public.check_instrument_draft();', t, t);
  end loop;
end $$;

-- snapshots de versão nunca mudam (só o status pode ir para arquivado)
create or replace function public.protect_version() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then raise exception 'Versões publicadas não podem ser excluídas.'; end if;
  if new.snapshot is distinct from old.snapshot or new.hash_sha256 is distinct from old.hash_sha256 or new.versao is distinct from old.versao then
    raise exception 'Snapshot de versão publicada é imutável.';
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_version on public.instrument_versions;
create trigger trg_protect_version before update or delete on public.instrument_versions for each row execute function public.protect_version();

-- Planos: histórico de status, progresso 100 ao concluir
create or replace function public.plan_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'concluido' then new.progresso := 100; end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.action_history (tenant_id, plan_id, de_status, para_status, progresso) values (new.tenant_id, new.id, old.status, new.status, new.progresso);
  end if;
  return new;
end $$;
drop trigger if exists trg_plan_history on public.action_plans;
create trigger trg_plan_history before update on public.action_plans for each row execute function public.plan_history();

-- RN-13: anonimização do titular preservando agregados
create or replace function public.anonymize_employee(p_employee uuid, p_justificativa text) returns void
language plpgsql security invoker set search_path = public as $$
declare e public.employees;
begin
  if not public.has_cap('acessos') then raise exception 'Sem permissão para anonimizar.'; end if;
  select * into e from public.employees where id = p_employee;
  update public.employees set nome = 'Titular anonimizado ' || left(id::text, 6), email = null, cpf_enc = null, ativo = false, anonimizado = true where id = p_employee;
  update public.consents set titular = 'Titular anonimizado ' || left(p_employee::text, 6) where titular = e.nome and tenant_id = e.tenant_id;
  update public.responses set employee_id = null where employee_id = p_employee;
  perform public.log_event('Anonimizou titular (RN-13)', 'employees', left(p_employee::text, 8), p_justificativa);
end $$;

-- CPF criptografado (chave guardada no Vault / configuração do projeto)
create or replace function public.set_employee_cpf(p_employee uuid, p_cpf text) returns void
language plpgsql security invoker set search_path = public, extensions as $$
begin
  update public.employees set cpf_enc = pgp_sym_encrypt(p_cpf, coalesce(current_setting('app.cpf_key', true), 'troque-esta-chave')) where id = p_employee;
end $$;

-- ---------------------------------------------------------------------
-- ESTÚDIO: snapshot, validação e publicação de instrumentos
-- ---------------------------------------------------------------------
create or replace function public.instrument_snapshot(p_instrument uuid) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'nome', i.nome, 'metodologia', i.metodologia, 'anonimo', i.anonimo,
    'secoes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'dimensao', s.dimensao, 'peso', s.peso,
        'perguntas', coalesce((select jsonb_agg(to_jsonb(q) - 'tenant_id' - 'instrument_id' order by q.ordem) from public.questions q where q.section_id = s.id), '[]'::jsonb)) order by s.ordem)
      from public.instrument_sections s where s.instrument_id = i.id), '[]'::jsonb),
    'regras', coalesce((select jsonb_agg(to_jsonb(r) - 'tenant_id' - 'instrument_id' order by r.ordem) from public.rules r where r.instrument_id = i.id), '[]'::jsonb))
  from public.instruments i where i.id = p_instrument
$$;

create or replace function public.validate_instrument(p_instrument uuid) returns table (nivel text, mensagem text)
language sql stable security invoker set search_path = public as $$
  select 'erro', 'Instrumento sem perguntas' where not exists (select 1 from public.questions where instrument_id = p_instrument)
  union all
  select 'erro', 'Pergunta sem opções: ' || left(q.enunciado, 60) from public.questions q
    where q.instrument_id = p_instrument and q.tipo in ('unica','multipla','ordenacao','combinar','palavras') and jsonb_array_length(coalesce(q.opcoes,'[]'::jsonb)) = 0
  union all
  select 'erro', 'Regra ' || r.ordem || ': origem inexistente' from public.rules r where r.instrument_id = p_instrument and r.origem_question_id is null
  union all
  select 'erro', 'Regra ' || r.ordem || ': ação ausente' from public.rules r where r.instrument_id = p_instrument and r.acao is null
  union all
  select 'erro', 'Regra ' || r.ordem || ': destino incompatível' from public.rules r where r.instrument_id = p_instrument and
    ((r.acao in ('mostrar','ocultar') and r.alvo_question_id is null) or (r.acao = 'ir' and r.alvo_section_id is null))
  union all
  select 'erro', 'Teste falhando: ' || t.nome from public.rule_tests t where t.instrument_id = p_instrument and t.ultimo_resultado in ('falhou','regra_inexistente')
$$;

create or replace function public.publish_instrument(p_instrument uuid, p_nota text default null) returns public.instrument_versions
language plpgsql security invoker set search_path = public, extensions as $$
declare i public.instruments; snap jsonb; v public.instrument_versions; nm text;
begin
  if not public.has_cap('publicar') then raise exception 'Seu perfil não pode publicar versões.'; end if;
  select * into i from public.instruments where id = p_instrument for update;
  if i.status <> 'rascunho' then raise exception 'Somente rascunhos podem ser publicados.'; end if;
  if exists (select 1 from public.validate_instrument(p_instrument) where nivel = 'erro') then
    raise exception 'Publicação bloqueada: %', (select string_agg(mensagem, '; ') from public.validate_instrument(p_instrument) where nivel = 'erro');
  end if;
  snap := public.instrument_snapshot(p_instrument);
  select nome into nm from public.profiles where id = auth.uid();
  update public.instrument_versions set status = 'arquivado' where instrument_id = p_instrument and status = 'publicado';
  insert into public.instrument_versions (tenant_id, instrument_id, versao, status, snapshot, hash_sha256, nota, autor_nome)
    values (i.tenant_id, i.id, i.versao, 'publicado', snap, encode(digest(snap::text || i.versao, 'sha256'), 'hex'), coalesce(p_nota, i.nota_rascunho), nm)
    returning * into v;
  update public.instruments set status = 'publicado', nota_rascunho = null where id = p_instrument;
  return v;
end $$;

create or replace function public.derive_instrument(p_instrument uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare nv int;
begin
  if not public.has_cap('editar') then raise exception 'Seu perfil não pode editar instrumentos.'; end if;
  select greatest(i.versao, coalesce(max(v.versao),0)) + 1 into nv from public.instruments i left join public.instrument_versions v on v.instrument_id = i.id where i.id = p_instrument group by i.versao;
  update public.instruments set versao = nv, status = 'rascunho' where id = p_instrument;
  return nv;
end $$;

-- restaura uma versão antiga como novo rascunho (recria seções, perguntas e regras)
create or replace function public.restore_instrument_version(p_instrument uuid, p_versao int) returns int
language plpgsql security invoker set search_path = public as $$
declare snap jsonb; s jsonb; q jsonb; r jsonb; t uuid; sid uuid; nv int; so int := 0; qo int; qmap jsonb := '{}'; smap jsonb := '{}'; nid uuid;
begin
  if not public.has_cap('editar') then raise exception 'Seu perfil não pode editar instrumentos.'; end if;
  select snapshot, tenant_id into snap, t from public.instrument_versions where instrument_id = p_instrument and versao = p_versao;
  if snap is null then raise exception 'Versão não encontrada.'; end if;
  nv := public.derive_instrument(p_instrument);
  delete from public.rules where instrument_id = p_instrument;
  delete from public.instrument_sections where instrument_id = p_instrument;
  for s in select * from jsonb_array_elements(snap->'secoes') loop
    insert into public.instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao, peso) values (t, p_instrument, so, s->>'nome', s->>'dimensao', coalesce((s->>'peso')::numeric,1)) returning id into sid;
    smap := smap || jsonb_build_object(s->>'id', sid); so := so + 1; qo := 0;
    for q in select * from jsonb_array_elements(s->'perguntas') loop
      insert into public.questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes, fatores, escala_min, escala_max, rotulo_min, rotulo_max, obrigatoria, permite_na, item_reverso, servico_recomendado)
      values (t, p_instrument, sid, qo, q->>'enunciado', (q->>'tipo')::public.pergunta_tipo, coalesce(q->'opcoes','[]'::jsonb), q->'fatores', (q->>'escala_min')::int, (q->>'escala_max')::int, q->>'rotulo_min', q->>'rotulo_max',
              coalesce((q->>'obrigatoria')::boolean,true), coalesce((q->>'permite_na')::boolean,false), coalesce((q->>'item_reverso')::boolean,false), (q->>'servico_recomendado')::uuid)
      returning id into nid;
      qmap := qmap || jsonb_build_object(q->>'id', nid); qo := qo + 1;
    end loop;
  end loop;
  for r in select * from jsonb_array_elements(snap->'regras') loop
    insert into public.rules (tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao, alvo_question_id, alvo_section_id, pontos, terminal)
    values (t, p_instrument, coalesce((r->>'ordem')::int,0), (qmap->>(r->>'origem_question_id'))::uuid, (r->>'operador')::public.regra_op, r->>'valor', (r->>'acao')::public.regra_acao,
            (qmap->>(r->>'alvo_question_id'))::uuid, (smap->>(r->>'alvo_section_id'))::uuid, coalesce((r->>'pontos')::numeric,1), coalesce((r->>'terminal')::boolean,false));
  end loop;
  update public.instruments set nota_rascunho = 'Restaurada a partir da v' || p_versao where id = p_instrument;
  return nv;
end $$;

-- avaliação de condição (mesma semântica do motor do front-end) e execução da suíte
create or replace function public.eval_condition(p_op public.regra_op, p_valor text, p_entrada jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare txt text;
begin
  if p_op = 'vazio' then return p_entrada is null or p_entrada = 'null'::jsonb or p_entrada = '""'::jsonb or p_entrada = '[]'::jsonb; end if;
  if p_entrada is null or p_entrada = 'null'::jsonb or p_entrada = '""'::jsonb then return false; end if;
  if jsonb_typeof(p_entrada) = 'array' then
    if p_op in ('eq','contem') then return p_entrada ? p_valor; end if;
    if p_op = 'ne' then return not (p_entrada ? p_valor); end if;
    return false;
  end if;
  txt := p_entrada #>> '{}';
  return case p_op
    when 'eq' then txt = p_valor
    when 'ne' then txt <> p_valor
    when 'contem' then position(lower(p_valor) in lower(txt)) > 0
    when 'le' then (txt ~ '^-?[0-9]+(\.[0-9]+)?$' and p_valor ~ '^-?[0-9]+(\.[0-9]+)?$' and txt::numeric <= p_valor::numeric)
    when 'ge' then (txt ~ '^-?[0-9]+(\.[0-9]+)?$' and p_valor ~ '^-?[0-9]+(\.[0-9]+)?$' and txt::numeric >= p_valor::numeric)
    else false end;
end $$;

create or replace function public.run_rule_tests(p_instrument uuid) returns table (aprovados int, falhas int, cobertura numeric)
language plpgsql security invoker set search_path = public as $$
begin
  update public.rule_tests t set executado_em = now(), ultimo_resultado =
    case when r.id is null then 'regra_inexistente'
         when public.eval_condition(r.operador, r.valor, case when t.entrada like '%;%' then to_jsonb(string_to_array(t.entrada, ';')) else to_jsonb(t.entrada) end) = t.esperado then 'passou'
         else 'falhou' end
  from public.rule_tests t2 left join public.rules r on r.id = t2.rule_id
  where t.id = t2.id and t.instrument_id = p_instrument;
  perform public.log_event('Executou suíte de testes', 'rule_tests', p_instrument::text);
  return query select
    count(*) filter (where ultimo_resultado = 'passou')::int,
    count(*) filter (where ultimo_resultado <> 'passou')::int,
    coalesce(round(100.0 * (select count(distinct rule_id) from public.rule_tests where instrument_id = p_instrument and rule_id is not null) / nullif((select count(*) from public.rules where instrument_id = p_instrument),0), 1), 100)
  from public.rule_tests where instrument_id = p_instrument;
end $$;

-- ---------------------------------------------------------------------
-- RESPONDENTE (acesso público por token, sem login)
-- ---------------------------------------------------------------------
create or replace function public.public_campaign(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.campaigns; snap jsonb; pol public.politicas; inv public.campaign_invites;
begin
  select * into inv from public.campaign_invites where token = p_token;
  if inv.id is not null then select * into c from public.campaigns where id = inv.campaign_id;
  else select * into c from public.campaigns where public_slug = p_token and acesso in ('link_publico','qr_quiosque'); end if;
  if c.id is null then raise exception 'Pesquisa não encontrada.'; end if;
  if c.status <> 'ativa' then return jsonb_build_object('status', c.status, 'nome', c.nome); end if;
  if inv.respondido then return jsonb_build_object('status', 'respondida', 'nome', c.nome); end if;
  select snapshot into snap from public.instrument_versions where instrument_id = c.instrument_id and versao = c.versao;
  select * into pol from public.politicas where tenant_id = c.tenant_id;
  return jsonb_build_object('status', c.status, 'nome', c.nome, 'prazo', c.prazo, 'k', c.k_anonimato, 'termo', pol.termo_versao,
    'finalidade', pol.finalidade, 'retencao_meses', pol.retencao_meses, 'instrumento', snap,
    'rascunho', (select jsonb_build_object('respostas', respostas, 'consentimento', consentimento) from public.response_drafts where token = p_token));
end $$;

create or replace function public.save_draft(p_token text, p_respostas jsonb, p_consentimento boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c public.campaigns;
begin
  select cp.* into c from public.campaigns cp left join public.campaign_invites i on i.campaign_id = cp.id and i.token = p_token
   where (i.token = p_token or cp.public_slug = p_token) and cp.status = 'ativa' limit 1;
  if c.id is null then raise exception 'Pesquisa indisponível.'; end if;
  insert into public.response_drafts (token, tenant_id, campaign_id, respostas, consentimento, updated_at) values (p_token, c.tenant_id, c.id, p_respostas, p_consentimento, now())
  on conflict (token) do update set respostas = excluded.respostas, consentimento = excluded.consentimento, updated_at = now();
end $$;

create or replace function public.submit_response(p_token text, p_respostas jsonb, p_unidade text default null, p_dispositivo text default null) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare c public.campaigns; inv public.campaign_invites; i public.instruments; pol public.politicas; rid uuid; tk text;
begin
  select * into inv from public.campaign_invites where token = p_token;
  if inv.id is not null then select * into c from public.campaigns where id = inv.campaign_id;
  else select * into c from public.campaigns where public_slug = p_token and acesso in ('link_publico','qr_quiosque'); end if;
  if c.id is null or c.status <> 'ativa' then raise exception 'Pesquisa indisponível.'; end if;
  if inv.respondido then raise exception 'Este convite já foi respondido.'; end if;
  select * into i from public.instruments where id = c.instrument_id;
  select * into pol from public.politicas where tenant_id = c.tenant_id;
  tk := coalesce(inv.token, encode(extensions.gen_random_bytes(12), 'hex'));   -- link público: token novo por resposta
  insert into public.responses (tenant_id, campaign_id, versao, token_hash, employee_id, unidade, respostas, consentimento_versao)
    values (c.tenant_id, c.id, c.versao, encode(digest(tk, 'sha256'), 'hex'), case when i.anonimo then null else inv.employee_id end, p_unidade, p_respostas, pol.termo_versao)
    returning id into rid;
  if inv.id is not null then update public.campaign_invites set respondido = true where id = inv.id; end if;
  delete from public.response_drafts where token = p_token;
  insert into public.consents (tenant_id, client_id, titular, finalidade, termo_versao, dispositivo)
    values (c.tenant_id, c.client_id, case when i.anonimo then 'Respondente anônimo' else coalesce((select nome from public.employees where id = inv.employee_id), 'Respondente') end, c.nome, pol.termo_versao, p_dispositivo);
  return rid;
end $$;

-- ---------------------------------------------------------------------
-- RESULTADOS COM K-ANONIMATO NO SERVIDOR (RN-04 / CA-16)
-- ---------------------------------------------------------------------
create or replace function public.score_answer(p_tipo text, p_valor jsonb, p_reverso boolean, p_min int, p_max int) returns numeric
language plpgsql immutable set search_path = public as $$
declare v text := p_valor #>> '{}'; s numeric;
begin
  if v is null or v = '' or v = 'N/A' then return null; end if;
  s := case p_tipo
    when 'escala5' then case when v ~ '^[0-9.]+$' then v::numeric end
    when 'escala10' then case when v ~ '^[0-9.]+$' then 1 + (v::numeric - 1) * 4 / 9 end
    when 'nps' then case when v ~ '^[0-9.]+$' then 1 + v::numeric * 4 / 10 end
    when 'escala' then case when v ~ '^[0-9.]+$' then 1 + (v::numeric - coalesce(p_min,1)) * 4 / greatest(coalesce(p_max,5) - coalesce(p_min,1), 1) end
    when 'snp' then case v when 'Sim' then 5 when 'Parcial' then 3 when 'Não' then 1 end
    when 'snp_inv' then case v when 'Sim' then 1 when 'Parcial' then 3 when 'Não' then 5 end
    when 'simnao' then case v when 'Sim' then 5 when 'Não' then 1 end
    else null end;
  if s is null then return null; end if;
  return case when p_reverso then 6 - s else s end;
end $$;

create or replace function public.campaign_results(p_campaign uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.campaigns; snap jsonb; k int; res jsonb;
begin
  select * into c from public.campaigns where id = p_campaign;
  if c.id is null or c.tenant_id <> public.current_tenant() or not public.client_ok(c.client_id) then raise exception 'Sem acesso a esta campanha.'; end if;
  select snapshot into snap from public.instrument_versions where instrument_id = c.instrument_id and versao = c.versao;
  k := c.k_anonimato;
  with qs as (
    select q->>'id' as qid, q->>'enunciado' as enunciado, q->>'tipo' as tipo, coalesce((q->>'item_reverso')::boolean,false) as rev,
           (q->>'escala_min')::int as mn, (q->>'escala_max')::int as mx, coalesce(s->>'dimensao', s->>'nome') as dim
    from jsonb_array_elements(snap->'secoes') s, jsonb_array_elements(s->'perguntas') q
  ), sc as (
    select r.unidade, qs.dim, qs.qid, qs.enunciado, qs.tipo, public.score_answer(qs.tipo, r.respostas->qs.qid, qs.rev, qs.mn, qs.mx) as v, r.respostas->qs.qid as raw
    from public.responses r cross join qs where r.campaign_id = p_campaign and r.concluida
  ), n_un as (
    select coalesce(unidade,'Geral') as unidade, count(*) as n from public.responses where campaign_id = p_campaign and concluida group by 1
  )
  select jsonb_build_object(
    'base_valida', (select count(*) from public.responses where campaign_id = p_campaign and concluida),
    'volume', c.volume, 'k', k,
    'indice', (select round(avg((v-1)/4*100),1) from sc where v is not null and tipo <> 'nps'),
    'favorabilidade', (select round(100.0 * count(*) filter (where v >= 4) / nullif(count(*),0),1) from sc where v is not null and tipo <> 'nps'),
    'enps', (select round(100.0 * (count(*) filter (where (raw#>>'{}')::numeric >= 9) - count(*) filter (where (raw#>>'{}')::numeric <= 6)) / nullif(count(*),0),1)
             from sc where tipo = 'nps' and (raw#>>'{}') ~ '^[0-9]+$'),
    'dimensoes', (select jsonb_agg(d) from (select jsonb_build_object('dimensao', dim, 'valor', round(avg((v-1)/4*100),1), 'favorabilidade', round(100.0*count(*) filter (where v>=4)/count(*),1), 'n', count(*)) d
                  from sc where v is not null and tipo <> 'nps' group by dim) dd),
    'unidades', (select jsonb_agg(jsonb_build_object('unidade', unidade, 'n', case when n < k then null else n end, 'oculta', n < k)) from n_un),
    'mapa_calor', (select jsonb_agg(jsonb_build_object('pergunta', enunciado, 'unidade', u, 'valor', case when nu.n < k then null else val end))
                   from (select enunciado, coalesce(unidade,'Geral') u, round(avg((v-1)/4*100),1) val from sc where v is not null and tipo <> 'nps' group by enunciado, coalesce(unidade,'Geral')) x
                   join n_un nu on nu.unidade = x.u)
  ) into res;
  perform public.log_event('Visualizou resultados agregados', 'campaigns', c.nome);
  return res;
end $$;

-- ---------------------------------------------------------------------
-- CONFORMIDADE: views e processamento de notificações
-- ---------------------------------------------------------------------
create or replace view public.v_controls with (security_invoker = true) as
  select c.*, (c.validade - current_date) as dias_para_vencer,
         case when c.status = 'pendente' or c.validade < current_date then 'pendente'::public.controle_status else c.status end as status_efetivo,
         (select count(*) from public.control_evidences e where e.control_id = c.id) as n_evidencias
  from public.controls c;

create or replace view public.v_prontidao with (security_invoker = true) as
  select tenant_id,
         round(100.0 * avg(case status_efetivo when 'conforme' then 1 when 'atencao' then 0.5 else 0 end), 1) as prontidao,
         count(*) filter (where status_efetivo = 'conforme') as conformes,
         count(*) filter (where status_efetivo = 'atencao') as em_atencao,
         count(*) filter (where status_efetivo = 'pendente') as pendentes
  from public.v_controls where ativo group by tenant_id;

create or replace view public.v_action_plans with (security_invoker = true) as
  select p.*, (p.status <> 'concluido' and p.prazo < current_date) as atrasado, (current_date - p.prazo) as dias_relativos from public.action_plans p;

create or replace view public.v_contract_alerts with (security_invoker = true) as
  select c.id, c.tenant_id, c.client_id, c.numero, c.fim, (c.fim - current_date) as dias,
         case when c.fim < current_date then 'vencido' when c.fim - current_date <= 30 then '30' when c.fim - current_date <= 60 then '60' when c.fim - current_date <= 90 then '90' end as janela,
         (c.horas_previstas > 0 and c.horas_consumidas / c.horas_previstas >= 0.8) as horas_80
  from public.contracts c where c.status = 'assinado' and (c.fim - current_date <= 90 or (c.horas_previstas > 0 and c.horas_consumidas / c.horas_previstas >= 0.8));

create or replace function public.process_notifications(p_tenant uuid default null) returns table (avisos int, escalonamentos int)
language plpgsql security definer set search_path = public as $$
declare p record; r record; n int := 0; e int := 0; rel int; dest text; rc int;
begin
  for p in select * from public.action_plans where status <> 'concluido' and (p_tenant is null or tenant_id = p_tenant) loop
    rel := current_date - p.prazo;
    for r in select * from public.notification_rules where tenant_id = p.tenant_id and ativo and prazo_relativo = rel loop
      dest := case r.destinatario when 'responsavel' then p.responsavel when 'admin' then 'Administrador'
                 when 'escalonamento' then coalesce(p.responsavel_escalonamento,'Administrador') else p.responsavel || ' + ' || coalesce(p.responsavel_escalonamento,'Administrador') end;
      insert into public.notifications (tenant_id, plan_id, rule_id, tipo, canal, destinatario, mensagem)
        values (p.tenant_id, p.id, r.id, 'prazo', r.canal, dest,
                p.titulo || ': ' || case when rel < 0 then 'vence em ' || (-rel) || ' dia(s)' when rel = 0 then 'vence hoje' else 'atrasada há ' || rel || ' dia(s)' end)
        on conflict do nothing;
      get diagnostics rc = row_count; n := n + rc;
      if rc > 0 then update public.action_plans set ultima_notificacao = current_date where id = p.id; end if;
    end loop;
    if rel > p.limite_escalonamento_dias then
      insert into public.notifications (tenant_id, plan_id, tipo, canal, destinatario, mensagem)
        values (p.tenant_id, p.id, 'escalonamento', 'escalonamento', coalesce(p.responsavel_escalonamento,'Administrador'),
                p.titulo || ': atraso de ' || rel || ' dias excede o limite de ' || p.limite_escalonamento_dias || ' — escalonado')
        on conflict do nothing;
      get diagnostics rc = row_count; e := e + rc;
    end if;
  end loop;
  -- série mensal do gráfico de evolução
  insert into public.progress_snapshots (tenant_id, mes, progresso_medio)
    select tenant_id, date_trunc('month', current_date)::date, avg(progresso) from public.action_plans where (p_tenant is null or tenant_id = p_tenant) group by tenant_id
  on conflict (tenant_id, mes) do update set progresso_medio = excluded.progresso_medio;
  return query select n, e;
end $$;

-- planos de regularização automáticos para controles vencidos
create or replace function public.create_plans_for_expired_controls() returns int
language plpgsql security invoker set search_path = public as $$
declare c record; n int := 0; t uuid := public.current_tenant();
begin
  for c in select * from public.controls where tenant_id = t and ativo and validade < current_date
           and not exists (select 1 from public.action_plans p where p.control_id = controls.id and p.status <> 'concluido') loop
    n := n + 1;
    insert into public.action_plans (tenant_id, codigo, control_id, titulo, descricao, responsavel, responsavel_escalonamento, prazo, prioridade)
      values (t, 'PA-' || to_char(now(),'YYMMDD') || '-' || n, c.id, 'Regularizar: ' || c.nome, 'Criado automaticamente para controle vencido em ' || to_char(c.validade,'DD/MM/YYYY'), coalesce(c.responsavel,'Administrador'), 'Administrador', current_date + 15, 'alta');
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
do $$
declare t text;
  -- tabelas com client_id: equipe da consultoria (escopo por cliente) + leitura do cliente onde indicado
  com_cliente text[] := array['clients','contacts','units','employees','opportunities','proposals','contracts','projects','deliverables','events',
     'campaigns','consents','diagnostic_applications','cycles','disc_results','job_roles','trainings','pdis','nr01_inventories','documents','action_plans'];
  leitura_cliente text[] := array['clients','proposals','contracts','projects','deliverables','campaigns','action_plans','pdis','trainings','documents'];
  -- tabelas só da equipe (filhas ou internas)
  so_equipe text[] := array['user_clients','services','service_steps','opportunity_interactions','proposal_items','contract_signers','contract_amendments',
     'project_tasks','project_minutes','time_entries','instruments','instrument_sections','questions','rules','rule_tests','instrument_versions','method_scenario_runs','simulations',
     'campaign_invites','cycle_participants','evaluations','calibrations','ninebox_moves','competencies','job_role_competencies','competency_assessments',
     'training_attendance','pdi_actions','one_on_ones','mentorships','nr01_risks','nr01_report_versions','controls','control_evidences','directory_people',
     'action_history','progress_snapshots','notification_rules','notifications','ai_runs'];
  col text;
begin
  foreach t in array com_cliente || so_equipe || array['tenants','profiles','permissoes','politicas','contract_installments','salaries','responses','response_drafts','audit_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists p_sel on public.%I; drop policy if exists p_ins on public.%I; drop policy if exists p_upd on public.%I; drop policy if exists p_del on public.%I;', t, t, t, t);
  end loop;

  foreach t in array com_cliente loop
    col := case when t = 'clients' then 'id' else 'client_id' end;
    execute format('create policy p_sel on public.%I for select to authenticated using (tenant_id = public.current_tenant() and public.client_ok(%I) and (public.is_staff() or %L = any(%L::text[])) %s)',
      t, col, t, leitura_cliente, case when t = 'documents' then 'and (public.is_staff() or permissao = ''compartilhado'')' else '' end);
    execute format('create policy p_ins on public.%I for insert to authenticated with check (tenant_id = public.current_tenant() and public.is_staff() and public.client_ok(%I))', t, col);
    execute format('create policy p_upd on public.%I for update to authenticated using (tenant_id = public.current_tenant() and public.client_ok(%I) and (public.is_staff() or %L in (''deliverables'',''proposals''))) with check (tenant_id = public.current_tenant())', t, col, t);
    execute format('create policy p_del on public.%I for delete to authenticated using (tenant_id = public.current_tenant() and public.is_staff() and public.client_ok(%I) and public.current_perfil() <> ''analista'')', t, col);
  end loop;

  foreach t in array so_equipe loop
    execute format('create policy p_sel on public.%I for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff())', t);
    execute format('create policy p_ins on public.%I for insert to authenticated with check (tenant_id = public.current_tenant() and public.is_staff())', t);
    execute format('create policy p_upd on public.%I for update to authenticated using (tenant_id = public.current_tenant() and public.is_staff()) with check (tenant_id = public.current_tenant())', t);
    execute format('create policy p_del on public.%I for delete to authenticated using (tenant_id = public.current_tenant() and public.is_staff() and public.current_perfil() <> ''analista'')', t);
  end loop;
end $$;

-- edição do estúdio exige a capacidade "editar"
do $$ declare t text; begin
  foreach t in array array['instruments','instrument_sections','questions','rules','rule_tests'] loop
    execute format('drop policy if exists p_ins on public.%I; drop policy if exists p_upd on public.%I; drop policy if exists p_del on public.%I;', t, t, t);
    execute format('create policy p_ins on public.%I for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap(''editar''))', t);
    execute format('create policy p_upd on public.%I for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap(''editar'')) with check (tenant_id = public.current_tenant())', t);
    execute format('create policy p_del on public.%I for delete to authenticated using (tenant_id = public.current_tenant() and public.has_cap(''editar''))', t);
  end loop;
end $$;
-- versões só entram pela função de publicação (exige "publicar")
drop policy if exists p_ins on public.instrument_versions;
create policy p_ins on public.instrument_versions for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap('publicar'));

-- planos de ação: gestor do cliente também atualiza progresso/evidência
drop policy if exists p_upd on public.action_plans;
create policy p_upd on public.action_plans for update to authenticated
  using (tenant_id = public.current_tenant() and public.client_ok(client_id) and (public.is_staff() or public.current_perfil() = 'gestor'))
  with check (tenant_id = public.current_tenant());

-- tenant, perfis, permissões e políticas
create policy p_sel on public.tenants for select to authenticated using (id = public.current_tenant());
create policy p_upd on public.tenants for update to authenticated using (id = public.current_tenant() and public.current_perfil() = 'dono');
create policy p_sel on public.profiles for select to authenticated using (tenant_id = public.current_tenant());
create policy p_upd on public.profiles for update to authenticated using (tenant_id = public.current_tenant() and (id = auth.uid() or public.has_cap('acessos')))
  with check (tenant_id = public.current_tenant() and (public.has_cap('acessos') or perfil = public.current_perfil()));
create policy p_sel on public.permissoes for select to authenticated using (tenant_id = public.current_tenant());
create policy p_upd on public.permissoes for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('acessos'));
create policy p_sel on public.politicas for select to authenticated using (tenant_id = public.current_tenant());
create policy p_upd on public.politicas for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('acessos'));

-- financeiro (parcelas e salários) exige a capacidade "financeiro"; RH Cliente vê as parcelas do próprio cliente
create policy p_sel on public.contract_installments for select to authenticated using (tenant_id = public.current_tenant() and
  ((public.is_staff() and public.has_cap('financeiro')) or (public.current_perfil() = 'rh_cliente' and public.client_ok((select client_id from public.contracts c where c.id = contract_id)))));
create policy p_ins on public.contract_installments for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap('financeiro'));
create policy p_upd on public.contract_installments for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('financeiro'));
create policy p_del on public.contract_installments for delete to authenticated using (tenant_id = public.current_tenant() and public.has_cap('financeiro'));
create policy p_sel on public.salaries for select to authenticated using (tenant_id = public.current_tenant() and public.has_cap('financeiro'));
create policy p_ins on public.salaries for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap('financeiro'));
create policy p_upd on public.salaries for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('financeiro'));

-- respostas: leitura direta só com permissão de respostas identificadas (R-P3); agregados via campaign_results()
create policy p_sel on public.responses for select to authenticated using (tenant_id = public.current_tenant() and public.has_cap('respostas_identificadas'));
-- response_drafts: sem acesso direto (apenas via funções security definer)

-- auditoria: leitura para dono/consultor; escrita só por gatilho/função
create policy p_sel on public.audit_events for select to authenticated using (tenant_id = public.current_tenant() and public.current_perfil() in ('dono','consultor'));

-- ---------------------------------------------------------------------
-- GRANTS
-- ---------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke insert, update, delete on public.audit_events from authenticated;
revoke all on public.response_drafts from authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on function public.process_notifications(uuid) from public, anon, authenticated;
revoke execute on function public.seed_tenant_defaults(uuid), public.handle_new_user(), public.audit_row() from public, anon, authenticated;
grant execute on function public.public_campaign(text), public.save_draft(text, jsonb, boolean), public.submit_response(text, jsonb, text, text) to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;

-- ---------------------------------------------------------------------
-- STORAGE: evidências e documentos (pasta = tenant_id/…)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('evidencias','evidencias', false), ('documentos','documentos', false) on conflict (id) do nothing;
drop policy if exists nx_storage_sel on storage.objects;
drop policy if exists nx_storage_ins on storage.objects;
drop policy if exists nx_storage_del on storage.objects;
create policy nx_storage_sel on storage.objects for select to authenticated using (bucket_id in ('evidencias','documentos') and (storage.foldername(name))[1] = public.current_tenant()::text);
create policy nx_storage_ins on storage.objects for insert to authenticated with check (bucket_id in ('evidencias','documentos') and (storage.foldername(name))[1] = public.current_tenant()::text and public.is_staff());
create policy nx_storage_del on storage.objects for delete to authenticated using (bucket_id in ('evidencias','documentos') and (storage.foldername(name))[1] = public.current_tenant()::text and public.current_perfil() = 'dono');

-- ---------------------------------------------------------------------
-- AGENDAMENTO (pg_cron): processa notificações todo dia às 07:00 (BRT)
-- ---------------------------------------------------------------------
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'nx_notificacoes';
  perform cron.schedule('nx_notificacoes', '0 10 * * *', 'select public.process_notifications()');
exception when others then raise notice 'pg_cron indisponível: %', sqlerrm;
end $$;
