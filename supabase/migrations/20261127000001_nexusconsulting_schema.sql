-- =====================================================================
-- NexusConsulting · Schema completo (Supabase / PostgreSQL 15+)
-- Multi-tenant (consultoria) + escopo por cliente, RBAC, RLS, auditoria
-- =====================================================================
create extension if not exists pgcrypto;


-- ---------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------
do $$ begin
  create type public.perfil as enum ('dono','consultor','analista','gestor','respondente','rh_cliente');
  create type public.client_status as enum ('ativo','prospect','inativo');
  create type public.funil_etapa as enum ('lead','qualificacao','diagnostico_inicial','proposta','negociacao','ganho','perdido');
  create type public.proposta_status as enum ('rascunho','enviada','aprovada','recusada','substituida');
  create type public.contrato_tipo as enum ('projeto','recorrente','banco_horas','success_fee');
  create type public.contrato_status as enum ('rascunho','em_assinatura','assinado','encerrado');
  create type public.parcela_status as enum ('a_vencer','pago','atrasado');
  create type public.projeto_fase as enum ('planejamento','diagnostico','execucao','entrega','encerrado');
  create type public.risco as enum ('baixo','medio','alto');
  create type public.tarefa_status as enum ('a_fazer','em_andamento','concluida');
  create type public.entregavel_status as enum ('rascunho','aguardando_aprovacao','aprovado','ajustes_solicitados');
  create type public.instrumento_status as enum ('rascunho','publicado','arquivado');
  create type public.pergunta_tipo as enum ('unica','multipla','simnao','snp','snp_inv','escala5','escala','escala10','nps','texto','data','ordenacao','combinar','palavras','consent');
  create type public.regra_op as enum ('eq','ne','le','ge','contem','vazio');
  create type public.regra_acao as enum ('mostrar','ocultar','ir','score','encerrar');
  create type public.campanha_acesso as enum ('lista','link_publico','qr_quiosque','grupo');
  create type public.campanha_status as enum ('rascunho','revisao','ativa','pausada','encerrada');
  create type public.ciclo_tipo as enum ('90','180','360','personalizada');
  create type public.ciclo_status as enum ('planejamento','em_andamento','calibragem','encerrado');
  create type public.perspectiva as enum ('auto','gestor','par','liderado');
  create type public.controle_status as enum ('conforme','atencao','pendente');
  create type public.plano_status as enum ('planejado','em_execucao','bloqueado','concluido');
  create type public.prioridade as enum ('alta','media','baixa');
  create type public.canal as enum ('app','email','whatsapp','escalonamento');
  create type public.destinatario as enum ('responsavel','admin','escalonamento','ambos');
  create type public.causa_gap as enum ('conhecimento','processo','recurso','contexto');
  create type public.acao_pdi_tipo as enum ('70','20','10');
  create type public.status_simples as enum ('a_fazer','em_andamento','concluida');
  create type public.doc_permissao as enum ('interno','compartilhado');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- UTILITÁRIOS
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------
-- TENANT, USUÁRIOS E PERMISSÕES
-- ---------------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  consultor_principal text,
  meta_trimestre numeric(14,2) default 75000,
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  email text,
  perfil public.perfil not null default 'consultor',
  todos_clientes boolean not null default true,
  mfa_exigido boolean not null default false,
  ativo boolean not null default true,
  ultimo_acesso timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_tenant_idx on public.profiles(tenant_id);

create table if not exists public.permissoes (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  perfil public.perfil not null,
  editar boolean not null default false,
  publicar boolean not null default false,
  exportar boolean not null default false,
  acessos boolean not null default false,
  financeiro boolean not null default false,
  respostas_identificadas boolean not null default false,
  liberar_resultados boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, perfil)
);

