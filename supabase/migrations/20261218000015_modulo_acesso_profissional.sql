-- =====================================================================
-- NexusConsulting · Migração 015: Módulo de Acesso do Profissional (v1.1)
-- Fonte da verdade: Modulo_Acesso_Profissional.md (v1.1)
-- Seções 4.3, 4.4, 6.1, 7, 7.1, 7.2 e 7.3
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) PERFIL / ROLE 'profissional' E CONFIGURAÇÕES DO CICLO
-- ---------------------------------------------------------------------
alter type public.perfil add value if not exists 'profissional';

alter table public.cycles
  add column if not exists dias_acesso int not null default 30
    check (dias_acesso between 1 and 90),
  add column if not exists prazo_decisao_dias int not null default 7
    check (prazo_decisao_dias between 1 and 30),
  add column if not exists liberar_resultados_completos boolean not null default true,
  add column if not exists calibrado_em timestamptz,
  add column if not exists calibrado_por uuid references auth.users(id) on delete set null;

-- Atualiza seed de permissões padrão para incluir perfil profissional (somente leitura)
create or replace function public.seed_tenant_defaults(t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.permissoes (tenant_id, perfil, editar, publicar, exportar, acessos, financeiro, respostas_identificadas, liberar_resultados) values
    (t,'dono',true,true,true,true,true,true,true),
    (t,'consultor',true,true,true,false,false,true,true),
    (t,'analista',false,false,true,false,false,false,false),
    (t,'gestor',false,false,true,false,false,false,false),
    (t,'respondente',false,false,false,false,false,false,false),
    (t,'rh_cliente',false,false,true,false,false,false,false),
    (t,'profissional',false,false,false,false,false,false,false)
  on conflict do nothing;
  insert into public.politicas (tenant_id) values (t) on conflict do nothing;
  insert into public.notification_rules (tenant_id, prazo_relativo, canal, destinatario) values
    (t,-7,'app','responsavel'),(t,-1,'email','responsavel'),(t,0,'email','ambos'),(t,3,'escalonamento','escalonamento');
end $$;

-- ---------------------------------------------------------------------
-- 2) ENUM evento_acesso (Seção 7.2)
-- ---------------------------------------------------------------------
do $$ begin
  create type public.evento_acesso as enum (
    'criado','notificado_gestor','lembrete_gestor','escalonado',
    'aprovado','rejeitado','devolvido_ao_gestor','revogacao_solicitada',
    'email_enviado','email_falhou','token_gerado','token_expirado','token_reenviado',
    'primeiro_login','login','login_bloqueado','termo_aceito',
    'visualizou_autoavaliacao','visualizou_pdi','visualizou_resultados','baixou_pdf',
    'prorrogado','revogado','expirado','expirado_sem_uso','delegacao_registrada'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 3) TABELA public.acessos_resultado (Seção 7 + Adendo v1.1)
-- ---------------------------------------------------------------------
create table if not exists public.acessos_resultado (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants(id) on delete cascade,
  cliente_id             uuid not null references public.clients(id) on delete cascade,
  ciclo_id               uuid not null references public.cycles(id) on delete cascade,
  profissional_id        uuid not null references public.employees(id) on delete cascade,
  user_id                uuid references auth.users(id) on delete set null,
  gestor_id              uuid not null references public.employees(id) on delete restrict,
  delegado_para          uuid references public.employees(id) on delete set null,
  status                 text not null default 'aguardando_gestor' check (status in (
    'aguardando_gestor','aprovado','rejeitado','liberado','ativo','expirado','expirado_sem_uso','revogado'
  )),
  aprovado_por           uuid references public.employees(id) on delete set null,
  aprovado_em            timestamptz,
  motivo_rejeicao        text,
  justificativa_rejeicao text,
  reprovacoes_count      int not null default 0 check (reprovacoes_count >= 0),
  escalonado_em          timestamptz,
  prazo_decisao          timestamptz,
  ultimo_lembrete_gestor timestamptz,
  lembretes_gestor_count int not null default 0,
  dias_acesso            int not null default 30 check (dias_acesso between 1 and 90),
  incluir_resultados     boolean not null default true,
  access_start           timestamptz,
  access_end             timestamptz,
  token_hash             text,
  token_expira_em        timestamptz,
  token_usado_em         timestamptz,
  reenvios_count         int not null default 0 check (reenvios_count >= 0),
  prorrogacoes_count     int not null default 0 check (prorrogacoes_count >= 0),
  aviso_e6_enviado_em    timestamptz,
  lembrete_e8_3d_em      timestamptz,
  lembrete_e8_24h_em     timestamptz,
  termo_aceito_em        timestamptz,
  revogacao_solicitada_em timestamptz,
  revogacao_motivo       text,
  criado_em              timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (ciclo_id, profissional_id),
  constraint chk_ar_rejeicao_valida check (
    status <> 'rejeitado' or (
      motivo_rejeicao is not null
      and char_length(trim(coalesce(justificativa_rejeicao, ''))) >= 30
    )
  ),
  constraint chk_ar_liberado_aprovado check (
    status not in ('liberado','ativo') or (
      aprovado_em is not null and aprovado_por is not null
      and access_start is not null and access_end is not null
      and access_end > access_start
    )
  )
);

