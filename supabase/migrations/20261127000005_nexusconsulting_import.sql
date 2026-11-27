-- =====================================================================
-- NexusConsulting · Importação de diagnósticos, tipos, estado do app e convites
-- =====================================================================

-- Tipos de diagnóstico (cadastro usado na importação)
create table if not exists public.diagnostic_types (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  metodologia text,
  descricao text,
  escala_padrao jsonb,
  sistema boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (tenant_id, nome)
);

alter table public.instruments add column if not exists tipo_id uuid references public.diagnostic_types(id) on delete set null;
alter table public.instruments add column if not exists descricao text;
alter table public.instruments add column if not exists metadados jsonb not null default '{}'::jsonb;
alter table public.instrument_sections add column if not exists descricao text;

-- Histórico de importações
create table if not exists public.instrument_imports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  tipo_id uuid references public.diagnostic_types(id) on delete set null,
  arquivo text,
  formato text,
  n_secoes int, n_perguntas int,
  resumo jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Estado completo do app (fase de testes: espelho do workspace local)
create table if not exists public.workspace_state (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  state jsonb not null,
  versao_app text,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);

-- Convites por e-mail (associam o cadastro a uma consultoria existente)
create table if not exists public.tenant_invites (
  email text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  perfil public.perfil not null default 'consultor',
  client_ids uuid[] default '{}',
  usado_em timestamptz,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.diagnostic_types enable row level security;
alter table public.instrument_imports enable row level security;
alter table public.workspace_state enable row level security;
alter table public.tenant_invites enable row level security;
drop policy if exists p_sel on public.diagnostic_types; drop policy if exists p_ins on public.diagnostic_types; drop policy if exists p_upd on public.diagnostic_types; drop policy if exists p_del on public.diagnostic_types;
create policy p_sel on public.diagnostic_types for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());
create policy p_ins on public.diagnostic_types for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap('editar'));
create policy p_upd on public.diagnostic_types for update to authenticated using (tenant_id = public.current_tenant() and public.has_cap('editar') and not sistema);
create policy p_del on public.diagnostic_types for delete to authenticated using (tenant_id = public.current_tenant() and public.has_cap('editar') and not sistema);
drop policy if exists p_sel on public.instrument_imports;
create policy p_sel on public.instrument_imports for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());
drop policy if exists p_ins on public.instrument_imports;
create policy p_ins on public.instrument_imports for insert to authenticated with check (tenant_id = public.current_tenant() and public.has_cap('editar'));
drop policy if exists p_sel on public.workspace_state; drop policy if exists p_none on public.tenant_invites;
create policy p_sel on public.workspace_state for select to authenticated using (tenant_id = public.current_tenant() and public.is_staff());
create policy p_none on public.tenant_invites for all to authenticated using (tenant_id = public.current_tenant() and public.has_cap('acessos')) with check (tenant_id = public.current_tenant() and public.has_cap('acessos'));
grant select on public.diagnostic_types, public.instrument_imports, public.workspace_state to authenticated;
grant insert, update, delete on public.diagnostic_types, public.tenant_invites to authenticated;
grant insert on public.instrument_imports to authenticated;
grant select on public.tenant_invites to authenticated;
revoke all on public.diagnostic_types, public.instrument_imports, public.workspace_state, public.tenant_invites from anon;

drop trigger if exists trg_audit on public.diagnostic_types;
create trigger trg_audit after insert or update or delete on public.diagnostic_types for each row execute function public.audit_row();
drop trigger if exists trg_audit on public.instrument_imports;
create trigger trg_audit after insert on public.instrument_imports for each row execute function public.audit_row();