create table if not exists public.politicas (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  k_anonimato int not null default 5 check (k_anonimato >= 3),
  revisao_humana boolean not null default true,
  bloqueio_decisao_auto boolean not null default true,
  marca_dagua boolean not null default true,
  finalidade text default 'Desenvolvimento organizacional e gestão de riscos psicossociais',
  retencao_meses int not null default 24,
  termo_versao text not null default 'v2.1',
  janela_alerta_dias int not null default 30 check (janela_alerta_dias in (7,15,30,60,90)),
  mfa boolean not null default true,
  segregacao boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CLIENTES E ESTRUTURA
-- ---------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  razao_social text not null,
  nome_fantasia text not null,
  cnpj text,
  segmento text,
  porte text,
  n_colaboradores int,
  tempo_mercado text,
  cidade text, uf char(2),
  status public.client_status not null default 'prospect',
  consultor_id uuid references public.profiles(id) on delete set null,
  responsavel_legal text,
  ponto_contato text,
  whatsapp text, email text,
  regime_tributario text,
  sindicato text,
  nps numeric(4,1),
  dores text,
  observacoes text,
  tags text[] default '{}',
  cor text,
  logo_url text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clients_tenant_idx on public.clients(tenant_id);
create unique index if not exists clients_cnpj_uk on public.clients(tenant_id, cnpj) where cnpj is not null;

create table if not exists public.user_clients (
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  primary key (user_id, client_id)
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  nome text not null, cargo text, email text, whatsapp text,
  papel text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  parent_id uuid references public.units(id) on delete set null,
  nome text not null,
  gestor_id uuid,
  centro_custo text,
  headcount_previsto int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  gestor_id uuid references public.employees(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  nome text not null,
  email text,
  cpf_enc bytea,                -- CPF criptografado (pgp_sym_encrypt)
  cargo text, nivel text, job_role_id uuid,
  admissao date, vinculo text,
  lider boolean not null default false,
  ativo boolean not null default true,      -- RN-02
  anonimizado boolean not null default false, -- RN-13
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists employees_client_idx on public.employees(client_id);
alter table public.units drop constraint if exists units_gestor_fk;
alter table public.units add constraint units_gestor_fk foreign key (gestor_id) references public.employees(id) on delete set null;

-- ---------------------------------------------------------------------
-- CATÁLOGO, CRM E PROPOSTAS
-- ---------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  codigo text, nome text not null,
  categoria text,
  descricao text, publico text, objetivo text, resultado_esperado text,
  duracao text, formato text,
  modalidade_preco text check (modalidade_preco in ('projeto','hora','participante','mensalidade')),
  preco numeric(14,2) default 0,
  horas_estimadas numeric(8,1) default 0,
  custo_hora numeric(10,2) default 130,
  margem numeric(6,2) generated always as (case when preco > 0 then round(((preco - horas_estimadas*custo_hora)/preco*100)::numeric,2) else null end) stored,
  entregaveis text[] default '{}',
  premissas text, riscos text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_steps (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  ordem int not null,
  passo text not null, responsavel text, prazo_dias int,
  entrada text, saida text, evidencia_obrigatoria boolean default false
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  empresa text not null, contato text, cargo text,
  etapa public.funil_etapa not null default 'lead',
  valor numeric(14,2) default 0,
  probabilidade int default 10 check (probabilidade between 0 and 100),
  data_prevista date, origem text,
  responsavel_id uuid references public.profiles(id) on delete set null,
  dor text, servicos uuid[] default '{}', concorrente text,
  motivo_perda text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint perda_exige_motivo check (etapa <> 'perdido' or coalesce(motivo_perda,'') <> '')
);

create table if not exists public.opportunity_interactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  data date not null default current_date,
  tipo text check (tipo in ('ligacao','reuniao','email','whatsapp','follow_up')),
  texto text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  versao int not null default 1,
  anterior_id uuid references public.proposals(id) on delete set null,
  titulo text not null,
  escopo text, premissas text, prazo text, condicoes text,
  validade date,
  status public.proposta_status not null default 'rascunho',
  enviada_portal boolean default false,
  aprovada_por text, aprovada_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.proposal_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  descricao text,
  quantidade numeric(10,2) not null default 1,
  preco numeric(14,2) not null default 0
);

-- ---------------------------------------------------------------------
-- CONTRATOS E FINANCEIRO
-- ---------------------------------------------------------------------
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  proposal_id uuid references public.proposals(id) on delete set null,
  numero text not null,
  servicos uuid[] default '{}',
  tipo public.contrato_tipo not null default 'projeto',
  status public.contrato_status not null default 'rascunho',
  valor_total numeric(14,2) default 0,
  mensalidade numeric(14,2) default 0,
  inicio date, fim date,
  renovacao_automatica boolean default false,
  indice_reajuste text,
  horas_previstas numeric(8,1) default 0,
  horas_consumidas numeric(8,1) default 0,
  sla text, multa text, foro text,
  clausula_lgpd text, confidencialidade boolean default true,
  hash_sha256 text,
  assinado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, numero)
);