create index if not exists idx_ar_user         on public.acessos_resultado (user_id);
create index if not exists idx_ar_profissional on public.acessos_resultado (profissional_id);
create index if not exists idx_ar_ciclo        on public.acessos_resultado (ciclo_id);
create index if not exists idx_ar_gestor       on public.acessos_resultado (gestor_id, status);
create index if not exists idx_ar_cliente      on public.acessos_resultado (cliente_id, status);
create index if not exists idx_ar_status_end   on public.acessos_resultado (status, access_end);
create index if not exists idx_ar_token_hash   on public.acessos_resultado (token_hash) where token_hash is not null;

drop trigger if exists trg_ar_updated_at on public.acessos_resultado;
create trigger trg_ar_updated_at
  before update on public.acessos_resultado
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4) TABELA DE RESULTADOS CONSOLIDADOS DO PROFISSIONAL (para RLS estrito)
-- ---------------------------------------------------------------------
create table if not exists public.resultados_profissional (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants(id) on delete cascade,
  cliente_id             uuid not null references public.clients(id) on delete cascade,
  ciclo_id               uuid not null references public.cycles(id) on delete cascade,
  profissional_id        uuid not null references public.employees(id) on delete cascade,
  nota_geral_calibrada   numeric(5,2),
  classificacao          text,
  radar_competencias     jsonb not null default '[]'::jsonb,
  comparativo_perspectivas jsonb not null default '[]'::jsonb, -- agrupado por perspectiva, min 3 respondentes
  forcas                 jsonb not null default '[]'::jsonb,
  prioridades            jsonb not null default '[]'::jsonb,
  pdf_storage_path       text,
  atualizado_em          timestamptz not null default now(),
  unique (ciclo_id, profissional_id)
);

create index if not exists idx_rp_prof_ciclo on public.resultados_profissional (profissional_id, ciclo_id);
create index if not exists idx_rp_cliente    on public.resultados_profissional (cliente_id);

-- ---------------------------------------------------------------------
-- 5) TABELA DE LOGS IMUTÁVEL public.acessos_resultado_log (Seção 7.2)
-- ---------------------------------------------------------------------
create table if not exists public.acessos_resultado_log (
  id              uuid primary key default gen_random_uuid(),
  acesso_id       uuid not null references public.acessos_resultado(id) on delete restrict,
  cliente_id      uuid not null references public.clients(id),
  ciclo_id        uuid not null references public.cycles(id),
  profissional_id uuid not null references public.employees(id),
  evento          public.evento_acesso not null,
  status_anterior text,
  status_novo     text,
  ator_id         uuid,
  ator_papel      text not null default 'sistema',
  motivo_codigo   text,
  justificativa   text,
  ip              inet,
  user_agent      text,
  detalhes        jsonb not null default '{}'::jsonb,
  criado_em       timestamptz not null default now(),
  constraint chk_justificativa_rejeicao check (
    evento <> 'rejeitado' or (motivo_codigo is not null and char_length(trim(coalesce(justificativa,''))) >= 30)
  )
);

create index if not exists idx_log_acesso       on public.acessos_resultado_log (acesso_id, criado_em desc);
create index if not exists idx_log_cliente      on public.acessos_resultado_log (cliente_id, criado_em desc);
create index if not exists idx_log_evento       on public.acessos_resultado_log (evento, criado_em desc);
create index if not exists idx_log_profissional on public.acessos_resultado_log (profissional_id, criado_em desc);

-- Imutabilidade: proíbe UPDATE e DELETE
create or replace function public.bloquear_alteracao_log()
returns trigger language plpgsql as $$
begin
  raise exception 'acessos_resultado_log é imutável (% não permitido)', tg_op;
end $$;

drop trigger if exists trg_log_imutavel on public.acessos_resultado_log;
create trigger trg_log_imutavel
  before update or delete on public.acessos_resultado_log
  for each row execute function public.bloquear_alteracao_log();