-- Tipos padrão por consultoria
create or replace function public.seed_diagnostic_types(t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.diagnostic_types (tenant_id, nome, metodologia, descricao, escala_padrao, sistema) values
    (t,'NR-01 · Riscos psicossociais','nr01','Inventário de fatores de risco psicossociais por grupo de exposição.','{"tipo":"escala5"}',true),
    (t,'Clima e eNPS','clima','Pulso de clima com favorabilidade, eNPS e temas de comentários.','{"tipo":"escala5"}',true),
    (t,'Avaliação de Desempenho 180°','180','Autoavaliação e avaliação do gestor (ex.: SINAPSE, gestor 70% e auto 30%).','{"tipo":"escala","min":1,"max":4}',true),
    (t,'Avaliação 360°','360','Avaliação multifonte: auto, gestor, pares e liderados.','{"tipo":"escala5"}',true),
    (t,'Avaliação de Competências','comp','Competências por cargo com nível esperado e "não observado".','{"tipo":"escala5"}',true),
    (t,'9 Box · Potencial','9box','Avaliação de potencial em comitê.','{"tipo":"escala5"}',true),
    (t,'DISC','disc','Escolha forçada (mais/menos) com escores D, I, S e C.','{"tipo":"palavras"}',true),
    (t,'T&D / PDI','td','Levantamento de necessidades com diagnóstico de causa.','{"tipo":"escala5"}',true),
    (t,'Diagnóstico Organizacional','org','Maturidade organizacional por dimensão (Sim/Parcial/Não).','{"tipo":"snp"}',true)
  on conflict (tenant_id, nome) do nothing;
end $$;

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
  if not exists (select 1 from public.notification_rules where tenant_id = t) then
    insert into public.notification_rules (tenant_id, prazo_relativo, canal, destinatario) values
      (t,-7,'app','responsavel'),(t,-1,'email','responsavel'),(t,0,'email','ambos'),(t,3,'escalonamento','escalonamento');
  end if;
  perform public.seed_diagnostic_types(t);
end $$;

do $$ declare t uuid; begin for t in select id from public.tenants loop perform public.seed_diagnostic_types(t); end loop; end $$;

-- Cadastro: convite por e-mail tem prioridade
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid; pf public.perfil; nm text; c uuid; inv public.tenant_invites;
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
  elsif new.raw_user_meta_data ? 'tenant_id' then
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

-- Importa um instrumento completo (rascunho) a partir do assistente do app
create or replace function public.import_instrument(p_payload jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare t uuid := public.current_tenant(); tid uuid; iid uuid; sid uuid; s jsonb; q jsonb; so int := 0; qo int; nq int := 0; ns int := 0;
begin
  if t is null then raise exception 'Faça login para importar.'; end if;
  if not public.has_cap('editar') then raise exception 'Seu perfil não pode criar diagnósticos.'; end if;
  if coalesce(trim(p_payload->>'nome'),'') = '' then raise exception 'Informe o nome do diagnóstico.'; end if;
  if jsonb_array_length(coalesce(p_payload->'secoes','[]'::jsonb)) = 0 then raise exception 'Nenhuma seção encontrada no arquivo.'; end if;

  if p_payload ? 'novo_tipo' and coalesce(p_payload->'novo_tipo'->>'nome','') <> '' then
    select id into tid from public.diagnostic_types where tenant_id = t and lower(nome) = lower(p_payload->'novo_tipo'->>'nome');
    if tid is null then
      insert into public.diagnostic_types (tenant_id, nome, metodologia, descricao, escala_padrao)
        values (t, p_payload->'novo_tipo'->>'nome', coalesce(p_payload->>'metodologia','personalizado'), p_payload->'novo_tipo'->>'descricao', p_payload->'escala')
        returning id into tid;
    end if;
  elsif coalesce(p_payload->>'tipo_id','') <> '' then
    select id into tid from public.diagnostic_types where id = (p_payload->>'tipo_id')::uuid and tenant_id = t;
  end if;

  insert into public.instruments (tenant_id, nome, metodologia, tipo, tipo_id, versao, status, tempo_estimado, anonimo, descricao, metadados)
    values (t, p_payload->>'nome', coalesce(p_payload->>'metodologia', (select metodologia from public.diagnostic_types where id = tid), 'personalizado'),
            coalesce(p_payload->>'tipo_nome', (select nome from public.diagnostic_types where id = tid)), tid, 1, 'rascunho',
            p_payload->>'tempo', coalesce((p_payload->>'anonimo')::boolean, false), p_payload->>'descricao', coalesce(p_payload->'metadados','{}'::jsonb))
    returning id into iid;

  for s in select * from jsonb_array_elements(p_payload->'secoes') loop
    insert into public.instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao, peso, descricao)
      values (t, iid, so, coalesce(nullif(s->>'nome',''),'Seção ' || (so+1)), coalesce(nullif(s->>'dimensao',''), s->>'nome'), coalesce((s->>'peso')::numeric, 1), s->>'descricao')
      returning id into sid;
    so := so + 1; ns := ns + 1; qo := 0;
    for q in select * from jsonb_array_elements(coalesce(s->'perguntas','[]'::jsonb)) loop
      insert into public.questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes, fatores, escala_min, escala_max, rotulo_min, rotulo_max, obrigatoria, permite_na, item_reverso)
        values (t, iid, sid, qo, q->>'enunciado', coalesce(nullif(q->>'tipo',''),'escala5')::public.pergunta_tipo, coalesce(q->'opcoes','[]'::jsonb), q->'fatores',
                (q->>'escala_min')::int, (q->>'escala_max')::int, q->>'rotulo_min', q->>'rotulo_max',
                coalesce((q->>'obrigatoria')::boolean, true), coalesce((q->>'permite_na')::boolean, false), coalesce((q->>'item_reverso')::boolean, false));
      qo := qo + 1; nq := nq + 1;
    end loop;
  end loop;

  insert into public.instrument_imports (tenant_id, instrument_id, tipo_id, arquivo, formato, n_secoes, n_perguntas, resumo)
    values (t, iid, tid, p_payload->>'arquivo', p_payload->>'formato', ns, nq, jsonb_build_object('escala', p_payload->'escala', 'avisos', p_payload->'avisos'));
  perform public.log_event('Importou diagnóstico', 'instruments', (p_payload->>'nome') || ' · ' || ns || ' seções · ' || nq || ' perguntas', null, null,
                           jsonb_build_object('arquivo', p_payload->>'arquivo', 'tipo', (select nome from public.diagnostic_types where id = tid)));
  return jsonb_build_object('instrument_id', iid, 'tipo_id', tid, 'secoes', ns, 'perguntas', nq);