create table if not exists public.contract_signers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  nome text not null, email text, papel text,
  assinado_em timestamptz, ip text, hash_sha256 text
);

create table if not exists public.contract_installments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  vencimento date not null,
  valor numeric(14,2) not null,
  marco text, nota_fiscal text,
  pago_em date,
  created_at timestamptz not null default now()
);
-- status calculado automaticamente
create or replace view public.v_installments with (security_invoker = true) as
  select i.*, case when i.pago_em is not null then 'pago'::public.parcela_status
                   when i.vencimento < current_date then 'atrasado'::public.parcela_status
                   else 'a_vencer'::public.parcela_status end as status
  from public.contract_installments i;

create table if not exists public.contract_amendments (   -- R-C3
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  valor_anterior numeric(14,2), valor_novo numeric(14,2),
  fim_anterior date, fim_novo date,
  motivo text not null, aprovado_por text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PROJETOS, HORAS E AGENDA
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  contract_id uuid references public.contracts(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  nome text not null,
  responsavel_id uuid references public.profiles(id) on delete set null,
  fase public.projeto_fase not null default 'planejamento',
  risco public.risco not null default 'baixo',
  inicio date, prazo date,
  avanco int not null default 0 check (avanco between 0 and 100),
  nps numeric(4,1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  titulo text not null, responsavel text,
  vencimento date, prioridade public.prioridade default 'media',
  status public.tarefa_status not null default 'a_fazer',
  created_at timestamptz not null default now()
);

create table if not exists public.project_minutes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  tipo text, data date not null default current_date,
  duracao_h numeric(6,2), resumo text, encaminhamentos text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  nome text not null, versao int not null default 1,
  arquivo_path text,
  status public.entregavel_status not null default 'rascunho',
  comentario_cliente text,
  aprovado_por text, aprovado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null default auth.uid(),
  data date not null default current_date,
  horas numeric(6,2) not null check (horas > 0),
  faturavel boolean not null default true,
  descricao text,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  titulo text not null,
  tipo text check (tipo in ('reuniao','sessao','workshop','mentoria','comercial')),
  inicio timestamptz not null, fim timestamptz,
  local text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ESTÚDIO DE DIAGNÓSTICOS
-- ---------------------------------------------------------------------
create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  metodologia text,   -- nr01, clima, 360, 9box, disc, comp, td, branco
  tipo text,
  versao int not null default 1,       -- versão da cópia de trabalho
  status public.instrumento_status not null default 'rascunho',
  tempo_estimado text,
  anonimo boolean not null default false,
  origem_id uuid references public.instruments(id) on delete set null,
  nota_rascunho text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.instrument_sections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  ordem int not null default 0,
  nome text not null,
  dimensao text,
  peso numeric(6,2) not null default 1
);
create index if not exists sections_instr_idx on public.instrument_sections(instrument_id, ordem);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  section_id uuid not null references public.instrument_sections(id) on delete cascade,
  ordem int not null default 0,
  enunciado text not null check (length(trim(enunciado)) > 0),
  tipo public.pergunta_tipo not null default 'escala5',
  opcoes jsonb default '[]'::jsonb,
  fatores jsonb,                   -- DISC: fator de cada palavra
  escala_min int, escala_max int, rotulo_min text, rotulo_max text,
  obrigatoria boolean not null default true,
  permite_na boolean not null default false,
  item_reverso boolean not null default false,
  servico_recomendado uuid references public.services(id) on delete set null
);
create index if not exists questions_section_idx on public.questions(section_id, ordem);

create table if not exists public.rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  ordem int not null default 0,
  origem_question_id uuid references public.questions(id) on delete set null,  -- referência quebrada vira null → validador acusa
  operador public.regra_op not null default 'eq',
  valor text,
  acao public.regra_acao,
  alvo_question_id uuid references public.questions(id) on delete set null,
  alvo_section_id uuid references public.instrument_sections(id) on delete set null,
  pontos numeric(8,2) default 1,
  terminal boolean not null default false
);