-- Função única de escrita no log
create or replace function public.registrar_log_acesso(
  p_acesso_id uuid,
  p_evento public.evento_acesso,
  p_status_anterior text default null,
  p_status_novo text default null,
  p_ator_papel text default 'sistema',
  p_motivo text default null,
  p_justificativa text default null,
  p_ip inet default null,
  p_user_agent text default null,
  p_detalhes jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  a record;
begin
  select cliente_id, ciclo_id, profissional_id into a
    from public.acessos_resultado where id = p_acesso_id;
  if not found then
    raise exception 'Acesso não encontrado: %', p_acesso_id;
  end if;
  insert into public.acessos_resultado_log
    (acesso_id, cliente_id, ciclo_id, profissional_id, evento, status_anterior, status_novo,
     ator_id, ator_papel, motivo_codigo, justificativa, ip, user_agent, detalhes)
  values (p_acesso_id, a.cliente_id, a.ciclo_id, a.profissional_id, p_evento, p_status_anterior,
          p_status_novo, auth.uid(), coalesce(p_ator_papel,'sistema'), p_motivo, p_justificativa,
          p_ip, p_user_agent, coalesce(p_detalhes,'{}'::jsonb))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.registrar_log_acesso(uuid, public.evento_acesso, text, text, text, text, text, inet, text, jsonb) from public, anon;

-- ---------------------------------------------------------------------
-- 6) FUNÇÕES AUXILIARES DE RLS (Seção 7.3 — Passo 1)
-- ---------------------------------------------------------------------
create or replace function public.profissional_atual()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.employees where user_id = auth.uid() and ativo = true limit 1
$$;

create or replace function public.eh_rh_ou_consultor(p_cliente uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.ativo = true
      and (
        (p.perfil in ('dono','consultor','analista') and (
          p.todos_clientes
          or exists (select 1 from public.user_clients uc where uc.user_id = p.id and uc.client_id = p_cliente)
        ) and exists (
          select 1 from public.clients c where c.id = p_cliente and c.tenant_id = p.tenant_id
        ))
        or (p.perfil = 'rh_cliente' and exists (
          select 1 from public.user_clients uc where uc.user_id = p.id and uc.client_id = p_cliente
        ))
      )
  )
$$;

-- Gestor e linha hierárquica em cascata
create or replace function public.eh_gestor_de(p_profissional uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with recursive linha as (
    select id from public.employees where gestor_id = public.profissional_atual() and ativo = true
    union
    select e.id from public.employees e join linha l on e.gestor_id = l.id where e.ativo = true
  )
  select exists (select 1 from linha where id = p_profissional)
$$;

-- Acesso válido do profissional: aprovado, liberado/ativo e dentro do período
create or replace function public.acesso_valido(p_ciclo uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.acessos_resultado a
    where a.user_id = auth.uid()
      and a.ciclo_id = p_ciclo
      and a.profissional_id = public.profissional_atual()
      and a.status in ('liberado','ativo')
      and a.aprovado_em is not null
      and a.aprovado_por is not null
      and now() between a.access_start and a.access_end
  )
$$;

-- Acesso válido em qualquer ciclo ativo do cliente (para PDI do profissional)
create or replace function public.acesso_valido_cliente(p_cliente uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.acessos_resultado a
    where a.user_id = auth.uid()
      and a.cliente_id = p_cliente
      and a.profissional_id = public.profissional_atual()
      and a.status in ('liberado','ativo')
      and a.aprovado_em is not null
      and a.aprovado_por is not null
      and now() between a.access_start and a.access_end
  )
$$;

-- ---------------------------------------------------------------------
-- 7) TRIGGER DE TRANSIÇÕES PROIBIDAS (Seção 7.3 — Passo 5)
-- ---------------------------------------------------------------------
create or replace function public.validar_transicao_acesso()
returns trigger language plpgsql as $$
begin
  if old.status = new.status then
    return new;
  end if;

  if not (
    (old.status = 'aguardando_gestor' and new.status in ('aprovado','rejeitado')) or
    (old.status = 'rejeitado'         and new.status = 'aguardando_gestor') or
    (old.status = 'aprovado'          and new.status = 'liberado') or
    (old.status = 'liberado'          and new.status in ('ativo','expirado_sem_uso','revogado')) or
    (old.status = 'ativo'             and new.status in ('expirado','revogado')) or
    (old.status = 'expirado_sem_uso'  and new.status in ('liberado','aguardando_gestor')) or
    (old.status = 'expirado'          and new.status = 'liberado' and new.prorrogacoes_count > old.prorrogacoes_count)
  ) then
    raise exception 'Transição proibida: % -> %', old.status, new.status;
  end if;

  if new.status = 'liberado' and (new.aprovado_em is null or new.aprovado_por is null) then
    raise exception 'Liberação exige aprovação do gestor registrada';
  end if;

  if new.status = 'ativo' and old.status <> 'liberado' then
    raise exception 'Ativação exige estado anterior liberado';
  end if;

  if new.status = 'rejeitado' and (new.motivo_rejeicao is null or char_length(trim(coalesce(new.justificativa_rejeicao,''))) < 30) then
    raise exception 'Reprovação exige motivo padronizado e justificativa com no mínimo 30 caracteres';
  end if;

  return new;
