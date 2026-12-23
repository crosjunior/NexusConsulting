/* =====================================================================
   NEXUSCONSULTING — Camada de Banco de Dados Relacional (PostgreSQL / Supabase)
   Leitura consolidada em 1 round-trip, escrita relacional direta, cache com TTL
   e fallback gracioso caso a migração 009 ainda não tenha sido aplicada.
   ===================================================================== */
(function(){
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const isUuid = v => typeof v === "string" && UUID_RE.test(v);
  const isMissingRpc = e => !!(e && (e.code === "42883" || e.code === "PGRST202" || /function .* does not exist|Could not find the function/i.test(String(e.message || e))));
  const invMap = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
  const numOrNull = v => (v === "" || v == null || Number.isNaN(Number(v))) ? null : Number(v);
  const dateOrNull = v => (v && /^\d{4}-\d{2}-\d{2}/.test(String(v))) ? String(v).slice(0, 10) : null;

  /* ---------- mapeamento de enums UI <-> PostgreSQL ---------- */
  const CLI_ST = {Ativo:"ativo", Prospect:"prospect", Inativo:"inativo"};
  const CLI_ST_R = invMap(CLI_ST);
  const ETAPA = {Lead:"lead", "Qualificação":"qualificacao", "Diagnóstico inicial":"diagnostico_inicial", Proposta:"proposta", "Negociação":"negociacao", Ganho:"ganho", Perdido:"perdido"};
  const ETAPA_R = invMap(ETAPA);
  const CONTR_TIPO = {Projeto:"projeto", Recorrente:"recorrente", "Banco de horas":"banco_horas", "Success fee":"success_fee"};
  const CONTR_TIPO_R = invMap(CONTR_TIPO);
  const CONTR_ST = {Rascunho:"rascunho", "Em assinatura":"em_assinatura", Assinado:"assinado", Encerrado:"encerrado"};
  const CONTR_ST_R = invMap(CONTR_ST);
  const PROJ_FASE = {Planejamento:"planejamento", "Diagnóstico":"diagnostico", "Execução":"execucao", Entrega:"entrega", Encerrado:"encerrado"};
  const PROJ_FASE_R = invMap(PROJ_FASE);
  const RISCO = {Baixo:"baixo", "Médio":"medio", Alto:"alto"};
  const RISCO_R = invMap(RISCO);
  const INST_ST = {Rascunho:"rascunho", Publicado:"publicado", Arquivado:"arquivado"};
  const INST_ST_R = invMap(INST_ST);
  const CAMP_ST = {Rascunho:"rascunho", "Revisão":"revisao", Ativa:"ativa", Pausada:"pausada", Encerrada:"encerrada"};
  const CAMP_ST_R = invMap(CAMP_ST);
  const CAMP_AC = {"Lista específica":"lista", "Link público":"link_publico", "QR Code / quiosque":"qr_quiosque", Grupo:"grupo"};
  const CAMP_AC_R = invMap(CAMP_AC);
  const PLANO_ST = {Planejado:"planejado", "Em execução":"em_execucao", Bloqueado:"bloqueado", "Concluído":"concluido"};
  const PLANO_ST_R = invMap(PLANO_ST);
  const PRIOR = {Alta:"alta", "Média":"media", Baixa:"baixa"};
  const PRIOR_R = invMap(PRIOR);
  const DOC_PERM = {Interno:"interno", Compartilhado:"compartilhado"};
  const DOC_PERM_R = invMap(DOC_PERM);
  const PROP_ST = {Rascunho:"rascunho", Enviada:"enviada", Aprovada:"aprovada", Recusada:"recusada", "Substituída":"substituida"};
  const PROP_ST_R = invMap(PROP_ST);
  const SERV_MOD = {"Por projeto":"projeto", Projeto:"projeto", "Por hora":"hora", Hora:"hora", "Por participante":"participante", Participante:"participante", Mensalidade:"mensalidade"};
  const SERV_MOD_R = {projeto:"Por projeto", hora:"Por hora", participante:"Por participante", mensalidade:"Mensalidade"};
  const TAR_ST = {"A fazer":"a_fazer", "Em andamento":"em_andamento", "Concluída":"concluida", Bloqueada:"em_andamento"};
  const TAR_ST_R = {a_fazer:"A fazer", em_andamento:"Em andamento", concluida:"Concluída"};
  const DELIV_ST = {Rascunho:"rascunho", "Aguardando aprovação":"aguardando_aprovacao", Aprovado:"aprovado", "Ajustes solicitados":"ajustes_solicitados", "Ajuste solicitado":"ajustes_solicitados"};
  const DELIV_ST_R = {rascunho:"Rascunho", aguardando_aprovacao:"Aguardando aprovação", aprovado:"Aprovado", ajustes_solicitados:"Ajustes solicitados"};
  const EVT_TIPO = {"Reunião":"reuniao", "Sessão":"sessao", Workshop:"workshop", Mentoria:"mentoria", Comercial:"comercial", reuniao:"reuniao", sessao:"sessao", workshop:"workshop", mentoria:"mentoria", comercial:"comercial"};
  const EVT_TIPO_R = {reuniao:"Reunião", sessao:"Sessão", workshop:"Workshop", mentoria:"Mentoria", comercial:"Comercial"};
  const CTRL_ST = {Conforme:"conforme", "Atenção":"atencao", Pendente:"pendente"};
  const CTRL_ST_R = invMap(CTRL_ST);
  const CANAL_DB = {"No app":"app", "In-app":"app", "E-mail":"email", WhatsApp:"whatsapp", Escalonamento:"escalonamento", app:"app", email:"email", whatsapp:"whatsapp", escalonamento:"escalonamento"};
  const CANAL_R = {app:"No app", email:"E-mail", whatsapp:"WhatsApp", escalonamento:"Escalonamento"};
  const DEST_DB = {responsavel:"responsavel", "Responsável":"responsavel", admin:"admin", Administrador:"admin", escalonamento:"escalonamento", "Responsável de escalonamento":"escalonamento", ambos:"ambos"};
  const NR_NIVEL = {baixo:"baixo", Baixo:"baixo", moderado:"moderado", Moderado:"moderado", alto:"alto", Alto:"alto"};
  const NR_NIVEL_R = {baixo:"Baixo", moderado:"Moderado", alto:"Alto"};
  const CICLO_TIPO_DB = {"90°":"90", "90":"90", "180°":"180", "180":"180", "360°":"360", "360":"360", Personalizada:"personalizada", personalizada:"personalizada"};
  const CICLO_TIPO_R = {"90":"90°", "180":"180°", "360":"360°", personalizada:"Personalizada"};
  const uuidList = arr => (Array.isArray(arr) ? arr : []).map(ref => isUuid(ref) ? ref : resolveObjUuid(S.servicos, ref)).filter(isUuid);
  const PERFIL_DB = {Dono:"dono", Consultor:"consultor", Analista:"analista", Gestor:"gestor", Respondente:"respondente", "RH Cliente":"rh_cliente"};
  const PERFIL_UI = invMap(PERFIL_DB);

  /* ---------- helpers de resolução de UUID ---------- */
  const tid = () => SB.ctx && SB.ctx.tenant_id;
  const ready = () => !!(SB.ok && SB.client && tid());
  const resolveClientUuid = ref => {
    if (!ref) return null;
    if (isUuid(ref)) return ref;
    const c = (S.clientes || []).find(x => x.id === ref || x.dbId === ref);
    return c && isUuid(c.dbId || c.id) ? (c.dbId || c.id) : null;
  };
  const resolveInstUuid = ref => {
    if (!ref) return null;
    if (isUuid(ref)) return ref;
    const f = (S.formularios || []).find(x => x.id === ref || x.dbId === ref);
    return f && isUuid(f.dbId || f.id) ? (f.dbId || f.id) : null;
  };
  const resolveObjUuid = (arr, ref) => {
    if (!ref) return null;
    if (isUuid(ref)) return ref;
    const o = (arr || []).find(x => x.id === ref || x.dbId === ref);
    return o && isUuid(o.dbId || o.id) ? (o.dbId || o.id) : null;
  };
  const DEMO_ID_RE = /^(cl[1-5]|ct[1-5]|op[1-8]|pr[1-5]|p[1-5]|c[1-5])$/;
  function mergePreserve(prev, incoming, preserveIfEmpty){
    if (!prev) return incoming;
    const out = Object.assign({}, prev, incoming);
    (preserveIfEmpty || []).forEach(k => {
      const nv = incoming[k], pv = prev[k];
      if (Array.isArray(nv)){
        if (!nv.length && Array.isArray(pv) && pv.length) out[k] = pv;
      } else if (nv && typeof nv === "object"){
        if (!Object.keys(nv).length && pv && typeof pv === "object" && Object.keys(pv).length) out[k] = pv;
      } else if ((nv === "" || nv == null || nv === 0) && (pv !== "" && pv != null && pv !== 0)){
        out[k] = pv;
      }
    });
    return out;
  }
  function mergeById(existing, incoming, opts){
    opts = opts || {};
    const curTid = tid();
    const incomingList = Array.isArray(incoming) ? incoming : [];
    const incomingIds = new Set(incomingList.map(x => x && x.id).filter(Boolean));
    const strictTenant = typeof EXIGE_LOGIN !== "undefined" && EXIGE_LOGIN && ready();
    const map = new Map();
    const dropped = [];
    (existing || []).forEach(x => {
      if (!x || !x.id) return;
      if (strictTenant){
        if (DEMO_ID_RE.test(String(x.id))) return;
        if (x.tenantId && curTid && x.tenantId !== curTid) return;
        const isDbBound = !!(x.db || isUuid(x.id) || isUuid(x.dbId));
        const inIncoming = incomingIds.has(x.id) || (x.dbId && incomingIds.has(x.dbId));
        if (isDbBound && !inIncoming){ dropped.push(x); return; }
        if (opts.authoritative && DB.hasV2 && !inIncoming){
          if (!(x._pendingDb && x.tenantId === curTid)){ dropped.push(x); return; }
        }
      }
      map.set(x.id, x);
    });
    incomingList.forEach(x => {
      if (!x || !x.id) return;
      let prev = map.get(x.id) || [...map.values()].find(p => p.dbId && p.dbId === x.id);
      if (!prev && opts.matchPrev){
        prev = [...map.values(), ...dropped].find(p => opts.matchPrev(p, x));
      }
      if (prev && prev.id !== x.id) map.delete(prev.id);
      const merged = mergePreserve(prev, x, opts.preserve);
      if (curTid) merged.tenantId = curTid;
      delete merged._pendingDb;
      map.set(x.id, merged);
    });
    return [...map.values()];
  }

  const DB = {
    hasV2: false,
    checkedV2: false,
    TTL: 60000,
    _cache: new Map(),
    _instTimers: {},
    onboarding: {dismissed:false, steps:{}, milestones:{}},
    uiPrefs: {},
    publicLinks: [],
    reports: [],
    lastRelationalLoad: 0,

    cacheGet(key){
      const hit = this._cache.get(key);
      if (!hit) return null;
      if (Date.now() > hit.exp){ this._cache.delete(key); return null; }
      return hit.val;
    },
    cacheSet(key, val, ttl){
      this._cache.set(key, {val, exp: Date.now() + (ttl || this.TTL)});
      return val;
    },
    clearCache(prefix){
      if (!prefix){ this._cache.clear(); return; }
      for (const k of this._cache.keys()){ if (k.startsWith(prefix)) this._cache.delete(k); }
    },

    /* ================================================================
       1) BOOTSTRAP CONSOLIDADO (1 chamada em vez de 6–15)
       ================================================================ */
    async bootstrap(){
      if (!SB.client) return null;
      const {data, error} = await SB.client.rpc("nx_bootstrap");
      this.checkedV2 = true;
      if (error){
        if (isMissingRpc(error)){
          this.hasV2 = false;
          const fb = await SB.client.rpc("my_context");
          if (fb.error) throw fb.error;
          return fb.data;
        }
        throw error;
      }
      if (!data || !data.ctx) return null;
      this.hasV2 = true;
      const ctx = data.ctx;

      if (data.counts) SB.counts = data.counts;
      if (data.recent_imports) SB.imports = data.recent_imports;
      if (Array.isArray(data.diagnostic_types)){
        SB.tipos = data.diagnostic_types;
        S.tiposDiag = data.diagnostic_types;
      }
      if (Array.isArray(data.team)){
        S.usuarios = data.team.map(u => ({
          id: u.id, nome: u.nome, email: u.email,
          perfil: PERFIL_UI[u.perfil] || u.perfil,
          clientes: u.todos_clientes ? "Todos" : (u.convite ? "—" : "Clientes vinculados"),
          mfa: !u.convite, ultimo: u.ultimo || "", ativo: u.ativo !== false,
          convite: !!u.convite, db: true
        }));
      }
      if (ctx.politicas && typeof ctx.politicas === "object"){
        const pol = ctx.politicas;
        if (pol.k_anonimato != null) S.politicas.k = pol.k_anonimato;
        if (pol.retencao_meses != null) S.politicas.retencao = pol.retencao_meses;
        if (pol.finalidade) S.politicas.finalidade = pol.finalidade;
        if (pol.termo_versao) S.politicas.termo = pol.termo_versao;
        if (pol.mfa != null) S.politicas.mfa = pol.mfa;
        else if (pol.mfa_admin != null) S.politicas.mfa = pol.mfa_admin;
        if (pol.marca_dagua != null) S.politicas.marcaDagua = pol.marca_dagua;
        if (pol.bloquear_sem_contrato != null) S.politicas.bloqSemContrato = pol.bloquear_sem_contrato;
      }
      if (ctx.meta_trimestre != null && !Number.isNaN(Number(ctx.meta_trimestre))){
        S.tenant.metaTrimestre = Number(ctx.meta_trimestre);
      }
      if (ctx.logo_url) S.tenant.logoUrl = ctx.logo_url;
      if (data.onboarding) this.onboarding = Object.assign({dismissed:false, steps:{}, milestones:{}}, data.onboarding);
      if (data.ui_prefs){
        this.uiPrefs = data.ui_prefs;
        if (data.ui_prefs.theme === "dark" || data.ui_prefs.theme === "light"){
          S.theme = data.ui_prefs.theme;
          document.documentElement.classList.toggle("dark", S.theme === "dark");
        }
        if (data.ui_prefs.sb != null && typeof sbCollapsed !== "undefined"){ sbCollapsed = !!data.ui_prefs.sb; if (typeof applySidebar==="function") applySidebar(); }
      }
      return ctx;
    },

    /* ================================================================
       2) HIDRATAÇÃO RELACIONAL COMPLETA (1 round-trip consolidado)
       ================================================================ */
    async loadWorkspace(force){
      if (!ready()) return null;
      if (!force && Date.now() - this.lastRelationalLoad < 15000) return true;
      if (!this.hasV2){
        await this._loadFallbackPublicLinks();
        return false;
      }
      const {data, error} = await SB.client.rpc("nx_load_relational_workspace");
      if (error){
        if (isMissingRpc(error)){ this.hasV2 = false; await this._loadFallbackPublicLinks(); return false; }
        SB.erro = "Erro ao hidratar banco: " + (error.message || error);
        return false;
      }
      if (!data) return false;
      this.lastRelationalLoad = Date.now();
      this._hydrateFromRelational(data);
      this.clearCache("analytics:");
      if (typeof clearAlertasCache === "function") clearAlertasCache();
      persistLocal();
      return true;
    },

    async _loadFallbackPublicLinks(){
      if (!ready()) return;
      try {
        const {data} = await SB.client.from("public_links")
          .select("id,instrument_id,instrument_ref,slug,nome,ativo,config,updated_at")
          .eq("tenant_id", tid())
          .order("updated_at", {ascending:false});
        if (Array.isArray(data)){
          this.publicLinks = data;
          data.forEach(pl => {
            const f = (S.formularios || []).find(x => x.dbId === pl.instrument_id || x.id === pl.instrument_ref || x.id === pl.instrument_id);
            if (f) f.link = Object.assign({}, f.link || {}, {id:pl.id, slug:pl.slug, ativo:pl.ativo, db:true});
          });
        }
      } catch(e){}
    },

    _hydrateFromRelational(d){
      const curTid = tid();
      if (Array.isArray(d.clients)){
        const rows = d.clients.map(c => ({
          id: c.id, dbId: c.id, tenantId: curTid, razao: c.razao_social || c.nome_fantasia,
          fantasia: c.nome_fantasia || c.razao_social, cnpj: c.cnpj || "",
          segmento: c.segmento || "", porte: c.porte || "", colab: Number(c.n_colaboradores ?? c.colaboradores ?? 0),
          cor: (typeof safeHex === "function" ? safeHex(c.cor) : c.cor) || "#465fff",
          status: CLI_ST_R[c.status] || "Ativo", responsavel: c.responsavel_legal || c.responsavel_nome || S.tenant.consultor,
          respLegal: c.responsavel_legal || "", contato: c.ponto_contato || "",
          whats: c.whatsapp || "", email: c.email || "",
          cidade: c.cidade || "", uf: c.uf || "", tempoMercado: c.tempo_mercado || "",
          regime: c.regime_tributario || "", sindicato: c.sindicato || "",
          nps: c.nps != null ? Number(c.nps) : null, obs: c.observacoes || "",
          tags: Array.isArray(c.tags) ? c.tags : [], logoUrl: c.logo_url || "",
          dores: c.dores || "", db: true
        }));
        S.clientes = mergeById(S.clientes, rows, {
          authoritative: true,
          preserve: ["logoUrl","endereco","bairro","cidade","uf","cep","whats","email","site","redes","regime","sindicato","descricao","obs","contatosEmpresa","respLegal","contato","tempoMercado","consultor","nps","tags"],
          matchPrev: (p, x) => p && !p.db && ((p.cnpj && x.cnpj && p.cnpj === x.cnpj) || (p.fantasia && x.fantasia && p.fantasia.trim().toLowerCase() === x.fantasia.trim().toLowerCase()))
        });
        if (S.clienteSel && !S.clientes.some(c => c.id === S.clienteSel)) S.clienteSel = "";
      }
      if (Array.isArray(d.contacts)){
        S.contatos = mergeById(S.contatos, d.contacts.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, nome: x.nome, cargo: x.cargo || "",
          papel: x.papel || "RH", email: x.email || "", tel: x.whatsapp || x.telefone || "", whats: x.whatsapp || x.telefone || "", decisor: !!x.decisor, db: true
        })), {authoritative: true, preserve: ["foto","obs","whats","decisor"]});
      }
      if (Array.isArray(d.units)){
        S.setores = mergeById(S.setores, d.units.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, nome: x.nome, tipo: x.tipo || "Setor",
          pai: x.parent_id || "", cc: x.centro_custo || "", headPrev: Number(x.headcount_previsto || 0),
          gestor: x.gestor_id || "", db: true
        })), {authoritative: true, preserve: ["cc","headPrev","headReal","gestor","logoUrl","objetivo","descricao","atividades","tipo"]});
      }
      if (Array.isArray(d.employees)){
        S.colaboradores = mergeById(S.colaboradores, d.employees.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, nome: x.nome, email: x.email || "",
          cargo: x.cargo || "", nivel: x.nivel || "", setor: x.unit_id || "", gestor: x.gestor_id || "",
          admissao: dateOrNull(x.admissao) || "", contrato: x.vinculo || x.tipo_contrato || "CLT", vinculo: x.vinculo || x.tipo_contrato || "CLT",
          lider: !!x.lider, ativo: x.ativo !== false, status: x.ativo === false ? "Inativo" : "Ativo", db: true
        })), {authoritative: true, preserve: ["foto","whats","temAcesso","convidadoEm","nivel","obs","lider"]});
      }
      if (Array.isArray(d.services)){
        S.servicos = mergeById(S.servicos, d.services.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, codigo: x.codigo || "", nome: x.nome, categoria: x.categoria || "Diagnósticos",
          resumo: x.descricao || x.resumo || "", descricao: x.descricao || x.resumo || "",
          publico: x.publico || "", objetivo: x.objetivo || "", resultado: x.resultado_esperado || "",
          duracao: x.duracao || "", formato: x.formato || "", preco: Number(x.preco || 0),
          precoModo: SERV_MOD_R[x.modalidade_preco] || x.preco_modo || "Por projeto",
          horas: Number(x.horas_estimadas || 0), custoHora: Number(x.custo_hora || 130),
          prazo: x.duracao || x.prazo || "", entrega: Array.isArray(x.entregaveis) ? x.entregaveis.join(", ") : (x.entregavel || ""),
          entregaveis: Array.isArray(x.entregaveis) ? x.entregaveis : [],
          premissas: x.premissas || "", riscos: x.riscos || "", status: x.ativo === false ? "Inativo" : "Ativo", db: true
        })), {preserve: ["etapas","entregaveis","horas","custoHora","formato","duracao","publico","objetivo","resultado","premissas","riscos","status","escopo"]});
      }
      if (Array.isArray(d.opportunities)){
        S.oportunidades = mergeById(S.oportunidades, d.opportunities.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id || "",
          empresa: x.empresa || x.titulo || "", titulo: x.empresa || x.titulo || "",
          contato: x.contato || "", cargo: x.cargo || "",
          servicos: Array.isArray(x.servicos) ? x.servicos : [],
          valor: Number(x.valor || 0), prob: Number(x.probabilidade ?? 50),
          etapa: ETAPA_R[x.etapa] || "Lead", dataPrev: dateOrNull(x.data_prevista || x.previsao) || "",
          previsao: dateOrNull(x.data_prevista || x.previsao) || "",
          origem: x.origem || "", dor: x.dor || "", concorrente: x.concorrente || "",
          resp: x.responsavel_nome || S.tenant.consultor, motivoPerda: x.motivo_perda || "",
          interacoes: [], db: true
        })), {authoritative: true, preserve: ["empresa","contato","cargo","dor","concorrente","origem","dataPrev","interacoes","resp"]});
      }
      if (Array.isArray(d.proposals)){
        S.propostas = mergeById(S.propostas, d.proposals.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, numero: x.titulo || x.numero || "", cliente: x.client_id || "",
          op: x.opportunity_id || "", oport: x.opportunity_id || "",
          versao: x.versao || 1, validade: dateOrNull(x.validade) || "",
          escopo: x.escopo || "", premissas: x.premissas || "", prazo: x.prazo || "",
          status: PROP_ST_R[x.status] || "Rascunho",
          condicoes: x.condicoes || "", itens: [], db: true
        })), {authoritative: true, preserve: ["empresa","escopo","prazo","premissas","itens","data","oport"]});
      }
      if (Array.isArray(d.contracts)){
        const instByContract = {};
        (d.installments || []).forEach((p, idx) => {
          const dtVenc = dateOrNull(p.vencimento) || "";
          const pago = p.status === "pago" || !!p.pago_em || !!p.pago;
          const stParc = pago ? "Pago" : (p.status === "atrasado" || (dtVenc && typeof dias === "function" && dias(dtVenc) < 0) ? "Atrasado" : "A vencer");
          (instByContract[p.contract_id] = instByContract[p.contract_id] || []).push({
            id: p.id, dbId: p.id, n: p.numero || (idx + 1), data: dtVenc, venc: dtVenc,
            marco: p.marco || ("Parcela " + (p.numero || (idx + 1))), nf: p.nota_fiscal || p.nf || "",
            valor: Number(p.valor || 0), pago, status: stParc, pagoEm: dateOrNull(p.pago_em) || ""
          });
        });
        S.contratos = mergeById(S.contratos, d.contracts.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, numero: x.numero || "", cliente: x.client_id,
          servicos: Array.isArray(x.servicos) ? x.servicos : [],
          tipo: CONTR_TIPO_R[x.tipo] || "Projeto", status: CONTR_ST_R[x.status] || "Rascunho",
          inicio: dateOrNull(x.inicio) || "", fim: dateOrNull(x.fim) || "",
          valor: Number(x.valor_total ?? x.valor ?? 0),
          mensal: Number(x.mensalidade ?? x.mensal ?? 0),
          horasPrev: Number(x.horas_previstas ?? x.horas_banco ?? 0),
          horasBanco: Number(x.horas_previstas ?? x.horas_banco ?? 0),
          horasUsadas: Number(x.horas_consumidas ?? x.horas_usadas ?? 0),
          renovAuto: !!x.renovacao_automatica,
          reajuste: x.indice_reajuste || "IPCA",
          sla: x.sla || "", multa: x.multa || "", foro: x.foro || "",
          lgpd: x.clausula_lgpd || "", hash: x.hash_sha256 || "",
          parcelas: instByContract[x.id] || [], signatarios: [], assinantes: [], aditivos: [], db: true
        })), {authoritative: true, preserve: ["parcelas","signatarios","aditivos","sla","multa","foro","lgpd","reajuste","renovAuto","hash"]});
      }
      if (Array.isArray(d.projects)){
        const taskByProj = {};
        (d.project_tasks || []).forEach(t => {
          const dt = dateOrNull(t.vencimento || t.prazo) || "";
          (taskByProj[t.project_id] = taskByProj[t.project_id] || []).push({
            id: t.id, dbId: t.id, t: t.titulo, titulo: t.titulo, resp: t.responsavel || t.responsavel_nome || "",
            prazo: dt, venc: dt, prio: PRIOR_R[t.prioridade] || "Média",
            status: TAR_ST_R[t.status] || "A fazer"
          });
        });
        S.projetos = mergeById(S.projetos, d.projects.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, nome: x.nome, cliente: x.client_id, contrato: x.contract_id || "",
          servico: x.service_id || "", resp: x.responsavel_nome || S.tenant.consultor, inicio: dateOrNull(x.inicio) || "",
          prazo: dateOrNull(x.prazo) || "", fase: PROJ_FASE_R[x.fase] || "Planejamento",
          avanco: Number(x.avanco || 0), risco: RISCO_R[x.risco] || "Baixo",
          tarefas: taskByProj[x.id] || [], atas: [], db: true
        })), {authoritative: true, preserve: ["servico","tarefas","atas","resp"]});
      }
      if (Array.isArray(d.time_entries)){
        S.horas = mergeById(S.horas, d.time_entries.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, data: dateOrNull(x.data) || "", proj: x.project_id || "", projeto: x.project_id || "",
          contrato: x.contract_id || "", resp: x.responsavel_nome || S.tenant.consultor,
          horas: Number(x.horas || 0), desc: x.descricao || "", faturavel: x.faturavel !== false, db: true
        })), {authoritative: true});
      }
      if (Array.isArray(d.deliverables)){
        S.entregaveis = mergeById(S.entregaveis, d.deliverables.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, proj: x.project_id || "", projeto: x.project_id || "",
          nome: x.nome, versao: x.versao || 1,
          status: DELIV_ST_R[x.status] || "Aguardando aprovação",
          comentario: x.comentario_cliente || "", aprovador: x.aprovado_por || "",
          data: dateOrNull(x.created_at) || "", db: true
        })), {authoritative: true, preserve: ["aprovador","comentario"]});
      }
      if (Array.isArray(d.events)){
        S.agenda = mergeById(S.agenda, d.events.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, titulo: x.titulo, cliente: x.client_id || "",
          tipo: EVT_TIPO_R[x.tipo] || "Reunião", data: dateOrNull(x.inicio) || "",
          hora: x.inicio ? String(x.inicio).slice(11, 16) : "09:00",
          local: x.local || "", notas: x.notas || "", db: true
        })), {authoritative: true});
      }
      if (Array.isArray(d.instruments)){
        const insts = d.instruments.map(i => prepInst({
          id: i.id, dbId: i.id, tenantId: curTid, nome: i.nome, metodologia: i.metodologia || "custom",
          tipo: i.tipo || "Diagnóstico", desc: i.descricao || "", descricao: i.descricao || "", objetivo: i.objetivo || "",
          versao: i.versao || 1, status: INST_ST_R[i.status] || "Rascunho",
          tempoMin: i.tempo_minutos || 0, tempo: i.tempo_estimado || (i.tempo_minutos ? i.tempo_minutos + " min" : "sem tempo definido"),
          dtInicio: dateOrNull(i.data_inicio) || "", dataIni: dateOrNull(i.data_inicio) || "",
          dtLimite: dateOrNull(i.data_limite) || "", dataFim: dateOrNull(i.data_limite) || "",
          ident: i.identificacao || undefined, anon: i.anonimo !== false,
          resExibir: !!i.resultado_exibir, resEmail: !!i.resultado_email,
          resultado: {exibir: !!i.resultado_exibir, email: !!i.resultado_email},
          msgFim: i.mensagem_final || "", msgFinal: i.mensagem_final || "",
          resultConfig: i.result_config || undefined,
          secoes: Array.isArray(i.secoes) ? i.secoes : [],
          regras: Array.isArray(i.regras) ? i.regras : [],
          testes: Array.isArray(i.testes) ? i.testes : [],
          versoes: Array.isArray(i.versoes) ? i.versoes.map(v => ({
            v: v.v, status: INST_ST_R[v.status] || v.status || "Publicado",
            data: v.data || "", autor: v.autor || "", nota: v.nota || "", hash: v.hash || "", snap: v.snap || {secoes:[], regras:[]}
          })) : [],
          link: i.link || null,
          db: true
        }));
        S.formularios = mergeById(S.formularios, insts, {preserve: ["cliente","link"]});
        if (!S.stuSel && S.formularios.length) S.stuSel = S.formularios[0].id;
      }
      if (Array.isArray(d.public_links)){
        this.publicLinks = d.public_links;
        d.public_links.forEach(pl => {
          const f = (S.formularios || []).find(x => x.dbId === pl.instrument_id || x.id === pl.instrument_id || x.id === pl.instrument_ref);
          if (f) f.link = {id:pl.id, slug:pl.slug, ativo:pl.ativo, n:pl.n || 0, db:true};
        });
      }
      if (Array.isArray(d.campaigns)){
        S.campanhas = mergeById(S.campanhas, d.campaigns.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, nome: x.nome, cliente: x.client_id || "", form: x.instrument_id,
          versao: x.versao || 1, status: CAMP_ST_R[x.status] || "Rascunho",
          acesso: CAMP_AC_R[x.acesso] || "Lista específica", publico: x.publico || "",
          setores: Array.isArray(x.unidades || x.setores) ? (x.unidades || x.setores) : [], volume: Number(x.volume || 0),
          prazo: dateOrNull(x.prazo) || "", k: Number(x.k_anonimato || S.politicas.k || 5),
          lembretes: x.lembretes !== false, criada: dateOrNull(x.created_at) || iso(HOJE),
          respostas: [], db: true
        })), {authoritative: true, preserve: ["respostas"]});
      }
      if (Array.isArray(d.controls)){
        S.controles = mergeById(S.controles, d.controls.map(x => ({
          id: x.codigo || x.id, dbId: x.id, tenantId: curTid, nome: x.nome, dominio: x.dominio || "Geral",
          metodologia: x.metodologia || "Todas", resp: x.responsavel || x.responsavel_nome || S.tenant.consultor,
          validade: dateOrNull(x.validade) || "", status: CTRL_ST_R[x.status] || "Pendente",
          ativo: x.ativo !== false, evid: [], db: true
        })), {preserve: ["evid"]});
      }
      if (Array.isArray(d.action_plans)){
        S.planos = mergeById(S.planos, d.action_plans.map(x => ({
          id: x.codigo || x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id || "", titulo: x.titulo, desc: x.descricao || "",
          controle: x.control_id || "", origem: x.origem || "",
          prior: PRIOR_R[x.prioridade] || "Média", resp: x.responsavel || x.responsavel_nome || S.tenant.consultor,
          esc: x.responsavel_escalonamento || x.escalonamento_nome || "", limite: Number(x.limite_escalonamento_dias ?? x.limite_atraso_dias ?? 3),
          prazo: dateOrNull(x.prazo) || "", status: PLANO_ST_R[x.status] || "Planejado",
          prog: Number(x.progresso || 0), evid: x.evidencia || "", criterio: x.criterio_conclusao || x.criterio || "", db: true
        })), {authoritative: true});
      }
      if (Array.isArray(d.notification_rules)){
        S.regrasNotif = mergeById(S.regrasNotif, d.notification_rules.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, prazo: Number(x.prazo_relativo || 0),
          dest: x.destinatario || "responsavel", canal: CANAL_R[x.canal] || "No app", ativo: x.ativo !== false, db: true
        })));
      }
      if (Array.isArray(d.nr01_inventories)){
        S.nr01 = mergeById(S.nr01, d.nr01_inventories.map(inv => ({
          id: inv.id, dbId: inv.id, tenantId: curTid, cliente: inv.client_id, instrumento: inv.instrumento_referencia || inv.instrumento || "NR-01",
          versao: inv.versao || 1, data: dateOrNull(inv.created_at || inv.data_referencia) || iso(HOJE),
          setores: Array.isArray(inv.setores_matriz) ? inv.setores_matriz : [],
          acoes: Array.isArray(inv.riscos) ? inv.riscos.map(rk => ({
            id: rk.id, risco: (rk.fator_risco || rk.dimensao) + (rk.grupo_exposicao ? " — " + rk.grupo_exposicao : ""),
            acao: rk.medidas_controle || "", resp: S.tenant.consultor,
            prazo: dateOrNull(rk.proxima_revisao) || addD(30), status: "A fazer",
            nivel: NR_NIVEL_R[rk.nivel] || "Moderado", setor: rk.grupo_exposicao || "", dimensao: rk.dimensao || ""
          })) : [],
          hashes: [], db: true
        })), {authoritative: true, preserve: ["hashes","setores","acoes"]});
      }
      if (Array.isArray(d.cycles)){
        S.ciclos = mergeById(S.ciclos, d.cycles.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, nome: x.nome, cliente: x.client_id,
          modelo: CICLO_TIPO_R[x.tipo] || x.modelo || "180°",
          inicio: dateOrNull(x.inicio) || "", prazo: dateOrNull(x.prazo) || "",
          status: x.status === "em_andamento" ? "Em andamento" : x.status === "calibragem" ? "Calibragem" : x.status === "encerrado" ? "Encerrado" : "Planejamento",
          pesos: {gestor: Number(x.peso_gestor ?? 70), auto: Number(x.peso_auto ?? 30), pares: Number(x.peso_pares ?? 0), sub: Number(x.peso_liderados ?? 0)},
          minRespondentes: Number(x.min_respondentes || 3),
          participantes: [], av: {}, db: true
        })), {authoritative: true, preserve: ["participantes","av","desc","dataIni","periodo"]});
      }
      if (Array.isArray(d.disc_results)){
        S.disc = mergeById(S.disc, d.disc_results.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, colab: x.employee_id, cliente: x.client_id,
          data: dateOrNull(x.created_at || x.aplicado_em) || iso(HOJE), D: x.d, I: x.i, S: x.s, C: x.c, perfil: x.perfil || "", db: true
        })), {authoritative: true});
      }
      if (Array.isArray(d.competencies)){
        S.competenciasCustom = d.competencies.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, nome: x.nome, tipo: x.tipo || "comportamental",
          def: x.definicao || "", ind: Array.isArray(x.indicadores) ? x.indicadores : [], db: true
        }));
      }
      if (Array.isArray(d.job_roles)){
        S.cargos = mergeById(S.cargos, d.job_roles.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, nome: x.nome, nivel: x.nivel || "Pleno",
          cbo: x.cbo || "", faixaMin: Number(x.faixa_min || 0), faixaMid: Number(x.faixa_med ?? x.faixa_mid ?? 0),
          faixaMax: Number(x.faixa_max || 0), desc: x.descricao || "", comps: {}, db: true
        })), {preserve: ["comps","desc","global"]});
      }
      if (Array.isArray(d.salaries)){
        S.salarios = mergeById(S.salarios, d.salaries.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, colab: x.employee_id, cargo: x.job_role_id || "",
          salario: Number(x.valor ?? x.salario ?? 0), vigencia: dateOrNull(x.vigencia) || "", db: true
        })), {authoritative: true, preserve: ["cargo"]});
      }
      if (Array.isArray(d.trainings)){
        S.treinamentos = mergeById(S.treinamentos, d.trainings.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, tema: x.tema, data: dateOrNull(x.data) || "",
          carga: Number(x.carga_h ?? x.carga_horaria ?? 0), modalidade: x.modalidade || "Online",
          instrutor: x.instrutor || "", custo: Number(x.custo || 0), inscritos: 0, presentes: 0,
          reacao: numOrNull(x.reacao), aprendizagem: numOrNull(x.aprendizagem),
          comportamento: numOrNull(x.comportamento), resultado: x.resultado || "",
          obrig: !!x.obrigatorio, validade: dateOrNull(x.validade_certificado || x.validade) || "", db: true
        })), {authoritative: true, preserve: ["inscritos","presentes"]});
      }
      if (Array.isArray(d.pdis)){
        S.pdis = mergeById(S.pdis, d.pdis.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id, colab: x.employee_id,
          competencia: x.competencia || x.competency_id || "", objetivo: x.objetivo || "",
          resp: x.responsavel || "", prog: Number(x.progresso || 0), evid: x.evidencia || "",
          revisao: dateOrNull(x.proxima_revisao || x.revisao) || "", status: x.concluido ? "Concluído" : "Ativo", acoes: [], db: true
        })), {authoritative: true, preserve: ["acoes"]});
      }
      if (Array.isArray(d.mentorships)){
        S.mentorias = mergeById(S.mentorias, d.mentorships.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id || "", mentor: x.mentor || "",
          mentorado: x.employee_id || x.mentorado || "", objetivo: x.objetivo || "",
          sessoes: Number(x.sessoes || 6), realizadas: 0,
          horas: Number(x.horas || 0), db: true
        })), {authoritative: true, preserve: ["cliente","realizadas"]});
      }
      if (Array.isArray(d.documents)){
        S.documentos = mergeById(S.documentos, d.documents.map(x => ({
          id: x.id, dbId: x.id, tenantId: curTid, cliente: x.client_id || "", nome: x.nome, tipo: x.tipo || "Documento",
          versao: x.versao || 1, permissao: DOC_PERM_R[x.permissao] || "Interno",
          data: dateOrNull(x.created_at) || iso(HOJE), hash: x.hash_sha256 || "", db: true
        })), {authoritative: true});
      }
      if (Array.isArray(d.reports)){
        this.reports = d.reports;
      }
      if (Array.isArray(d.permissoes) && d.permissoes.length && S.permissoes){
        d.permissoes.forEach(pm => {
          const lb = PERFIL_UI[pm.perfil];
          if (!lb) return;
          S.permissoes[lb] = {
            editar: !!pm.editar, publicar: !!pm.publicar, exportar: !!pm.exportar,
            ver_resultados: pm.ver_resultados !== false, ver_relatorios: pm.ver_relatorios !== false,
            verIdent: !!pm.respostas_identificadas, financeiro: !!pm.financeiro,
            acessos: !!pm.acessos, verTodosClientes: !!pm.todos_clientes
          };
        });
      }
      if (Array.isArray(d.audit_events)){
        S.auditoria = d.audit_events.map(a => ({
          id: a.id, data: a.ocorrido_em, user: a.usuario_nome || "Sistema",
          perfil: PERFIL_UI[a.perfil] || a.perfil || "", acao: a.acao,
          ent: a.entidade || "", obj: a.objeto || "", antes: a.antes || "", depois: a.depois || "", db: true
        }));
      }
      const purged = this.sanitizeTenantState();
      if (purged && typeof sbPush === "function" && ready() && !SB.switching){
        setTimeout(() => { if (!SB.switching && typeof sbPush === "function") sbPush(); }, 400);
      }
    },

    sanitizeTenantState(){
      if (!S || typeof EXIGE_LOGIN === "undefined" || !EXIGE_LOGIN || !ready()) return false;
      const curTid = tid();
      if (!curTid) return false;
      let changed = false;
      S.tenantId = curTid;
      const filterArr = (k, fn) => {
        if (!Array.isArray(S[k])) return;
        const n = S[k].length;
        S[k] = S[k].filter(fn);
        if (S[k].length !== n) changed = true;
      };
      // 1. Clientes: somente da consultoria ativa
      filterArr("clientes", c => c && (!c.tenantId || c.tenantId === curTid) && !DEMO_ID_RE.test(String(c.id || "")));
      (S.clientes || []).forEach(c => { if (!c.tenantId) c.tenantId = curTid; });
      const validClients = new Set();
      (S.clientes || []).forEach(c => { if (c.id) validClients.add(c.id); if (c.dbId) validClients.add(c.dbId); });
      const hasClient = cid => !!(cid && validClients.has(cid));
      const sameTenant = x => !!(x && (!x.tenantId || x.tenantId === curTid));

      // 2. Coleções que exigem cliente válido da consultoria ativa
      ["contatos","setores","colaboradores","oportunidades","propostas","contratos","projetos","entregaveis","ciclos","disc","treinamentos","pdis","clima","nr01","consentimentos","aplicacoes","ninebox"].forEach(k => {
        filterArr(k, x => sameTenant(x) && hasClient(x.cliente));
      });
      // 3. Coleções com cliente opcional (se preenchido, deve pertencer à consultoria ativa)
      ["campanhas","agenda","documentos","cargos","planos","mentorias","trilhas"].forEach(k => {
        filterArr(k, x => {
          if (!sameTenant(x)) return false;
          const refCli = x.cliente || x.client_id || "";
          return !refCli || hasClient(refCli);
        });
      });
      // 4. Coleções vinculadas a colaboradores da consultoria ativa
      const validEmps = new Set();
      (S.colaboradores || []).forEach(p => { if (p.id) validEmps.add(p.id); if (p.dbId) validEmps.add(p.dbId); });
      ["salarios","feedbacks","ninebox","disc","pdis"].forEach(k => {
        filterArr(k, x => sameTenant(x) && (!x.colab || validEmps.has(x.colab)));
      });
      // 5. Participantes em ciclos de avaliação devem pertencer aos colaboradores da consultoria ativa
      if (Array.isArray(S.ciclos)){
        S.ciclos.forEach(cy => {
          if (Array.isArray(cy.participantes) && cy.participantes.length){
            const prevN = cy.participantes.length;
            cy.participantes = cy.participantes.filter(pid => validEmps.has(pid));
            if (cy.participantes.length !== prevN) changed = true;
          }
        });
      }
      // 6. Limpar seleções órfãs de cliente / respondente
      if (S.clienteSel && !validClients.has(S.clienteSel)){ S.clienteSel = ""; changed = true; }
      if (typeof AND_CLI !== "undefined" && AND_CLI.cid && !validClients.has(AND_CLI.cid)){ AND_CLI.cid = ""; }
      if (typeof UX !== "undefined" && UX.prevPes && !validEmps.has(UX.prevPes)){ UX.prevPes = ""; }
      if (typeof minhasPesId !== "undefined" && minhasPesId && !validEmps.has(minhasPesId)){ minhasPesId = ""; }
      if (typeof window.nxSyncRelatorioCliente === "function" && S.clienteSel === ""){ window.nxSyncRelatorioCliente(""); }
      return changed;
    },

    async loadCounts(){
      if (!ready()) return;
      if (this.hasV2){
        await this.bootstrap();
        if (rota() === "banco") render(true);
        return;
      }
      const T = ["clients","employees","contracts","projects","services","instruments","questions","campaigns","responses","public_links","public_responses","controls","action_plans","diagnostic_types","instrument_imports","audit_events"];
      const out = {};
      await Promise.all(T.map(async t => {
        try {
          let q = SB.client.from(t).select("*", {count:"exact", head:true});
          if (t !== "diagnostic_types" && t !== "public_responses") q = q.eq("tenant_id", tid());
          const {count} = await q; out[t] = count;
        }
        catch(e){ out[t] = null; }
      }));
      SB.counts = out;
      if (rota() === "banco") render(true);
    },

    /* ================================================================
       3) ANALYTICS UNIFICADO E RELATÓRIOS VERSIONADOS NO BANCO
       ================================================================ */
    async fetchAnalytics(opts){
      opts = opts || {};
      const key = "analytics:" + (opts.linkId || opts.campaignId || "all");
      if (!opts.force){
        const hit = this.cacheGet(key);
        if (hit) return hit;
      }
      if (!ready()) return {links:[], campanhas:[]};

      if (this.hasV2){
        const {data, error} = await SB.client.rpc("nx_diagnostic_analytics", {
          p_link_id: opts.linkId || null,
          p_campaign_id: opts.campaignId || null
        });
        if (!error && data) return this.cacheSet(key, data);
        if (error && !isMissingRpc(error)) throw error;
      }

      /* Fallback pré-009: consulta direta em public_links + public_responses */
      if (opts.linkId){
        const [{data:lk}, {data:rs}] = await Promise.all([
          SB.client.from("public_links").select("*").eq("id", opts.linkId).eq("tenant_id", tid()).single(),
          SB.client.from("public_responses").select("id,anonimo,identificacao,respostas,resultado,created_at").eq("link_id", opts.linkId).order("created_at", {ascending:false}).limit(200)
        ]);
        if (!lk) throw new Error("Link não encontrado.");
        const rows = rs || [];
        const dimsMap = {};
        let somaGeral = 0, nGeral = 0;
        const dailyMap = {};
        rows.forEach(r => {
          const res = r.resultado || (typeof pubResultado === "function" ? pubResultado(lk.snapshot, r.respostas || {}) : null);
          if (res && res.geral != null){ somaGeral += Number(res.geral); nGeral++; }
          (res && res.dims || []).forEach(d => {
            (dimsMap[d.d] = dimsMap[d.d] || []).push(Number(d.pct));
          });
          const dia = String(r.created_at || "").slice(0, 10);
          if (dia) dailyMap[dia] = (dailyMap[dia] || 0) + 1;
        });
        const dimensoes = Object.entries(dimsMap).map(([d, vs]) => ({d, pct: Math.round(avg(vs) * 10) / 10, n: vs.length})).sort((a,b) => a.pct - b.pct);
        const diario = Object.entries(dailyMap).sort((a,b) => a[0].localeCompare(b[0])).slice(-14).map(([dia, n]) => ({dia, n}));
        return this.cacheSet(key, {
          fonte: "public_link", id: lk.id, slug: lk.slug, nome: lk.nome, ativo: lk.ativo,
          anonimo: !lk.config || !lk.config.identificacao || lk.config.identificacao.modo === "anonimo",
          k: S.politicas.k || 5, total: rows.length,
          indice: nGeral ? Math.round(somaGeral / nGeral * 10) / 10 : null,
          favorabilidade: null, enps: null, dimensoes, diario,
          respostas: rows.map(r => ({id:r.id, data:r.created_at, anon:r.anonimo, ident: can("verIdent") ? (r.identificacao || {}) : {}, geral: r.resultado && r.resultado.geral, dims: r.resultado && r.resultado.dims}))
        });
      }

      const {data:links} = await SB.client.from("public_links").select("id,instrument_id,instrument_ref,slug,nome,ativo,config,updated_at").eq("tenant_id", tid()).order("updated_at", {ascending:false});
      const outLinks = [];
      for (const pl of (links || [])){
        const {count} = await SB.client.from("public_responses").select("*", {count:"exact", head:true}).eq("link_id", pl.id);
        outLinks.push({
          id: pl.id, instrument_id: pl.instrument_id, instrument_ref: pl.instrument_ref,
          slug: pl.slug, nome: pl.nome, ativo: pl.ativo,
          anonimo: !pl.config || !pl.config.identificacao || pl.config.identificacao.modo === "anonimo",
          total: count || 0, indice: null
        });
      }
      return this.cacheSet(key, {links: outLinks, campanhas: []});
    },

    async saveReport(payload){
      const localSave = async () => {
        const h = await sha256((payload.html || "") + JSON.stringify(payload.snapshot || {}));
        const rec = {
          id: uid("rep_"), titulo: payload.titulo, modelo: payload.modelo || "exec",
          recorte: payload.recorte || "", client_id: payload.client_id || null,
          link_id: payload.link_id || null, campaign_id: payload.campaign_id || null,
          config: payload.config || {}, snapshot: payload.snapshot || {},
          html: payload.html || "", sha256: h, created_at: new Date().toISOString()
        };
        S.relatoriosSalvos = [rec, ...(S.relatoriosSalvos || [])].slice(0, 40);
        this.reports = [rec, ...(this.reports || [])];
        if (this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_report = true;
        save();
        return rec;
      };
      if (!ready() || !this.hasV2) return localSave();
      const {data, error} = await SB.client.rpc("nx_save_report", {
        p_payload: {
          titulo: payload.titulo, modelo: payload.modelo || "exec", recorte: payload.recorte || "",
          client_id: resolveClientUuid(payload.client_id),
          instrument_id: resolveInstUuid(payload.instrument_id),
          campaign_id: isUuid(payload.campaign_id) ? payload.campaign_id : null,
          link_id: isUuid(payload.link_id) ? payload.link_id : null,
          config: payload.config || {}, snapshot: payload.snapshot || {}, html: payload.html || ""
        }
      });
      if (error){
        if (isMissingRpc(error)){ this.hasV2 = false; return localSave(); }
        throw error;
      }
      this.clearCache("reports:");
      if (this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_report = true;
      await this.listReports(null, true);
      return data;
    },

    async listReports(clientId, force){
      const key = "reports:" + (clientId || "all");
      if (!force){
        const hit = this.cacheGet(key);
        if (hit) return hit;
      }
      if (!ready() || !this.hasV2) return S.relatoriosSalvos || this.reports || [];
      const {data, error} = await SB.client.rpc("nx_list_reports", {
        p_client_id: resolveClientUuid(clientId), p_limit: 50
      });
      if (error){
        if (isMissingRpc(error)){ this.hasV2 = false; return S.relatoriosSalvos || []; }
        return this.reports || [];
      }
      this.reports = Array.isArray(data) ? data : [];
      return this.cacheSet(key, this.reports);
    },

    async getReportHtml(id){
      const loc = (S.relatoriosSalvos || []).find(r => r.id === id);
      if (loc && loc.html) return loc;
      if (!ready() || !isUuid(id)) return null;
      const {data, error} = await SB.client.from("reports").select("id,titulo,modelo,recorte,html,sha256,created_at").eq("id", id).eq("tenant_id", tid()).single();
      if (error) throw error;
      return data;
    },

    async deleteReport(id){
      if (Array.isArray(S.relatoriosSalvos)) S.relatoriosSalvos = S.relatoriosSalvos.filter(r => r.id !== id);
      this.reports = (this.reports || []).filter(r => r.id !== id);
      if (ready() && this.hasV2 && isUuid(id)){
        await SB.client.from("reports").delete().eq("id", id).eq("tenant_id", tid());
        this.clearCache("reports:");
      }
      save();
    },

    async savePrefs(patch, second){
      let obPatch = null, uiPatch = null;
      if (typeof second === "boolean"){
        if (second) obPatch = patch;
        else uiPatch = patch;
      } else if (patch === null && second && typeof second === "object"){
        uiPatch = second;
      } else {
        uiPatch = patch;
      }
      if (obPatch) this.onboarding = Object.assign({}, this.onboarding, obPatch);
      if (uiPatch) this.uiPrefs = Object.assign({}, this.uiPrefs, uiPatch);
      if (!ready() || !this.hasV2) return;
      try {
        await SB.client.rpc("nx_save_preferences", {
          p_onboarding: obPatch,
          p_ui_prefs: uiPatch
        });
      } catch(e){}
    },

    /* ================================================================
       4) ESCRITAS RELACIONAIS DIRETAS (todos os módulos do app)
       ================================================================ */
    async _upsert(table, obj, row, opts){
      if (!ready() || SB.switching || (typeof can === "function" && !can("editar") && !(opts && opts.skipEditCap))) return null;
      const curTid = tid();
      if (obj && curTid){ obj.tenantId = curTid; if (!obj.db && !isUuid(obj.id)) obj._pendingDb = true; }
      const id = obj && isUuid(obj.dbId || obj.id) ? (obj.dbId || obj.id) : null;
      try {
        let res;
        if (id){
          res = await SB.client.from(table).update(row).eq("id", id).eq("tenant_id", curTid).select("id").single();
        } else {
          res = await SB.client.from(table).insert(Object.assign({tenant_id: curTid}, row)).select("id").single();
        }
        if (res.error) throw res.error;
        if (res.data && res.data.id && obj){
          const oldId = obj.id;
          obj.dbId = res.data.id;
          obj.db = true;
          obj.tenantId = curTid;
          delete obj._pendingDb;
          if (!opts || !opts.keepLocalId) obj.id = res.data.id;
          if (table === "clients" && oldId && oldId !== res.data.id){
            ["contatos","setores","colaboradores","oportunidades","propostas","contratos","projetos","entregaveis","agenda","ciclos","disc","treinamentos","pdis","clima","nr01","campanhas","documentos","planos","mentorias"].forEach(k => {
              (S[k] || []).forEach(it => { if (it && it.cliente === oldId) it.cliente = res.data.id; });
            });
            if (S.clienteSel === oldId) S.clienteSel = res.data.id;
            if (typeof AND_CLI !== "undefined" && AND_CLI.cid === oldId) AND_CLI.cid = res.data.id;
          }
        }
        SB.last = new Date(); SB.erro = "";
        if (typeof sbRefreshBadge === "function") sbRefreshBadge();
        return res.data;
      } catch(e){
        const msg = "Erro ao salvar (" + table + "): " + (e.message || e);
        SB.erro = msg;
        if (typeof console !== "undefined") console.error("[DB._upsert]", table, e);
        if (typeof sbRefreshBadge === "function") sbRefreshBadge();
        if (typeof toast === "function") toast(msg);
        return null;
      }
    },

    async updateTenant(patch){
      if (!ready()) return;
      const row = {};
      if (patch.nome != null) row.nome = patch.nome;
      if (patch.consultor_principal != null) row.consultor_principal = patch.consultor_principal;
      if (patch.meta_trimestre != null) row.meta_trimestre = Number(patch.meta_trimestre);
      if (patch.logo_url !== undefined) row.logo_url = patch.logo_url || null;
      if (patch.perfil_dados !== undefined) row.perfil_dados = patch.perfil_dados;
      try {
        const {error} = await SB.client.from("tenants").update(row).eq("id", tid());
        if (error && patch.perfil_dados !== undefined){
          delete row.perfil_dados;
          if (Object.keys(row).length) await SB.client.from("tenants").update(row).eq("id", tid());
        }
      } catch(e){}
    },

    async upsertClient(c){
      const r = await this._upsert("clients", c, {
        razao_social: c.razao || c.fantasia, nome_fantasia: c.fantasia || c.razao,
        cnpj: c.cnpj || null, segmento: c.segmento || null, porte: c.porte || null,
        n_colaboradores: Number(c.colab || 0), tempo_mercado: c.tempoMercado || null,
        cidade: c.cidade || null, uf: c.uf ? String(c.uf).slice(0, 2).toUpperCase() : null,
        cor: (typeof safeHex === "function" ? safeHex(c.cor) : c.cor) || "#465fff",
        status: CLI_ST[c.status] || "ativo",
        responsavel_legal: c.respLegal || c.responsavel || S.tenant.consultor || null,
        ponto_contato: c.contato || null, whatsapp: c.whats || null, email: c.email || null,
        regime_tributario: c.regime || null, sindicato: c.sindicato || null,
        nps: numOrNull(c.nps), observacoes: c.obs || null,
        tags: Array.isArray(c.tags) ? c.tags : [],
        logo_url: c.logoUrl || null,
        dores: c.dores || null
      });
      if (r && this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_client = true;
      return r;
    },

    async upsertContact(ct){
      const cid = resolveClientUuid(ct.cliente); if (!cid) return null;
      return this._upsert("contacts", ct, {
        client_id: cid, nome: ct.nome, cargo: ct.cargo || null, papel: ct.papel || "RH",
        email: ct.email || null, whatsapp: ct.whats || ct.tel || null
      });
    },

    async upsertUnit(u){
      const cid = resolveClientUuid(u.cliente); if (!cid) return null;
      return this._upsert("units", u, {
        client_id: cid, nome: u.nome,
        parent_id: resolveObjUuid(S.setores, u.pai),
        gestor_id: resolveObjUuid(S.colaboradores, u.gestor),
        centro_custo: u.cc || null,
        headcount_previsto: u.headPrev != null && u.headPrev !== "" ? Number(u.headPrev) : null
      });
    },

    async upsertEmployee(p){
      const cid = resolveClientUuid(p.cliente); if (!cid) return null;
      return this._upsert("employees", p, {
        client_id: cid, nome: p.nome, email: p.email || null, cargo: p.cargo || null,
        nivel: p.nivel || null,
        unit_id: resolveObjUuid(S.setores, p.setor), gestor_id: resolveObjUuid(S.colaboradores, p.gestor),
        admissao: dateOrNull(p.admissao), vinculo: p.vinculo || p.contrato || "CLT",
        lider: !!p.lider, ativo: p.status ? p.status !== "Inativo" : (p.ativo !== false)
      });
    },

    async anonymizeEmployee(empId){
      if (!ready() || !isUuid(empId)) return;
      try { await SB.client.rpc("anonymize_employee", {p_employee_id: empId}); } catch(e){}
    },

    async upsertService(s){
      return this._upsert("services", s, {
        codigo: s.codigo || null, nome: s.nome, categoria: s.categoria || "Diagnósticos",
        descricao: s.descricao || s.resumo || null, publico: s.publico || null,
        objetivo: s.objetivo || null, resultado_esperado: s.resultado || null,
        duracao: s.duracao || s.prazo || null, formato: s.formato || null,
        modalidade_preco: SERV_MOD[s.precoModo] || "projeto",
        preco: Number(s.preco || 0),
        horas_estimadas: Number(s.horas || 0),
        custo_hora: Number(s.custoHora || 130),
        entregaveis: Array.isArray(s.entregaveis) ? s.entregaveis : (s.entrega ? [s.entrega] : []),
        premissas: s.premissas || null, riscos: s.riscos || null,
        ativo: s.status ? s.status !== "Inativo" : true
      });
    },

    async upsertOpportunity(o){
      const cid = resolveClientUuid(o.cliente);
      const etapa = ETAPA[o.etapa] || "lead";
      const motivo = etapa === "perdido" ? (o.motivoPerda || "Não informado") : (o.motivoPerda || null);
      return this._upsert("opportunities", o, {
        client_id: cid, empresa: o.empresa || o.titulo || (cid ? (CLI(cid) || {}).fantasia : "") || "Empresa",
        contato: o.contato || null, cargo: o.cargo || null,
        servicos: uuidList(o.servicos), valor: Number(o.valor || 0),
        probabilidade: Math.max(0, Math.min(100, Number(o.prob ?? 50))),
        etapa, data_prevista: dateOrNull(o.dataPrev || o.previsao),
        origem: o.origem || null, dor: o.dor || null, concorrente: o.concorrente || null,
        motivo_perda: motivo
      });
    },

    async upsertProposal(p){
      const cid = resolveClientUuid(p.cliente);
      const st = PROP_ST[p.status] || "rascunho";
      return this._upsert("proposals", p, {
        client_id: cid, opportunity_id: resolveObjUuid(S.oportunidades, p.oport || p.op),
        titulo: p.numero || p.titulo || p.empresa || "Proposta", versao: Number(p.versao || 1),
        escopo: p.escopo || null, premissas: p.premissas || null, prazo: p.prazo || null,
        validade: dateOrNull(p.validade), status: st, condicoes: p.condicoes || null,
        enviada_portal: st === "enviada" || st === "aprovada"
      }, {skipEditCap: st === "aprovada"});
    },

    async upsertContract(c){
      const cid = resolveClientUuid(c.cliente);
      if (!cid){
        if (typeof toast === "function") toast("Selecione um cliente salvo no banco antes de salvar o contrato.");
        return null;
      }
      const r = await this._upsert("contracts", c, {
        client_id: cid, numero: c.numero || ("NX-" + new Date().getFullYear() + "-" + Date.now().toString().slice(-4)),
        servicos: uuidList(c.servicos),
        tipo: CONTR_TIPO[c.tipo] || "projeto", status: CONTR_ST[c.status] || "rascunho",
        inicio: dateOrNull(c.inicio), fim: dateOrNull(c.fim),
        valor_total: Number(c.valor || 0),
        mensalidade: Number(c.mensal || 0),
        renovacao_automatica: !!c.renovAuto,
        indice_reajuste: c.reajuste || null,
        horas_previstas: Number(c.horasPrev ?? c.horasBanco ?? 0),
        horas_consumidas: Number(c.horasUsadas || 0),
        sla: c.sla || null, multa: c.multa || null, foro: c.foro || null,
        clausula_lgpd: c.lgpd || null,
        hash_sha256: c.hash || null,
        assinado_em: c.status === "Assinado" ? (c.assinadoEm || new Date().toISOString()) : null
      });
      if (r && r.id && Array.isArray(c.parcelas)){
        for (const p of c.parcelas){
          if (!isUuid(p.dbId || p.id)) await this.upsertInstallment(c, p);
        }
      }
      return r;
    },

    async upsertInstallment(contract, inst){
      const cid = resolveObjUuid(S.contratos, contract && (contract.dbId || contract.id));
      if (!cid) return null;
      const pago = !!(inst.pago || inst.status === "Pago" || inst.pagoEm);
      return this._upsert("contract_installments", inst, {
        contract_id: cid,
        vencimento: dateOrNull(inst.venc || inst.data) || iso(HOJE),
        valor: Number(inst.valor || 0),
        marco: inst.marco || null,
        nota_fiscal: inst.nf || null,
        pago_em: pago ? (dateOrNull(inst.pagoEm) || iso(HOJE)) : null
      });
    },

    async upsertProject(p){
      const cid = resolveClientUuid(p.cliente); if (!cid) return null;
      return this._upsert("projects", p, {
        client_id: cid, contract_id: resolveObjUuid(S.contratos, p.contrato),
        service_id: resolveObjUuid(S.servicos, p.servico),
        nome: p.nome,
        inicio: dateOrNull(p.inicio), prazo: dateOrNull(p.prazo),
        fase: PROJ_FASE[p.fase] || "planejamento",
        avanco: Math.max(0, Math.min(100, Math.round(Number(p.avanco || 0)))),
        risco: RISCO[p.risco] || "baixo"
      });
    },

    async upsertTask(proj, task){
      const projRef = typeof proj === "string" ? proj : (proj && (proj.dbId || proj.id));
      const pid = resolveObjUuid(S.projetos, projRef); if (!pid) return null;
      const st = TAR_ST[task.status] || "a_fazer";
      return this._upsert("project_tasks", task, {
        project_id: pid, titulo: task.titulo || task.t || "Tarefa",
        responsavel: task.resp || null,
        vencimento: dateOrNull(task.venc || task.prazo),
        prioridade: PRIOR[task.prio] || "media",
        status: st
      });
    },

    async upsertTimeEntry(h){
      const pid = resolveObjUuid(S.projetos, h.proj || h.projeto);
      return this._upsert("time_entries", h, {
        project_id: pid, contract_id: resolveObjUuid(S.contratos, h.contrato),
        data: dateOrNull(h.data) || iso(HOJE),
        horas: Math.max(0.01, Number(h.horas || 0)), descricao: h.desc || null, faturavel: h.faturavel !== false
      });
    },

    async upsertDeliverable(d){
      const cid = resolveClientUuid(d.cliente); if (!cid) return null;
      const pid = resolveObjUuid(S.projetos, d.proj || d.projeto); if (!pid) return null;
      const st = DELIV_ST[d.status] || "aguardando_aprovacao";
      return this._upsert("deliverables", d, {
        client_id: cid, project_id: pid,
        nome: d.nome, versao: Number(d.versao || 1), status: st,
        comentario_cliente: d.comentario || null,
        aprovado_por: d.aprovador || null,
        aprovado_em: st === "aprovado" ? new Date().toISOString() : null
      }, {skipEditCap: true});
    },

    async upsertEvent(ev){
      const iniIso = (dateOrNull(ev.data) || iso(HOJE)) + "T" + (ev.hora || "09:00") + ":00";
      return this._upsert("events", ev, {
        client_id: resolveClientUuid(ev.cliente), titulo: ev.titulo,
        tipo: EVT_TIPO[ev.tipo] || "reuniao",
        inicio: iniIso, local: ev.local || null
      });
    },

    async saveInstrument(f){
      if (!ready() || !f || !can("editar")) return null;
      if (!this.hasV2) return null;
      const payload = {
        id: isUuid(f.dbId || f.id) ? (f.dbId || f.id) : null,
        nome: f.nome, descricao: f.descricao != null ? f.descricao : (f.desc || ""), objetivo: f.objetivo || "",
        tipo: f.tipo || "Diagnóstico", metodologia: f.metodologia || "custom",
        versao: Number(f.versao || 1), status: INST_ST[f.status] || "rascunho",
        tempo_minutos: Number(f.tempoMin || 0),
        data_inicio: dateOrNull(f.dataIni != null ? f.dataIni : f.dtInicio),
        data_limite: dateOrNull(f.dataFim != null ? f.dataFim : f.dtLimite),
        identificacao: f.ident || {modo: f.anon ? "anonimo" : "identificado", campos: []},
        anonimo: f.anon !== false,
        resultado_exibir: !!(f.resultado ? f.resultado.exibir : f.resExibir),
        resultado_email: !!(f.resultado ? f.resultado.email : f.resEmail),
        mensagem_final: f.msgFinal != null ? f.msgFinal : (f.msgFim || ""),
        result_config: f.resultConfig || null,
        secoes: f.secoes || [], regras: f.regras || [],
        testes: (f.testes || []).map(t => ({
          ...t,
          esperado: (t.esperado === true || /^(true|1|verdadeiro|sim|disparar)$/i.test(String(t.esperado ?? "true")))
        }))
      };
      try {
        const {data, error} = await SB.client.rpc("nx_save_instrument_full", {p_payload: payload});
        if (error){
          if (isMissingRpc(error)){ this.hasV2 = false; return null; }
          throw error;
        }
        if (data && data.instrument_id){
          f.dbId = data.instrument_id; f.db = true;
          if (this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_instrument = true;
        }
        SB.last = new Date(); SB.erro = "";
        if (typeof sbRefreshBadge === "function") sbRefreshBadge();
        return data;
      } catch(e){
        const msg = "Erro ao salvar diagnóstico: " + (e.message || e);
        SB.erro = msg;
        if (typeof console !== "undefined") console.error("[DB.saveInstrument]", e);
        if (typeof sbRefreshBadge === "function") sbRefreshBadge();
        if (typeof toast === "function") toast(msg);
        return null;
      }
    },

    saveInstrumentDebounced(f){
      if (!f || !f.id) return;
      clearTimeout(this._instTimers[f.id]);
      this._instTimers[f.id] = setTimeout(() => this.saveInstrument(f), 900);
    },

    async publishInstrument(f, nota){
      if (!ready() || !f || !can("publicar")) return null;
      if (!isUuid(f.dbId || f.id)) await this.saveInstrument(f);
      const iid = isUuid(f.dbId || f.id) ? (f.dbId || f.id) : null;
      if (!iid) return null;
      try {
        const {data, error} = await SB.client.rpc("publish_instrument", {p_instrument_id: iid, p_nota: nota || ""});
        if (error) throw error;
        if (this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_published = true;
        return data;
      } catch(e){
        SB.erro = "Publicação: " + (e.message || e);
        return null;
      }
    },

    async publishPublicLink(f, ativo, clientId){
      if (!ready() || !f) return null;
      if (this.hasV2 && !isUuid(f.dbId || f.id)) await this.saveInstrument(f);
      const snap = typeof snapDe === "function" ? snapDe(f) : {nome:f.nome, secoes:f.secoes||[], regras:f.regras||[]};
      const cfg = typeof pubConfigDe === "function" ? pubConfigDe(f) : {};
      const params = {
        p_ref: f.id, p_nome: f.nome, p_snapshot: snap, p_config: cfg,
        p_ativo: ativo !== false, p_instrument_id: isUuid(f.dbId || f.id) ? (f.dbId || f.id) : null
      };
      if (this.hasV2) params.p_client_id = resolveClientUuid(clientId || f.cliente);
      const {data, error} = await SB.client.rpc("publish_public_link", params);
      if (error) throw error;
      f.link = {id:data.id, slug:data.slug, ativo:data.ativo, n:data.respostas || 0, db:true};
      this.clearCache("analytics:");
      if (this.onboarding && this.onboarding.milestones) this.onboarding.milestones.has_published = true;
      return data;
    },

    async upsertCampaign(c){
      const cid = resolveClientUuid(c.cliente);
      const iid = resolveInstUuid(c.form);
      if (!iid) return null;
      return this._upsert("campaigns", c, {
        client_id: cid, instrument_id: iid, nome: c.nome,
        versao: Number(c.versao || 1), status: CAMP_ST[c.status] || "rascunho",
        acesso: CAMP_AC[c.acesso] || "lista", publico: c.publico || null,
        unidades: Array.isArray(c.setores) ? c.setores : [], volume: Number(c.volume || 0),
        prazo: dateOrNull(c.prazo), k_anonimato: Math.max(3, Number(c.k || S.politicas.k || 5)),
        lembretes: c.lembretes !== false
      });
    },

    async upsertControl(c){
      return this._upsert("controls", c, {
        codigo: c.id || null, nome: c.nome, dominio: c.dominio || "Geral",
        metodologia: c.metodologia || "Todas", responsavel: c.resp || S.tenant.consultor,
        validade: dateOrNull(c.validade),
        status: CTRL_ST[c.status] || "pendente", ativo: c.ativo !== false
      }, {keepLocalId: true});
    },

    async upsertActionPlan(p){
      const st = PLANO_ST[p.status] || "planejado";
      const evid = st === "concluido" ? (p.evid || "Concluído") : (p.evid || null);
      return this._upsert("action_plans", p, {
        codigo: p.id || null, client_id: resolveClientUuid(p.cliente),
        control_id: resolveObjUuid(S.controles, p.controle),
        titulo: p.titulo, descricao: p.desc || null,
        prioridade: PRIOR[p.prior] || "media", responsavel: p.resp || S.tenant.consultor,
        responsavel_escalonamento: p.esc || null,
        limite_escalonamento_dias: [1,3,5,7,15].includes(Number(p.limite)) ? Number(p.limite) : 3,
        prazo: dateOrNull(p.prazo) || addD(15), status: st,
        progresso: Math.max(0, Math.min(100, Number(p.prog || 0))),
        evidencia: evid, criterio_conclusao: p.criterio || null
      }, {keepLocalId: true, skipEditCap: S.perfil === "Gestor"});
    },

    async upsertNotifRule(r){
      const validPrazos = [-30,-15,-7,-3,-1,0,1,3,7];
      const pr = validPrazos.includes(Number(r.prazo)) ? Number(r.prazo) : -3;
      return this._upsert("notification_rules", r, {
        prazo_relativo: pr,
        destinatario: DEST_DB[r.dest] || "responsavel",
        canal: CANAL_DB[r.canal] || "app",
        ativo: r.ativo !== false
      });
    },

    async upsertNr01(inv){
      const cid = resolveClientUuid(inv.cliente); if (!cid) return null;
      const r = await this._upsert("nr01_inventories", inv, {
        client_id: cid, instrumento_referencia: inv.instrumento || "NR-01 Psicossocial",
        versao: Number(inv.versao || 1)
      });
      if (r && r.id && Array.isArray(inv.acoes)){
        for (const a of inv.acoes){
          await this._upsert("nr01_risks", a, {
            inventory_id: r.id,
            grupo_exposicao: a.setor || (String(a.risco || "").split("—")[1] || "Geral").trim(),
            dimensao: a.dimensao || (String(a.risco || "").split("—")[0] || "Demandas").trim(),
            fator_risco: a.risco || "Risco psicossocial",
            nivel: NR_NIVEL[a.nivel] || "moderado",
            medidas_controle: a.acao || "",
            proxima_revisao: dateOrNull(a.prazo)
          });
        }
      }
      return r;
    },

    async upsertCycle(cy){
      const cid = resolveClientUuid(cy.cliente); if (!cid) return null;
      const st = cy.status === "Em andamento" ? "em_andamento" : cy.status === "Calibragem" ? "calibragem" : cy.status === "Encerrado" ? "encerrado" : "planejamento";
      const ps = cy.pesos || {gestor:70, auto:30, pares:0, sub:0};
      const g = Number(ps.gestor || 0), a = Number(ps.auto || 0), pr = Number(ps.pares || 0), sb = Number(ps.sub || 0);
      const ok100 = (g + a + pr + sb) === 100;
      return this._upsert("cycles", cy, {
        client_id: cid, nome: cy.nome, tipo: CICLO_TIPO_DB[cy.modelo] || "180",
        inicio: dateOrNull(cy.inicio || cy.dataIni), prazo: dateOrNull(cy.prazo), status: st,
        peso_gestor: ok100 ? g : 70, peso_auto: ok100 ? a : 30,
        peso_pares: ok100 ? pr : 0, peso_liderados: ok100 ? sb : 0,
        min_respondentes: Number(cy.minRespondentes || 3)
      });
    },

    async upsertEvaluation(cy, empId, papel, notas, comentarios){
      if (!ready() || !can("editar")) return null;
      const cyId = resolveObjUuid(S.ciclos, cy && (cy.dbId || cy.id));
      const eId = resolveObjUuid(S.colaboradores, empId);
      if (!cyId || !eId) return null;
      const pMap = {auto:"auto", gestor:"gestor", par:"par", pares:"par", liderado:"liderado", sub:"liderado"};
      try {
        const {error} = await SB.client.from("evaluations").insert({
          tenant_id: tid(), cycle_id: cyId, avaliado_id: eId,
          perspectiva: pMap[papel] || "gestor", notas: notas || {}, comentarios: comentarios || null,
          concluida_em: new Date().toISOString()
        });
        if (error) throw error;
      } catch(e){
        if (typeof console !== "undefined") console.error("[DB.upsertEvaluation]", e);
      }
    },

    async upsertDisc(d){
      const cid = resolveClientUuid(d.cliente), eid = resolveObjUuid(S.colaboradores, d.colab);
      if (!cid || !eid) return null;
      return this._upsert("disc_results", d, {
        client_id: cid, employee_id: eid, d: Number(d.D || 0), i: Number(d.I || 0),
        s: Number(d.S || 0), c: Number(d.C || 0), perfil: d.perfil || null
      });
    },

    async upsertCompetency(c){
      const tMap = {comportamental:"comportamental", Comportamental:"comportamental", tecnica:"tecnica", "Técnica":"tecnica", lideranca:"lideranca", "Liderança":"lideranca", resultado:"resultado", Resultado:"resultado"};
      return this._upsert("competencies", c, {
        nome: c.nome, tipo: tMap[c.tipo] || "comportamental", definicao: c.def || null,
        indicadores: Array.isArray(c.ind) ? c.ind : []
      });
    },

    async upsertJobRole(g){
      const cid = resolveClientUuid(g.cliente); if (!cid) return null;
      return this._upsert("job_roles", g, {
        client_id: cid, nome: g.nome, nivel: g.nivel || "Pleno", cbo: g.cbo || null,
        descricao: g.desc || null,
        faixa_min: Number(g.faixaMin || 0), faixa_med: Number(g.faixaMid || 0), faixa_max: Number(g.faixaMax || 0)
      });
    },

    async upsertSalary(s){
      const eid = resolveObjUuid(S.colaboradores, s.colab);
      if (!eid) return null;
      return this._upsert("salaries", s, {
        employee_id: eid, valor: Number(s.salario ?? s.valor ?? 0),
        vigencia: dateOrNull(s.vigencia) || iso(HOJE)
      });
    },

    async upsertTraining(t){
      const cid = resolveClientUuid(t.cliente); if (!cid) return null;
      return this._upsert("trainings", t, {
        client_id: cid, tema: t.tema, data: dateOrNull(t.data), carga_h: Number(t.carga || 0),
        instrutor: t.instrutor || null, modalidade: t.modalidade || "Online", custo: Number(t.custo || 0),
        reacao: numOrNull(t.reacao), aprendizagem: numOrNull(t.aprendizagem),
        comportamento: numOrNull(t.comportamento), resultado: t.resultado || null,
        obrigatorio: !!t.obrig, validade_certificado: dateOrNull(t.validade)
      });
    },

    async upsertPdi(p){
      const cid = resolveClientUuid(p.cliente), eid = resolveObjUuid(S.colaboradores, p.colab);
      if (!cid || !eid) return null;
      const done = p.status === "Concluído";
      return this._upsert("pdis", p, {
        client_id: cid, employee_id: eid, competencia: p.competencia || null,
        objetivo: p.objetivo || "", responsavel: p.resp || null,
        progresso: Number(p.prog || 0), evidencia: done ? (p.evid || "Concluído") : (p.evid || null),
        proxima_revisao: dateOrNull(p.revisao) || addD(90), concluido: done
      });
    },

    async upsertMentorship(m){
      const eid = resolveObjUuid(S.colaboradores, m.mentorado || m.employee_id);
      if (!eid) return null;
      return this._upsert("mentorships", m, {
        employee_id: eid, mentor: m.mentor || "",
        objetivo: m.objetivo || "", sessoes: Number(m.sessoes || 6),
        horas: Number(m.horas || 0)
      });
    },

    async upsertDocument(d){
      return this._upsert("documents", d, {
        client_id: resolveClientUuid(d.cliente), nome: d.nome, tipo: d.tipo || "Documento",
        versao: Number(d.versao || 1), permissao: DOC_PERM[d.permissao] || "interno",
        hash_sha256: d.hash || null
      });
    },

    async updatePoliticas(pol){
      if (!ready() || !can("acessos")) return;
      try {
        const {error} = await SB.client.from("politicas").update({
          k_anonimato: Math.max(3, Number(pol.k || 5)), retencao_meses: Number(pol.retencao || 60),
          finalidade: pol.finalidade || "", termo_versao: pol.termo || "v2.1",
          mfa: !!pol.mfa, marca_dagua: !!pol.marcaDagua, bloquear_sem_contrato: !!pol.bloqSemContrato
        }).eq("tenant_id", tid());
        if (error) throw error;
      } catch(e){
        if (typeof console !== "undefined") console.error("[DB.updatePoliticas]", e);
      }
    },

    async updatePermissao(perfilLabel, capKey, val){
      if (!ready() || !can("acessos")) return;
      const pDb = PERFIL_DB[perfilLabel]; if (!pDb) return;
      const colMap = {editar:"editar", publicar:"publicar", exportar:"exportar", ver_resultados:"ver_resultados", ver_relatorios:"ver_relatorios", verIdent:"respostas_identificadas", financeiro:"financeiro", acessos:"acessos", verTodosClientes:"todos_clientes"};
      const col = colMap[capKey]; if (!col) return;
      try {
        await SB.client.from("permissoes").update({[col]: !!val}).eq("tenant_id", tid()).eq("perfil", pDb);
      } catch(e){}
    },

    /* ================================================================
       5) TRILHAS DE DESENVOLVIMENTO E AVALIAÇÕES (etapas sequenciais)
       ================================================================ */
    async loadTracks(force){
      const key = "tracks:all";
      if (!force){ const hit = this.cacheGet(key); if (hit) return hit; }
      if (!ready()) return S.trilhas || [];
      try {
        const {data, error} = await SB.client.rpc("nx_load_tracks");
        if (error){
          if (isMissingRpc(error)) return S.trilhas || [];
          throw error;
        }
        const list = Array.isArray(data) ? data : [];
        S.trilhas = list;
        return this.cacheSet(key, list, 20000);
      } catch(e){ return S.trilhas || []; }
    },

    async saveTrack(tr){
      if (!ready()) return null;
      try {
        const {data, error} = await SB.client.rpc("nx_save_track", {
          p_payload: {
            id: isUuid(tr.id) ? tr.id : null,
            client_id: resolveClientUuid(tr.client_id),
            nome: tr.nome, descricao: tr.descricao || "",
            obrigatoria: tr.obrigatoria !== false, ativa: tr.ativa !== false,
            etapas: (tr.etapas || []).map(e => ({
              titulo: e.titulo, descricao: e.descricao || "", tipo: e.tipo || "diagnostico",
              instrument_id: resolveInstUuid(e.instrument_id || e.instrument_ref),
              instrument_ref: e.instrument_ref || e.instrument_id || null,
              training_id: isUuid(e.training_id) ? e.training_id : null,
              obrigatoria: e.obrigatoria !== false
            }))
          }
        });
        if (error){ if (isMissingRpc(error)) return null; throw error; }
        this.clearCache("tracks:");
        return data;
      } catch(e){ toast("Erro ao salvar trilha: " + (e.message || e)); return null; }
    },

    async enrollTrack(trackId, empIds, userIds){
      if (!ready() || !isUuid(trackId)) return null;
      const resolvedEmps = (empIds || []).map(id => resolveObjUuid(S.colaboradores, id) || id).filter(isUuid);
      const resolvedUsers = (userIds || []).filter(isUuid);
      if (!resolvedEmps.length && !resolvedUsers.length) return null;
      try {
        const {data, error} = await SB.client.rpc("nx_enroll_track", {
          p_track_id: trackId,
          p_employee_ids: resolvedEmps,
          p_user_ids: resolvedUsers
        });
        if (error){ if (isMissingRpc(error)) return null; throw error; }
        this.clearCache("tracks:");
        return data;
      } catch(e){ toast("Erro ao inscrever: " + (e.message || e)); return null; }
    },

    async completeTrackStep(enrollmentId, stepId, score, obs, pubRespId){
      if (!ready() || !isUuid(enrollmentId) || !isUuid(stepId)) return null;
      const {data, error} = await SB.client.rpc("nx_complete_track_step", {
        p_enrollment_id: enrollmentId, p_step_id: stepId,
        p_score: score != null ? Number(score) : null,
        p_observacao: obs || null,
        p_public_response_id: isUuid(pubRespId) ? pubRespId : null
      });
      if (error){ if (isMissingRpc(error)) return null; throw error; }
      this.clearCache("tracks:");
      return data;
    },

    async deleteTrack(trackId){
      if (!ready() || !isUuid(trackId)) return;
      try { await SB.client.from("development_tracks").delete().eq("id", trackId).eq("tenant_id", tid()); this.clearCache("tracks:"); } catch(e){}
    },

    async delRow(table, id){
      if (!ready() || !isUuid(id)) return;
      try { await SB.client.from(table).delete().eq("id", id).eq("tenant_id", tid()); } catch(e){}
    }
  };

  window.nxSanitizeTenantState = () => DB.sanitizeTenantState();

  /* Recarregar relacional ao clicar em "Recarregar do banco" na tela #banco */
  const _origPullBtn = HANDLERS["sb-pull"];
  HANDLERS["sb-pull"] = async () => {
    try {
      if (DB.hasV2){
        await DB.bootstrap();
        await DB.loadWorkspace(true);
        toast("Dados recarregados do banco de dados");
        render(true);
        return;
      }
      if (_origPullBtn) await _origPullBtn();
    } catch(e){ toast("Falha ao recarregar: " + (e.message || e)); }
  };

  window.DB = DB;
})();