create table if not exists public.rule_tests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  rule_id uuid references public.rules(id) on delete set null,     -- null = "regra inexistente"
  nome text not null,
  entrada text,
  esperado boolean not null,
  ultimo_resultado text check (ultimo_resultado in ('passou','falhou','regra_inexistente')),
  executado_em timestamptz
);

create table if not exists public.instrument_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  versao int not null,
  status public.instrumento_status not null default 'publicado',
  snapshot jsonb not null,           -- seções, perguntas e regras congeladas
  hash_sha256 text not null,
  nota text,
  autor_id uuid default auth.uid(),
  autor_nome text,
  publicado_em timestamptz not null default now(),
  unique (instrument_id, versao)
);

create table if not exists public.method_scenario_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  metodologia text not null, cenario text not null,
  esperado text not null, real text, aprovado boolean,
  executado_por uuid default auth.uid(),
  executado_em timestamptz not null default now()
);

create table if not exists public.simulations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  versao int,
  modo text check (modo in ('manual','favoravel','atencao')),
  respostas jsonb not null default '{}'::jsonb,
  trace jsonb not null default '[]'::jsonb,
  cobertura numeric(5,2), score numeric(5,2),
  encerramento text,
  salvo_como_evidencia boolean default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CAMPANHAS E RESPOSTAS
-- ---------------------------------------------------------------------
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  versao int not null,
  nome text not null,
  acesso public.campanha_acesso not null default 'lista',
  publico text,
  unidades text[] default '{}',
  volume int not null default 0,
  prazo date,
  k_anonimato int not null default 5 check (k_anonimato >= 3),
  lembretes boolean not null default true,
  status public.campanha_status not null default 'rascunho',
  public_slug text unique default encode(extensions.gen_random_bytes(9),'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(12),'hex'),
  employee_id uuid references public.employees(id) on delete set null,  -- só em instrumentos identificados
  email text,
  enviado_em timestamptz, lembrete_em timestamptz,
  respondido boolean not null default false
);

create table if not exists public.response_drafts (   -- autosave do respondente
  token text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  respostas jsonb not null default '{}'::jsonb,
  consentimento boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  versao int not null,
  token_hash text not null,              -- hash do token: sem vínculo ao nome
  employee_id uuid references public.employees(id) on delete set null, -- null em anônimos
  unidade text,
  respostas jsonb not null,
  concluida boolean not null default true,
  consentimento_versao text,
  created_at timestamptz not null default now()
);
create index if not exists responses_campaign_idx on public.responses(campaign_id);

create table if not exists public.consents (     -- RN-12
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  titular text not null,
  finalidade text, base_legal text default 'consentimento',
  termo_versao text, dispositivo text, ip text,
  created_at timestamptz not null default now()
);

create table if not exists public.diagnostic_applications (   -- diagnóstico organizacional aplicado pelo consultor
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  versao int not null,
  respostas jsonb not null,
  resultado jsonb,           -- dimensões, nível, lacunas, serviços recomendados
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PESSOAS: AVALIAÇÕES, 9 BOX, DISC, COMPETÊNCIAS, CARGOS E SALÁRIOS
-- ---------------------------------------------------------------------
create table if not exists public.cycles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  nome text not null,
  tipo public.ciclo_tipo not null default '180',
  inicio date, prazo date,
  peso_gestor numeric(5,2) default 70, peso_auto numeric(5,2) default 30,
  peso_pares numeric(5,2) default 0, peso_liderados numeric(5,2) default 0,
  min_respondentes int not null default 3,
  corte_9box_1 numeric(4,2) default 2.5, corte_9box_2 numeric(4,2) default 3.75,
  status public.ciclo_status not null default 'planejamento',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pesos_100 check (peso_gestor + peso_auto + peso_pares + peso_liderados = 100)   -- RN-03
);

