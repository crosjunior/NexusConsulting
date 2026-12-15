-- NexusConsulting · 011 · Sugestões da Camila: contrato sinaliza em vez de bloquear, campanha sem cliente
-- e registro dos convites enviados por e-mail.

-- 1) Política: bloquear sem contrato vigente passa a ser opcional (padrão: só sinalizar)
alter table public.politicas add column if not exists bloquear_sem_contrato boolean not null default false;

-- 2) Campanha pode existir sem cliente (modelo anual / para todos os clientes)
alter table public.campaigns alter column client_id drop not null;

create or replace function public.check_campaign() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'ativa' and (tg_op = 'INSERT' or old.status is distinct from 'ativa') then
    if new.client_id is not null
       and coalesce((select p.bloquear_sem_contrato from public.politicas p where p.tenant_id = new.tenant_id), false)
       and not public.contrato_vigente(new.client_id) then
      raise exception 'RN-10: cliente sem contrato vigente — ativação bloqueada pela política da consultoria.';
    end if;
    if not exists (select 1 from public.instrument_versions v where v.instrument_id = new.instrument_id and v.versao = new.versao) then
      raise exception 'A campanha precisa de uma versão publicada do instrumento.';
    end if;
  end if;
  return new;
end $$;

create or replace function public.check_cycle() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'em_andamento' and (tg_op = 'INSERT' or old.status is distinct from 'em_andamento')
     and coalesce((select p.bloquear_sem_contrato from public.politicas p where p.tenant_id = new.tenant_id), false)
     and not public.contrato_vigente(new.client_id) then
    raise exception 'RN-10: cliente sem contrato vigente — ciclo bloqueado pela política da consultoria.';
  end if;
  return new;
end $$;

-- 3) Convites enviados (e-mail/WhatsApp) para acompanhamento
create table if not exists public.invite_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  canal text not null check (canal in ('email','whatsapp','copia')),
  destino text not null,
  nome text,
  setor text,
  link text not null,
  referencia text,
  status text not null default 'enviado' check (status in ('enviado','erro')),
  erro text,
  enviado_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists invite_log_tenant_idx on public.invite_log (tenant_id, created_at desc);
alter table public.invite_log enable row level security;
drop policy if exists p_sel on public.invite_log;
drop policy if exists p_ins on public.invite_log;
create policy p_sel on public.invite_log for select to authenticated using (tenant_id = (select public.current_tenant()) and (select public.is_staff()));
create policy p_ins on public.invite_log for insert to authenticated with check (tenant_id = (select public.current_tenant()) and (select public.is_staff()));
revoke all on public.invite_log from anon;
grant select, insert on public.invite_log to authenticated;

-- 4) CORREÇÃO CRÍTICA: save_workspace_state (009) gravava na coluna inexistente "app_versao".
--    Desde então nenhuma alteração chegava à nuvem. A coluna real é "versao_app".
create or replace function public.save_workspace_state(p_state jsonb, p_versao text default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t uuid := public.current_tenant(); ts timestamptz := now();
begin
  if t is null then raise exception 'Usuário sem consultoria ativa.'; end if;
  if not public.has_cap('editar') then raise exception 'Seu perfil tem acesso somente leitura e não pode alterar o workspace.'; end if;
  if octet_length(coalesce(p_state, '{}'::jsonb)::text) > 5242880 then
    raise exception 'Estado do workspace excede o limite de 5 MB.';
  end if;
  insert into public.workspace_state (tenant_id, state, versao_app, updated_by, updated_at, version)
    values (t, p_state, p_versao, auth.uid(), ts, 1)
    on conflict (tenant_id) do update
      set state = excluded.state,
          versao_app = coalesce(excluded.versao_app, workspace_state.versao_app),
          updated_by = auth.uid(),
          updated_at = ts,
          version = workspace_state.version + 1;
  return ts;
end $$;

-- 5) Respondente envia a própria autoavaliação ou a avaliação do liderado direto sem precisar de
--    permissão de edição do workspace. Valida e-mail do usuário contra o cadastro do colaborador.
create or replace function public.nx_submit_cycle_eval(p_cycle text, p_person text, p_modo text, p_notas jsonb, p_comentario text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant(); em text := lower(coalesce(auth.jwt()->>'email',''));
  st jsonb; ci int; cy jsonb; alvo jsonb; gest jsonb; av jsonb; ts timestamptz := now();
begin
  if t is null or em = '' then raise exception 'Faça login.'; end if;
  if p_modo not in ('auto','gestor') then raise exception 'Tipo de avaliação inválido.'; end if;
  if jsonb_typeof(p_notas) <> 'object'
     or exists (select 1 from jsonb_each(p_notas) e where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}')::numeric not between 1 and 5) then
    raise exception 'Notas inválidas (use 1 a 5).';
  end if;
  select state into st from public.workspace_state where tenant_id = t for update;
  if st is null then raise exception 'Workspace não encontrado.'; end if;
  select (o.ord - 1)::int, o.val into ci, cy from jsonb_array_elements(st->'ciclos') with ordinality o(val, ord) where o.val->>'id' = p_cycle;
  if cy is null then raise exception 'Ciclo não encontrado.'; end if;
  if coalesce(cy->>'status','') <> 'Em andamento' then raise exception 'Este ciclo não está aberto para respostas.'; end if;
  if not ((cy->'participantes') ? p_person) then raise exception 'Pessoa fora deste ciclo.'; end if;
  select val into alvo from jsonb_array_elements(st->'colaboradores') val where val->>'id' = p_person;
  if alvo is null then raise exception 'Colaborador não encontrado.'; end if;
  if p_modo = 'auto' then
    if lower(coalesce(alvo->>'email','')) <> em then raise exception 'Você só pode enviar a sua própria autoavaliação.'; end if;
  else
    select val into gest from jsonb_array_elements(st->'colaboradores') val where val->>'id' = alvo->>'gestor';
    if gest is null or lower(coalesce(gest->>'email','')) <> em then raise exception 'Somente o gestor direto pode enviar esta avaliação.'; end if;
  end if;
  av := coalesce(cy->'av'->p_person, '{}'::jsonb) || jsonb_build_object(p_modo, p_notas);
  if p_comentario is not null and length(trim(p_comentario)) > 0 then
    av := jsonb_set(av, '{comentarios}', coalesce(av->'comentarios','[]'::jsonb)
          || jsonb_build_array(jsonb_build_object('m', p_modo, 'txt', left(trim(p_comentario), 2000), 'data', current_date)));
  end if;
  if cy->'av' is null then st := jsonb_set(st, array['ciclos', ci::text, 'av'], '{}'::jsonb, true); end if;
  st := jsonb_set(st, array['ciclos', ci::text, 'av', p_person], av, true);
  update public.workspace_state set state = st, updated_at = ts, version = version + 1 where tenant_id = t;
  return ts;
end $$;
revoke execute on function public.nx_submit_cycle_eval(text, text, text, jsonb, text) from public, anon;
grant execute on function public.nx_submit_cycle_eval(text, text, text, jsonb, text) to authenticated;