end $$;

drop trigger if exists trg_validar_transicao on public.acessos_resultado;
create trigger trg_validar_transicao
  before update on public.acessos_resultado
  for each row execute function public.validar_transicao_acesso();

-- ---------------------------------------------------------------------
-- 8) ATIVAR E FORÇAR RLS + POLÍTICAS (Seção 7.3 — Passos 2 e 3)
-- ---------------------------------------------------------------------
alter table public.acessos_resultado       enable row level security;
alter table public.acessos_resultado       force  row level security;
alter table public.acessos_resultado_log   enable row level security;
alter table public.acessos_resultado_log   force  row level security;
alter table public.resultados_profissional enable row level security;
alter table public.resultados_profissional force  row level security;
alter table public.evaluations             enable row level security;
alter table public.evaluations             force  row level security;
alter table public.pdis                    enable row level security;
alter table public.pdis                    force  row level security;
alter table public.pdi_actions             enable row level security;
alter table public.pdi_actions             force  row level security;

-- Log: somente leitura para RH/Consultor; ninguém escreve direto
drop policy if exists log_leitura_rh_consultor on public.acessos_resultado_log;
create policy log_leitura_rh_consultor on public.acessos_resultado_log
  for select to authenticated
  using (public.eh_rh_ou_consultor(cliente_id));

revoke insert, update, delete on public.acessos_resultado_log from anon, authenticated;

-- acessos_resultado: profissional lê somente o próprio, se liberado/ativo e dentro do período
drop policy if exists ar_profissional_select on public.acessos_resultado;
create policy ar_profissional_select on public.acessos_resultado
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and status in ('liberado','ativo')
    and aprovado_em is not null
    and aprovado_por is not null
    and now() between access_start and access_end
  );

-- gestor lê somente liderados diretos, linha hierárquica ou delegados
drop policy if exists ar_gestor_select on public.acessos_resultado;
create policy ar_gestor_select on public.acessos_resultado
  for select to authenticated
  using (
    gestor_id = public.profissional_atual()
    or delegado_para = public.profissional_atual()
    or public.eh_gestor_de(profissional_id)
  );

-- RH/Consultor gerenciam acessos do cliente (mas transições seguem validadas pelo trigger)
drop policy if exists ar_rh_all on public.acessos_resultado;
create policy ar_rh_all on public.acessos_resultado
  for all to authenticated
  using (public.eh_rh_ou_consultor(cliente_id))
  with check (public.eh_rh_ou_consultor(cliente_id));

-- resultados_profissional: profissional lê somente os próprios e só com acesso válido
drop policy if exists res_profissional on public.resultados_profissional;
create policy res_profissional on public.resultados_profissional
  for select to authenticated
  using (
    profissional_id = public.profissional_atual()
    and public.acesso_valido(ciclo_id)
  );

drop policy if exists res_rh on public.resultados_profissional;
create policy res_rh on public.resultados_profissional
  for all to authenticated
  using (public.eh_rh_ou_consultor(cliente_id))
  with check (public.eh_rh_ou_consultor(cliente_id));

drop policy if exists res_gestor on public.resultados_profissional;
create policy res_gestor on public.resultados_profissional
  for select to authenticated
  using (public.eh_gestor_de(profissional_id));

-- Autoavaliação em public.evaluations: profissional lê apenas a própria autoavaliação se acesso_valido
drop policy if exists auto_profissional on public.evaluations;
create policy auto_profissional on public.evaluations
  for select to authenticated
  using (
    perspectiva = 'auto'
    and avaliado_id = public.profissional_atual()
    and public.acesso_valido(cycle_id)
  );

-- PDI: profissional lê apenas o próprio PDI e suas ações se acesso_valido_cliente
drop policy if exists pdi_profissional on public.pdis;
create policy pdi_profissional on public.pdis
  for select to authenticated
  using (
    employee_id = public.profissional_atual()
    and public.acesso_valido_cliente(client_id)
  );

drop policy if exists pdi_actions_profissional on public.pdi_actions;
create policy pdi_actions_profissional on public.pdi_actions
  for select to authenticated
  using (
    exists (
      select 1 from public.pdis p
      where p.id = pdi_id
        and p.employee_id = public.profissional_atual()
        and public.acesso_valido_cliente(p.client_id)
    )
  );