create table if not exists public.cycle_participants (
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  liberado boolean not null default false,          -- RN-07
  liberado_por uuid, liberado_em timestamptz,
  potencial int check (potencial between 1 and 3),  -- 9 Box (comitê)
  potencial_evidencia text,
  primary key (cycle_id, employee_id)
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  avaliado_id uuid not null references public.employees(id) on delete cascade,
  avaliador_id uuid references public.employees(id) on delete set null,
  perspectiva public.perspectiva not null,
  notas jsonb not null default '{}'::jsonb,    -- {dimensao: 1..5 | "N/A"}
  comentarios text,
  concluida_em timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.calibrations (    -- RN-06
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  nota_original numeric(4,2) not null,
  nota_calibrada numeric(4,2) not null,
  justificativa text not null check (length(trim(justificativa)) > 0),
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.ninebox_moves (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cycle_id uuid not null references public.cycles(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  de_quadrante text, para_quadrante text not null,
  justificativa text not null check (length(trim(justificativa)) > 0),
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.disc_results (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  d int, i int, s int, c int,
  perfil text, empate boolean default false,
  origem text default 'interno',  -- interno | licenciado_importado
  created_at timestamptz not null default now()
);

create table if not exists public.competencies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  tipo text check (tipo in ('comportamental','tecnica','lideranca','resultado')),
  definicao text,
  indicadores text[] default '{}',
  niveis jsonb
);

create table if not exists public.job_roles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  nome text not null, nivel text, cbo text,
  descricao text, requisitos text,
  faixa_min numeric(12,2), faixa_med numeric(12,2), faixa_max numeric(12,2)
);
alter table public.employees drop constraint if exists employees_job_role_fk;
alter table public.employees add constraint employees_job_role_fk foreign key (job_role_id) references public.job_roles(id) on delete set null;

create table if not exists public.job_role_competencies (
  job_role_id uuid not null references public.job_roles(id) on delete cascade,
  competency_id uuid not null references public.competencies(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nivel_esperado int not null check (nivel_esperado between 1 and 5),
  critica boolean not null default false,
  primary key (job_role_id, competency_id)
);

create table if not exists public.competency_assessments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  competency_id uuid not null references public.competencies(id) on delete cascade,
  nivel int check (nivel between 1 and 5),   -- null = não observado (RN-05)
  avaliador_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.salaries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  valor numeric(12,2) not null,
  vigencia date not null default current_date
);

-- ---------------------------------------------------------------------
-- T&D, PDI, FEEDBACK E MENTORIAS
-- ---------------------------------------------------------------------
create table if not exists public.trainings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  tema text not null, data date, carga_h numeric(6,1),
  instrutor text, modalidade text, custo numeric(12,2),
  competency_id uuid references public.competencies(id) on delete set null,
  causa_gap public.causa_gap not null default 'conhecimento'
    check (causa_gap = 'conhecimento'),     -- gap não instrucional não vira curso
  obrigatorio boolean not null default false,
  validade_certificado date,
  reacao numeric(4,1), aprendizagem numeric(5,1), comportamento numeric(5,1), resultado text, roi numeric(8,2),
  created_at timestamptz not null default now()
);

create table if not exists public.training_attendance (
  training_id uuid not null references public.trainings(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  presente boolean not null default false,
  check_in timestamptz,
  primary key (training_id, employee_id)
);

create table if not exists public.pdis (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  competencia text, objetivo text not null,
  responsavel text, indicador text,
  progresso int not null default 0 check (progresso between 0 and 100),
  evidencia text,
  proxima_revisao date default (current_date + 90),
  concluido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pdi_conclusao_evidencia check (not concluido or coalesce(evidencia,'') <> '')
);

create table if not exists public.pdi_actions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  pdi_id uuid not null references public.pdis(id) on delete cascade,
  texto text not null,
  tipo public.acao_pdi_tipo not null,
  responsavel text not null,                 -- RN-11
  prazo date not null,
  status public.status_simples not null default 'a_fazer'
);

create table if not exists public.one_on_ones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  data date not null default current_date,
  humor text, topicos text, combinados text,
  created_by uuid default auth.uid()
);

create table if not exists public.mentorships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  mentor text, sessoes int default 0, horas numeric(6,1) default 0, objetivo text
);