end $$;

-- Estado completo do app
create or replace function public.get_workspace_state() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('state', state, 'updated_at', updated_at) from public.workspace_state where tenant_id = public.current_tenant()
$$;

create or replace function public.save_workspace_state(p_state jsonb, p_versao text default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); ts timestamptz := now();
begin
  if t is null or not public.is_staff() then raise exception 'Sem permissão para gravar o workspace.'; end if;
  insert into public.workspace_state (tenant_id, state, versao_app, updated_by, updated_at) values (t, p_state, p_versao, auth.uid(), ts)
  on conflict (tenant_id) do update set state = excluded.state, versao_app = excluded.versao_app, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return ts;
end $$;

-- Contexto do usuário logado (para o app)
create or replace function public.my_context() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('user_id', p.id, 'nome', p.nome, 'email', p.email, 'perfil', p.perfil, 'tenant_id', p.tenant_id, 'consultoria', t.nome,
    'permissoes', (select to_jsonb(x) - 'tenant_id' - 'updated_at' from public.permissoes x where x.tenant_id = p.tenant_id and x.perfil = p.perfil))
  from public.profiles p join public.tenants t on t.id = p.tenant_id where p.id = auth.uid()
$$;

revoke execute on function public.seed_diagnostic_types(uuid) from public, anon, authenticated;
revoke execute on function public.import_instrument(jsonb), public.get_workspace_state(), public.save_workspace_state(jsonb, text), public.my_context() from public, anon;
grant execute on function public.import_instrument(jsonb), public.get_workspace_state(), public.save_workspace_state(jsonb, text), public.my_context() to authenticated;