-- Storage RLS (PDFs de resultados no bucket 'resultados'): caminho <cliente_id>/<ciclo_id>/<profissional_id>/...
do $$ begin
  execute $p$
    drop policy if exists storage_resultados_profissional on storage.objects;
    create policy storage_resultados_profissional on storage.objects
      for select to authenticated
      using (
        bucket_id = 'resultados'
        and (
          public.eh_rh_ou_consultor((storage.foldername(name))[1]::uuid)
          or (
            (storage.foldername(name))[3]::uuid = public.profissional_atual()
            and public.acesso_valido((storage.foldername(name))[2]::uuid)
          )
        )
      );
  $p$;
exception when others then
  -- Em ambientes locais sem permissão em storage.objects, prossegue sem falhar a migração
  null;
end $$;

-- ---------------------------------------------------------------------
-- 9) FUNÇÃO decidir_acesso (Seção 7.3 — Passo 4 + Regras 4.3)
-- ---------------------------------------------------------------------
create or replace function public.decidir_acesso(
  p_acesso uuid,
  p_decisao text,
  p_motivo text default null,
  p_justificativa text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a public.acessos_resultado%rowtype;
  v_ator uuid;
  v_rodada int;
  v_escalado boolean := false;
  v_motivos text[] := array[
    'conversa_feedback',
    'inconsistencia_dados',
    'calibragem_pendente',
    'afastamento_transicao',
    'situacao_sensivel',
    'outro'
  ];
begin
  select * into a from public.acessos_resultado where id = p_acesso for update;
  if not found then
    raise exception 'Registro de acesso não encontrado';
  end if;

  if a.status <> 'aguardando_gestor' then
    raise exception 'Status inválido para decisão: %', a.status;
  end if;

  v_ator := public.profissional_atual();
  if v_ator is null or not (
    a.gestor_id = v_ator
    or a.delegado_para = v_ator
    or public.eh_gestor_de(a.profissional_id)
  ) then
    raise exception 'Apenas o gestor da linha hierárquica (ou delegado registrado) pode decidir';
  end if;

  if a.prazo_decisao is not null and now() > a.prazo_decisao then
    raise exception 'Prazo de decisão encerrado. Contate o RH para reabrir o prazo.';
  end if;

  if p_decisao = 'aprovar' then
    update public.acessos_resultado
       set status = 'aprovado',
           aprovado_por = v_ator,
           aprovado_em = now(),
           motivo_rejeicao = null,
           justificativa_rejeicao = null
     where id = p_acesso;

    perform public.registrar_log_acesso(
      p_acesso, 'aprovado', 'aguardando_gestor', 'aprovado', 'gestor',
      null, null, null, null,
      jsonb_build_object('delegado', (a.delegado_para = v_ator and a.gestor_id <> v_ator))
    );
    return jsonb_build_object('ok', true, 'status', 'aprovado', 'acesso_id', p_acesso);

  elsif p_decisao = 'reprovar' then
    if p_motivo is null or not (p_motivo = any(v_motivos)) then
      raise exception 'Motivo padronizado obrigatório para reprovação';
    end if;
    if char_length(trim(coalesce(p_justificativa, ''))) < 30 then
      raise exception 'Motivo e justificativa (mín. 30 caracteres) são obrigatórios';
    end if;

    v_rodada := a.reprovacoes_count + 1;
    v_escalado := (v_rodada >= 3);

    update public.acessos_resultado
       set status = 'rejeitado',
           motivo_rejeicao = p_motivo,
           justificativa_rejeicao = trim(p_justificativa),
           reprovacoes_count = v_rodada,
           escalonado_em = case when v_escalado then now() else escalonado_em end
     where id = p_acesso;

    perform public.registrar_log_acesso(
      p_acesso, 'rejeitado', 'aguardando_gestor', 'rejeitado', 'gestor',
      p_motivo, trim(p_justificativa), null, null,
      jsonb_build_object('rodada', v_rodada, 'escalonado', v_escalado)
    );

    if v_escalado then
      perform public.registrar_log_acesso(
        p_acesso, 'escalonado', 'rejeitado', 'rejeitado', 'sistema',
        'limite_reprovacoes', 'Limite de 2 reprovações atingido: escalado ao superior do gestor e RH (3ª rodada)',
        null, null, jsonb_build_object('rodada', v_rodada)
      );
    end if;

    return jsonb_build_object('ok', true, 'status', 'rejeitado', 'rodada', v_rodada, 'escalonado', v_escalado);
  else
    raise exception 'Decisão inválida: %', p_decisao;
  end if;
end $$;

revoke all on function public.decidir_acesso(uuid, text, text, text) from public, anon;
grant execute on function public.decidir_acesso(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 10) DEMAIS RPCs DO FLUXO (Fechamento de Ciclo, Devolução, Prorrogação, Revogação)
-- ---------------------------------------------------------------------

-- Passo 4: Cria acessos_resultado (aguardando_gestor) para quem respondeu no ciclo calibrado
create or replace function public.abrir_acessos_ciclo_calibrado(p_ciclo uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.cycles%rowtype;
  rec record;
  v_id uuid;
  v_criados int := 0;
  v_ignorados int := 0;
begin
  select * into c from public.cycles where id = p_ciclo;
  if not found then raise exception 'Ciclo não encontrado'; end if;
  if not public.eh_rh_ou_consultor(c.client_id) then
    raise exception 'Apenas RH ou Consultor podem encerrar calibragem e abrir aprovações';
  end if;
  if c.status not in ('calibragem','encerrado') then
    raise exception 'O ciclo precisa estar encerrado/calibrado antes de abrir aprovações (status atual: %)', c.status;
  end if;

  update public.cycles
     set status = 'encerrado',
         calibrado_em = coalesce(calibrado_em, now()),
         calibrado_por = coalesce(calibrado_por, auth.uid())
   where id = p_ciclo;

  for rec in
    select distinct e.id as emp_id, e.user_id, e.gestor_id
    from public.cycle_participants cp
    join public.employees e on e.id = cp.employee_id
    where cp.cycle_id = p_ciclo
      and e.ativo = true
      and e.gestor_id is not null
      -- RN01: somente quem respondeu a avaliação entra no módulo
      and exists (
        select 1 from public.evaluations ev
        where ev.cycle_id = p_ciclo
          and ev.avaliado_id = e.id
          and ev.perspectiva = 'auto'
          and ev.concluida_em is not null
      )
  loop
    insert into public.acessos_resultado (
      tenant_id, cliente_id, ciclo_id, profissional_id, user_id, gestor_id,
      status, dias_acesso, incluir_resultados,
      prazo_decisao
    ) values (
      c.tenant_id, c.client_id, c.id, rec.emp_id, rec.user_id, rec.gestor_id,
      'aguardando_gestor', coalesce(c.dias_acesso, 30), coalesce(c.liberar_resultados_completos, true),
      now() + make_interval(days => coalesce(c.prazo_decisao_dias, 7))
    )
    on conflict (ciclo_id, profissional_id) do nothing
    returning id into v_id;

    if v_id is not null then
      v_criados := v_criados + 1;
      perform public.registrar_log_acesso(
        v_id, 'criado', null, 'aguardando_gestor', 'rh',
        null, null, null, null, jsonb_build_object('ciclo_id', c.id)
      );
    else
      v_ignorados := v_ignorados + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'criados', v_criados, 'ja_existentes', v_ignorados);
end $$;

revoke all on function public.abrir_acessos_ciclo_calibrado(uuid) from public, anon;
grant execute on function public.abrir_acessos_ciclo_calibrado(uuid) to authenticated;

-- RH devolve caso rejeitado ao gestor (rejeitado -> aguardando_gestor)
create or replace function public.devolver_acesso_ao_gestor(p_acesso uuid, p_justificativa text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.acessos_resultado%rowtype;
begin
  select * into a from public.acessos_resultado where id = p_acesso for update;
  if not found then raise exception 'Acesso não encontrado'; end if;
  if not public.eh_rh_ou_consultor(a.cliente_id) then raise exception 'Apenas RH ou Consultor podem devolver o caso'; end if;
  if a.status <> 'rejeitado' then raise exception 'Somente acessos rejeitados podem ser devolvidos'; end if;
  if char_length(trim(coalesce(p_justificativa,''))) < 10 then
    raise exception 'Informe o motivo da devolução ao gestor (mín. 10 caracteres)';
  end if;

  update public.acessos_resultado
     set status = 'aguardando_gestor',
         prazo_decisao = now() + interval '7 days'
   where id = p_acesso;

  perform public.registrar_log_acesso(
    p_acesso, 'devolvido_ao_gestor', 'rejeitado', 'aguardando_gestor', 'rh',
    'reavaliacao', trim(p_justificativa)
  );
  return jsonb_build_object('ok', true, 'status', 'aguardando_gestor');
end $$;

revoke all on function public.devolver_acesso_ao_gestor(uuid, text) from public, anon;
grant execute on function public.devolver_acesso_ao_gestor(uuid, text) to authenticated;

-- Gestor solicita revogação após liberado/ativo (Regra 8 da seção 4.3)
create or replace function public.solicitar_revogacao_acesso(p_acesso uuid, p_motivo text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.acessos_resultado%rowtype; v_ator uuid;
begin
  select * into a from public.acessos_resultado where id = p_acesso for update;
  if not found then raise exception 'Acesso não encontrado'; end if;
  v_ator := public.profissional_atual();
  if v_ator is null or not (a.gestor_id = v_ator or public.eh_gestor_de(a.profissional_id)) then
    raise exception 'Apenas o gestor da linha pode solicitar revogação';
  end if;
  if a.status not in ('liberado','ativo') then
    raise exception 'Solicitação de revogação só se aplica após liberação';
  end if;
  if char_length(trim(coalesce(p_motivo,''))) < 15 then
    raise exception 'Informe a justificativa da solicitação de revogação (mín. 15 caracteres)';
  end if;

  update public.acessos_resultado
     set revogacao_solicitada_em = now(),
         revogacao_motivo = trim(p_motivo)
   where id = p_acesso;

  perform public.registrar_log_acesso(
    p_acesso, 'revogacao_solicitada', a.status, a.status, 'gestor',
    'solicitacao_revogacao', trim(p_motivo)
  );
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.solicitar_revogacao_acesso(uuid, text) from public, anon;
grant execute on function public.solicitar_revogacao_acesso(uuid, text) to authenticated;

-- RH/Consultor prorroga acesso (máximo 1 prorrogação por ciclo, justificativa obrigatória — seção 4.4 C)
create or replace function public.prorrogar_acesso_resultado(p_acesso uuid, p_dias int, p_justificativa text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a public.acessos_resultado%rowtype;
  v_novo_fim timestamptz;
  v_novo_st text;
begin
  select * into a from public.acessos_resultado where id = p_acesso for update;
  if not found then raise exception 'Acesso não encontrado'; end if;
  if not public.eh_rh_ou_consultor(a.cliente_id) then raise exception 'Apenas RH ou Consultor podem prorrogar acesso'; end if;
  if p_dias is null or p_dias < 1 or p_dias > 90 then raise exception 'Informe entre 1 e 90 dias de prorrogação'; end if;
  if char_length(trim(coalesce(p_justificativa,''))) < 15 then
    raise exception 'Justificativa obrigatória para prorrogação (mín. 15 caracteres)';
  end if;
  if a.prorrogacoes_count >= 1 then
    raise exception 'Limite atingido: máximo de 1 prorrogação por ciclo. Para reabrir, envie para nova decisão do gestor.';
  end if;
  if a.status not in ('liberado','ativo','expirado','expirado_sem_uso') then
    raise exception 'Não é possível prorrogar acesso no status %', a.status;
  end if;

  v_novo_fim := greatest(coalesce(a.access_end, now()), now()) + make_interval(days => p_dias);
  v_novo_st := case when a.status in ('expirado','expirado_sem_uso') then 'liberado' else a.status end;

  update public.acessos_resultado
     set status = v_novo_st,
         access_end = v_novo_fim,
         prorrogacoes_count = a.prorrogacoes_count + 1
   where id = p_acesso;

  perform public.registrar_log_acesso(
    p_acesso, 'prorrogado', a.status, v_novo_st, 'rh',
    'prorrogacao', trim(p_justificativa), null, null,
    jsonb_build_object('dias', p_dias, 'access_end', v_novo_fim)
  );
  return jsonb_build_object('ok', true, 'status', v_novo_st, 'access_end', v_novo_fim);
end $$;

revoke all on function public.prorrogar_acesso_resultado(uuid, int, text) from public, anon;
grant execute on function public.prorrogar_acesso_resultado(uuid, int, text) to authenticated;

-- RH/Consultor revoga acesso imediatamente
create or replace function public.revogar_acesso_resultado(p_acesso uuid, p_motivo text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.acessos_resultado%rowtype;
begin
  select * into a from public.acessos_resultado where id = p_acesso for update;
  if not found then raise exception 'Acesso não encontrado'; end if;
  if not public.eh_rh_ou_consultor(a.cliente_id) then raise exception 'Apenas RH ou Consultor podem revogar acesso'; end if;
  if a.status not in ('liberado','ativo') then
    raise exception 'Somente acessos liberados ou ativos podem ser revogados';
  end if;
  if char_length(trim(coalesce(p_motivo,''))) < 10 then
    raise exception 'Motivo da revogação obrigatório (mín. 10 caracteres)';
  end if;

  update public.acessos_resultado
     set status = 'revogado',
         token_hash = null,
         revogacao_motivo = trim(p_motivo)
   where id = p_acesso;

  perform public.registrar_log_acesso(
    p_acesso, 'revogado', a.status, 'revogado', 'rh',
    'revogacao', trim(p_motivo)
  );
  return jsonb_build_object('ok', true, 'status', 'revogado', 'user_id', a.user_id);
end $$;

revoke all on function public.revogar_acesso_resultado(uuid, text) from public, anon;
grant execute on function public.revogar_acesso_resultado(uuid, text) to authenticated;

-- Verificação no login do profissional (bloqueio com mensagem exata se expirado/sem aprovação)
create or replace function public.verificar_meu_acesso_profissional()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil public.perfil;
  v_ativo record;
  v_ultimo record;
begin
  select perfil into v_perfil from public.profiles where id = auth.uid();
  if v_perfil is distinct from 'profissional' then
    return jsonb_build_object('perfil', coalesce(v_perfil::text,''), 'liberado', true);
  end if;

  select a.id, a.ciclo_id, a.status, a.access_start, a.access_end, a.incluir_resultados, a.termo_aceito_em
    into v_ativo
  from public.acessos_resultado a
  where a.user_id = auth.uid()
    and a.status in ('liberado','ativo')
    and a.aprovado_em is not null
    and a.aprovado_por is not null
    and now() between a.access_start and a.access_end
  order by a.access_end desc
  limit 1;

  if found then
    perform public.registrar_log_acesso(v_ativo.id, 'login', v_ativo.status, v_ativo.status, 'profissional');
    return jsonb_build_object(
      'perfil', 'profissional',
      'liberado', true,
      'acesso_id', v_ativo.id,
      'ciclo_id', v_ativo.ciclo_id,
      'status', v_ativo.status,
      'access_start', v_ativo.access_start,
      'access_end', v_ativo.access_end,
      'incluir_resultados', v_ativo.incluir_resultados,
      'termo_aceito_em', v_ativo.termo_aceito_em
    );
  end if;

  select a.id, a.status, a.access_end into v_ultimo
  from public.acessos_resultado a
  where a.user_id = auth.uid()
  order by a.criado_em desc
  limit 1;

  if found then
    perform public.registrar_log_acesso(
      v_ultimo.id, 'login_bloqueado', v_ultimo.status, v_ultimo.status, 'profissional',
      'acesso_invalido', 'Tentativa de login fora do período ou sem aprovação'
    );
    if v_ultimo.status in ('expirado','expirado_sem_uso') or (v_ultimo.access_end is not null and now() > v_ultimo.access_end) then
      return jsonb_build_object('perfil','profissional','liberado',false,'codigo','EXPIRADO','mensagem','Seu período de acesso expirou');
    elsif v_ultimo.status = 'revogado' then
      return jsonb_build_object('perfil','profissional','liberado',false,'codigo','REVOGADO','mensagem','Seu acesso foi encerrado pelo RH. Entre em contato para mais informações.');
    end if;
  end if;

  return jsonb_build_object('perfil','profissional','liberado',false,'codigo','NAO_LIBERADO','mensagem','Seus resultados ainda não foram liberados pelo seu gestor.');
end $$;

revoke all on function public.verificar_meu_acesso_profissional() from public, anon;
grant execute on function public.verificar_meu_acesso_profissional() to authenticated;

-- ---------------------------------------------------------------------
-- 11) EXPIRAÇÃO AUTOMÁTICA DIÁRIA + pg_cron (Seção 7.3 — Passo 6)
-- ---------------------------------------------------------------------
create or replace function public.expirar_acessos_diario()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  rec record;
  v_sem_uso int := 0;
  v_expirados int := 0;
begin
  for rec in
    update public.acessos_resultado
       set status = 'expirado_sem_uso',
           token_hash = null
     where status = 'liberado'
       and token_usado_em is null
       and access_end < now()
    returning id
  loop
    v_sem_uso := v_sem_uso + 1;
    perform public.registrar_log_acesso(rec.id, 'expirado_sem_uso', 'liberado', 'expirado_sem_uso', 'sistema');
  end loop;

  for rec in
    update public.acessos_resultado
       set status = 'expirado',
           token_hash = null
     where status = 'ativo'
       and access_end < now()
    returning id
  loop
    v_expirados := v_expirados + 1;
    perform public.registrar_log_acesso(rec.id, 'expirado', 'ativo', 'expirado', 'sistema');
  end loop;

  return jsonb_build_object('expirados', v_expirados, 'expirados_sem_uso', v_sem_uso);
end $$;

do $$ begin
  perform cron.schedule('expirar-acessos', '0 3 * * *', $$select public.expirar_acessos_diario();$$);
exception when undefined_table or invalid_schema_name or undefined_function then
  null;
end $$;