-- ---------------------------------------------------------------------
-- NR-01 E CLIMA
-- ---------------------------------------------------------------------
create table if not exists public.nr01_inventories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  instrumento_referencia text,      -- HSE-IT, COPSOQ II…
  versao int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.nr01_risks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  inventory_id uuid not null references public.nr01_inventories(id) on delete cascade,
  grupo_exposicao text not null, dimensao text not null,
  score numeric(4,2), n int,
  nivel text check (nivel in ('baixo','moderado','alto'))
);

create table if not exists public.nr01_report_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  inventory_id uuid not null references public.nr01_inventories(id) on delete cascade,
  versao int not null, hash_sha256 text not null, conteudo jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CONFORMIDADE, PLANOS DE AÇÃO E NOTIFICAÇÕES
-- ---------------------------------------------------------------------
create table if not exists public.controls (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  codigo text not null,
  dominio text not null,
  nome text not null,
  metodologia text default 'Todas',
  responsavel text,
  validade date,
  status public.controle_status not null default 'pendente',
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, codigo)
);

create table if not exists public.control_evidences (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  control_id uuid not null references public.controls(id) on delete cascade,
  nome text not null,
  storage_path text,
  hash_sha256 text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.directory_people (     -- responsáveis e escalonamento
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null, email text, papel text
);

create table if not exists public.action_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  codigo text not null,
  control_id uuid references public.controls(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  titulo text not null, descricao text,
  responsavel text not null,
  responsavel_escalonamento text,
  limite_escalonamento_dias int not null default 3 check (limite_escalonamento_dias in (1,3,5,7,15)),
  prazo date not null,
  prioridade public.prioridade not null default 'media',
  status public.plano_status not null default 'planejado',
  progresso int not null default 0 check (progresso between 0 and 100),
  evidencia text,
  criterio_conclusao text,
  ultima_notificacao date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, codigo),
  constraint concluir_exige_evidencia check (status <> 'concluido' or coalesce(evidencia,'') <> '')   -- CA-08
);

create table if not exists public.action_history (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan_id uuid not null references public.action_plans(id) on delete cascade,
  de_status public.plano_status, para_status public.plano_status,
  progresso int, por uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.progress_snapshots (   -- série mensal do gráfico de evolução
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  mes date not null,
  progresso_medio numeric(5,2) not null,
  primary key (tenant_id, mes)
);

create table if not exists public.notification_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  prazo_relativo int not null check (prazo_relativo in (-30,-15,-7,-3,-1,0,1,3,7)),
  canal public.canal not null default 'app',
  destinatario public.destinatario not null default 'responsavel',
  ativo boolean not null default true
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan_id uuid references public.action_plans(id) on delete cascade,
  rule_id uuid references public.notification_rules(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  tipo text not null default 'prazo' check (tipo in ('prazo','escalonamento','lembrete','sistema')),
  canal public.canal not null,
  destinatario text,
  mensagem text not null,
  dia date not null default current_date,
  lida boolean not null default false,
  created_at timestamptz not null default now()
);
-- CA-09: não duplicar mesma regra/ação/dia
create unique index if not exists notifications_dedupe_uk on public.notifications(rule_id, plan_id, dia) where rule_id is not null;
create unique index if not exists notifications_esc_uk on public.notifications(plan_id, dia) where tipo = 'escalonamento';

-- ---------------------------------------------------------------------
-- DOCUMENTOS, AUDITORIA, IA
-- ---------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  nome text not null, tipo text,
  versao int not null default 1,
  permissao public.doc_permissao not null default 'interno',
  storage_path text, hash_sha256 text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  ocorrido_em timestamptz not null default now(),
  user_id uuid default auth.uid(),
  usuario text,
  perfil text,
  acao text not null,
  entidade text,
  entidade_id text,
  resumo text,
  justificativa text,
  antes jsonb,
  depois jsonb
);
create index if not exists audit_tenant_time_idx on public.audit_events(tenant_id, ocorrido_em desc);

create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  prompt_id text, contexto jsonb, resposta text,
  origem_tabela text, origem_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['tenants','profiles','clients','contacts','units','employees','services','opportunities','proposals','contracts','projects','deliverables','instruments','campaigns','cycles','pdis','controls','action_plans'] loop
    execute format('drop trigger if exists trg_touch on public.%I; create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at();', t, t);
  end loop;
end $$;
