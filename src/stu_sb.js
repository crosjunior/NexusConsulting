
/* =====================================================================
   NEXUSCONSULTING — Supabase: login, contexto, sincronização e importações
   ===================================================================== */
const SB_URL = "https://imbpwknjiumqerppztia.supabase.co";
const SB_KEY = "sb_publishable_ZOY79af5TiJtrieL3OlyMQ_MUW0CaQa";
const SB = {client:null, session:null, ctx:null, ok:false, status:"Desconectado", last:null, erro:"", pushT:null, pushing:false, tipos:null, counts:null, imports:null};
function sbBadge(){
  const salvando = SB.ok && (SB.pend || SB.pushing);
  const cor = SB.erro && SB.ok ? "bg-error-500" : salvando ? "bg-warning-500" : SB.ok ? "bg-success-500" : "bg-gray-400";
  const hora = SB.last ? " · " + SB.last.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}) : "";
  const txt = !SB.ok ? "Base de dados desconectada" : SB.erro ? "Erro ao gravar — tentando de novo" : salvando ? "Gravando na base de dados…" : "Gravado na base de dados" + hora;
  const adm = typeof ehAdminGlobal==="function" && ehAdminGlobal();
  if (adm) return `<a href="#banco" class="mt-2 flex items-center justify-center gap-2 text-theme-xs text-gray-500 dark:text-gray-400" style="text-decoration:none" title="${esc(SB.ctx?SB.ctx.consultoria:"")}"><span class="inline-block h-2 w-2 rounded-full ${cor}"></span><span>${txt}</span></a>`;
  return `<div class="mt-2 flex items-center justify-center gap-2 text-theme-xs text-gray-500 dark:text-gray-400" title="${esc(SB.ctx?SB.ctx.consultoria:"")}"><span class="inline-block h-2 w-2 rounded-full ${cor}"></span><span>${txt}</span></div>`;
}
function sbRefreshBadge(){ const el = document.getElementById("syncBox"); if (el) el.innerHTML = syncHtml(); }
function sbInit(){
  try {
    if (!window.supabase || !window.supabase.createClient){ SB.erro = "Biblioteca do Supabase indisponível neste ambiente"; return; }
    let storage; try { localStorage.setItem("nx_t","1"); localStorage.removeItem("nx_t"); storage = window.localStorage; } catch(e){ const m = {}; storage = {getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=v;},removeItem:k=>{delete m[k];}}; }
    SB.client = window.supabase.createClient(SB_URL, SB_KEY, {auth:{persistSession:true, autoRefreshToken:true, storageKey:"nx-sb-auth", storage}});
    SB.client.auth.getSession().then(async ({data}) => {
      if (data && data.session) await sbOnLogin(data.session);
      else {
        if (typeof AUTH!=="undefined"){ AUTH.pronto = true; render(); }
      }
    }).catch(e => {
      SB.erro = String(e.message||e);
      if (typeof AUTH!=="undefined"){ AUTH.pronto = true; render(); }
    });
    SB.client.auth.onAuthStateChange((ev, session) => {
      if (ev==="PASSWORD_RECOVERY" && typeof AUTH!=="undefined"){ AUTH.recuperacao = true; AUTH.pronto = true; render(); }
      if (ev==="SIGNED_OUT"){
        SB.ok = false; SB.session = null; SB.ctx = null; SB.status = "Desconectado";
        if (typeof DB!=="undefined" && DB.clearCache) DB.clearCache();
        sbRefreshBadge();
        if (rota()==="banco" || (typeof EXIGE_LOGIN!=="undefined" && EXIGE_LOGIN && !isPubRoute())) render(true);
      }
    });
  } catch(e){ SB.erro = String(e.message||e); }
}
async function sbOnLogin(session){
  SB.session = session;
  try {
    let data = null;
    if (typeof DB!=="undefined" && DB.bootstrap){
      data = await DB.bootstrap();
    } else {
      const r = await SB.client.rpc("my_context");
      if (r.error) throw r.error;
      data = r.data;
    }
    if (!data){ SB.erro = "Usuário sem consultoria vinculada"; SB.status = SB.erro; sbRefreshBadge(); return; }
    SB.ctx = data; SB.ok = true; SB.erro = ""; SB.status = "Conectado";
    const mapa = {dono:"Dono",consultor:"Consultor",analista:"Analista",gestor:"Gestor",profissional:"Profissional",respondente:"Respondente",rh_cliente:"RH Cliente"};
    if (mapa[data.perfil]) S.perfil = mapa[data.perfil];
    if (data.perfil === "profissional" && typeof AP_STATE !== "undefined"){
      try {
        const vr = await SB.client.rpc("verificar_meu_acesso_profissional");
        if (vr && vr.data && vr.data.liberado){
          AP_STATE.meuAcesso = vr.data;
          AP_STATE.bloqueioMsg = "";
          if (!/^prof-/.test(rota())) location.hash = "prof-home";
        } else {
          AP_STATE.meuAcesso = null;
          AP_STATE.bloqueioMsg = (vr && vr.data && vr.data.mensagem) || "Seu período de acesso expirou";
          location.hash = "acesso-bloqueado";
        }
      } catch(e){
        AP_STATE.meuAcesso = null;
        AP_STATE.bloqueioMsg = "Seu período de acesso expirou";
        location.hash = "acesso-bloqueado";
      }
    }
    S.tenant.consultor = data.nome || S.tenant.consultor; S.tenant.nome = data.consultoria || S.tenant.nome;
    if (!SB.tipos) await sbLoadTipos();
    await sbPull();
    await sbFlushPendentes();
    if (typeof DB!=="undefined" && DB.loadWorkspace){
      await DB.loadWorkspace();
    }
    if (typeof clearAlertasCache==="function") clearAlertasCache();
    persistLocal();
    render(true);
  } catch(e){ SB.ok = false; SB.erro = "Falha ao conectar: "+(e.message||e); SB.status = SB.erro; }
  sbRefreshBadge();
}
/* Fonte única: a base de dados. Nada é guardado no navegador.
   Dados antigos que tenham ficado no navegador (versões anteriores) sobem para o banco uma única vez. */
function sbLimparLegado(){ LEGADO = null; try { ["ca_hrhub_v2","nx_tours","hub_theme","hub_sb"].forEach(k=>localStorage.removeItem(k)); } catch(e){} }
async function sbPull(){
  const {data, error} = await SB.client.rpc("get_workspace_state");
  if (error) throw error;
  const remoto = data && data.state && data.state.v===2 ? data : null;
  const tRem = remoto ? new Date(remoto.updated_at).getTime() : 0;
  const uid = SB.session && SB.session.user && SB.session.user.id;
  const L = LEGADO;
  const legadoValido = L && L.v===2 && !L.exemplo && L.semDemo && (L.updatedAt||0) > tRem
    && (L.owner ? L.owner === uid : (!SB.ctx || !L.tenant || L.tenant.nome === SB.ctx.consultoria));
  const perfil = S.perfil, tenant = S.tenant;
  if (legadoValido && can("editar")){
    S = L; S.perfil = perfil; S.tenant = tenant; S.owner = uid; ensureStudio();
    const ok = await sbPush(true);
    if (ok){ sbLimparLegado(); toast("Dados que estavam só neste navegador foram gravados na base de dados"); }
    return;
  }
  sbLimparLegado();
  const curTid = SB.ctx && SB.ctx.tenant_id;
  const curNome = SB.ctx && SB.ctx.consultoria;
  if (remoto){
    const stTid = remoto.state.tenantId;
    const stNome = remoto.state.tenant && remoto.state.tenant.nome;
    const mismatchTid = !!(curTid && stTid && stTid !== curTid);
    const mismatchNome = !!(curTid && !stTid && curNome && stNome && stNome.trim().toLowerCase() !== curNome.trim().toLowerCase());
    if (mismatchTid || mismatchNome){
      S = typeof workspaceVazio==="function" ? workspaceVazio() : S;
    } else {
      S = remoto.state;
    }
    S.perfil = perfil; S.tenant = Object.assign({}, tenant, S.tenant || {}, {nome: curNome || tenant.nome}); S.tenantId = curTid || S.tenantId; ensureStudio();
    SB.last = new Date(remoto.updated_at); SB.versaoRemota = tRem;
    return;
  }
  if (EXIGE_LOGIN && SB.ok && typeof workspaceVazio==="function"){
    S = workspaceVazio(); S.perfil = perfil; S.tenant = tenant; S.owner = uid; S.tenantId = curTid;
    return;
  }
  if (!EXIGE_LOGIN && can("editar")) await sbPush(true);
}
async function sbPush(imediato){
  if (!SB.ok || !SB.client || SB.switching) return false;
  if (typeof can==="function" && !can("editar")) return false;
  const curTid = SB.ctx && SB.ctx.tenant_id;
  if (curTid && S.tenantId && S.tenantId !== curTid) return false;
  if (curTid && !S.tenantId) S.tenantId = curTid;
  if (SB.pushing){ SB.pend = true; return false; }
  SB.pushing = true; SB.pend = false; sbRefreshBadge();
  let ok = false;
  try {
    const {data, error} = await SB.client.rpc("save_workspace_state", {p_state:S, p_versao:"nexus-2026.12"});
    if (error) throw error;
    SB.last = new Date(data || Date.now()); SB.versaoRemota = SB.last.getTime(); SB.erro = ""; SB.falhas = 0; ok = true;
  } catch(e){
    SB.erro = "Falha ao gravar: "+(e.message||e); SB.pend = true; SB.falhas = (SB.falhas||0) + 1;
    clearTimeout(SB.pushT); SB.pushT = setTimeout(()=>sbPush(), Math.min(30000, 3000 * SB.falhas));
    if (SB.falhas === 1 && typeof render==="function") render(true);
  }
  SB.pushing = false;
  if (ok && SB.pend){ clearTimeout(SB.pushT); SB.pushT = setTimeout(()=>sbPush(), 300); }
  sbRefreshBadge();
  return ok;
}
function save(){
  if (SB.switching) return;
  S.updatedAt = Date.now(); clearTimeout(saveT); saveT = setTimeout(pushRemote, 1000);
  if (SB.ok){ SB.pend = true; clearTimeout(SB.pushT); SB.pushT = setTimeout(()=>sbPush(), 600); sbRefreshBadge(); }
}
/* consulta: ao voltar para a aba (ou a cada 60 s) relê a base se outra pessoa gravou algo */
async function sbRecarregarSeMudou(){
  if (!SB.ok || SB.switching || SB.pushing || SB.pend || document.hidden) return;
  if (document.querySelector("#modalBg.show") || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) return;
  try {
    const {data, error} = await SB.client.rpc("get_workspace_state");
    if (error || !data || !data.state || data.state.v!==2) return;
    const curTid = SB.ctx && SB.ctx.tenant_id;
    if (curTid && data.state.tenantId && data.state.tenantId !== curTid) return;
    const t = new Date(data.updated_at).getTime();
    if (SB.versaoRemota && t <= SB.versaoRemota) return;
    if (SB.switching || SB.pushing || SB.pend) return;
    const perfil = S.perfil, tenant = S.tenant;
    S = data.state; S.perfil = perfil; S.tenant = tenant; S.tenantId = curTid || S.tenantId; ensureStudio();
    if (typeof DB!=="undefined" && DB.loadWorkspace){ await DB.loadWorkspace(true); }
    else if (typeof window.nxSanitizeTenantState==="function"){ window.nxSanitizeTenantState(); }
    SB.last = new Date(data.updated_at); SB.versaoRemota = t;
    if (typeof clearAlertasCache==="function") clearAlertasCache();
    render(true);
  } catch(e){}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) sbRecarregarSeMudou(); });
setInterval(sbRecarregarSeMudou, 60000);
window.addEventListener("beforeunload", e => { if (SB.ok && (SB.pend || SB.pushing)){ e.preventDefault(); e.returnValue = ""; } });
async function sbLoadTipos(){
  if (!SB.ok) return;
  const {data, error} = await SB.client.from("diagnostic_types").select("id,nome,metodologia,descricao,escala_padrao,sistema").order("sistema",{ascending:false}).order("nome");
  if (!error && data){ SB.tipos = data; S.tiposDiag = data.map(t=>({id:t.id, nome:t.nome, metodologia:t.metodologia, descricao:t.descricao, escala:t.escala_padrao, sistema:t.sistema, db:true})); }
}
async function sbImportar(payload){
  const {data, error} = await SB.client.rpc("import_instrument", {p_payload:payload});
  if (error) throw error;
  return data;
}
async function sbFlushPendentes(){
  const pend = S.formularios.filter(f=>f.dbPend && f.dbPayload);
  for (const f of pend){
    try { const r = await sbImportar(f.dbPayload); f.dbId = r.instrument_id; delete f.dbPend; delete f.dbPayload; (S.importacoes||[]).forEach(x=>{ if (x.fid===f.id){ x.dbId = r.instrument_id; x.db = true; } }); }
    catch(e){ f.dbErro = String(e.message||e); }
  }
  if (pend.length){ await sbLoadTipos(); toast(`${pend.filter(f=>f.dbId).length} importação(ões) pendente(s) gravada(s) no Supabase`); }
}
async function sbContagens(){
  if (!SB.ok) return;
  if (typeof DB!=="undefined" && DB.loadCounts){ await DB.loadCounts(); return; }
  const T = ["clients","employees","contracts","projects","services","instruments","questions","campaigns","responses","controls","action_plans","diagnostic_types","instrument_imports","audit_events"];
  const out = {};
  const curTid = SB.ctx && SB.ctx.tenant_id;
  await Promise.all(T.map(async t => {
    let q = SB.client.from(t).select("*",{count:"exact",head:true});
    if (curTid && t !== "diagnostic_types") q = q.eq("tenant_id", curTid);
    const {count} = await q; out[t] = count;
  }));
  SB.counts = out;
  let qImp = SB.client.from("instrument_imports").select("arquivo,formato,n_secoes,n_perguntas,created_at,instrument_id").order("created_at",{ascending:false}).limit(10);
  if (curTid) qImp = qImp.eq("tenant_id", curTid);
  const {data} = await qImp;
  SB.imports = data || [];
  if (rota()==="banco") render(true);
}

/* ---------- tela: Admin › Banco de dados ---------- */
const NOMES_T = {clients:"Clientes",employees:"Colaboradores",contracts:"Contratos",projects:"Projetos",services:"Serviços",instruments:"Instrumentos",questions:"Perguntas",campaigns:"Campanhas",responses:"Respostas (campanhas)",public_links:"Links públicos",public_responses:"Respostas (links públicos)",reports:"Relatórios salvos",controls:"Controles",action_plans:"Planos de ação",diagnostic_types:"Tipos de diagnóstico",instrument_imports:"Importações",audit_events:"Eventos de auditoria"};
function vBanco(){
  if (typeof ehAdminGlobal==="function" && !ehAdminGlobal()) return sem403("banco");
  if (SB.ok && !SB.counts) setTimeout(sbContagens, 50);
  const mig009 = typeof DB!=="undefined" && DB.hasV2;
  return head("Admin","Banco de dados (Supabase)","Login, sincronização relacional e conferência do que está gravado no banco de dados.",
    SB.ok ? `<button class="btn" data-act="sb-sync">${ico("send")} Sincronizar agora</button><button class="btn" data-act="sb-pull">${ico("back")} Recarregar do banco</button><button class="btn danger" data-act="sb-sair">Sair</button>` : `<button class="btn primary" data-act="sb-conta">${ico("lock")} Entrar ou criar conta</button>`)
  + `<div class="grid g3" style="margin-bottom:20px">${kpi("Conexão",SB.ok?'<span style="color:var(--ok)">Conectado</span>':'<span class="muted">Desconectado</span>',SB.ok?esc(SB.ctx.email):"faça login para gravar na base","shield",SB.ok?"ok":"")}${kpi("Consultoria",SB.ok?esc(SB.ctx.consultoria):"—",SB.ok?"perfil "+esc(SB.ctx.perfil)+(mig009?" · modo relacional ativo":""):"tenant do Supabase","building","acc")}${kpi("Última sincronização",SB.last?SB.last.toLocaleTimeString("pt-BR"):"—",SB.erro?`<span style="color:var(--crit)">${esc(SB.erro)}</span>`:"leitura e gravação em banco","clock")}</div>`
  + (SB.ok && typeof DB!=="undefined" && DB.checkedV2 && !DB.hasV2 ? `<div class="card flat small" style="margin-bottom:20px;border-color:var(--warn)">${ico("alert")} <b>Migração de segurança e performance pendente:</b> aplique <code>supabase/migrations/20261201000009_nexusconsulting_security_perf_db.sql</code> no SQL Editor do Supabase para ativar as consultas consolidadas, relatórios persistidos e políticas RLS otimizadas.</div>` : "")
  + (!SB.client ? `<div class="card flat small" style="margin-bottom:20px;border-color:var(--warn)">${ico("alert")} ${esc(SB.erro||"A biblioteca do Supabase não carregou neste ambiente.")} Abra o app publicado (Vercel) para usar o banco. Nesta visualização os dados ficam no navegador.</div>` : "")
  + `<div class="grid g2"><div class="card"><div class="card-h"><h3>Registros no banco</h3>${SB.ok?`<button class="btn sm ghost" data-act="sb-contar">${ico("search",14)} Atualizar</button>`:""}</div>
      ${SB.counts ? tbl(["Tabela",">Registros"], Object.entries(SB.counts).map(([k,v])=>`<tr><td>${esc(NOMES_T[k]||k)}</td><td class="r num b">${v??"—"}</td></tr>`)) : `<p class="small muted">${SB.ok?"Carregando…":"Conecte-se para ver as contagens."}</p>`}</div>
    <div class="card"><div class="card-h"><h3>Importações gravadas</h3><a class="small" href="#importar">Importar</a></div>
      ${SB.imports && SB.imports.length ? SB.imports.map(x=>`<div class="row nowrap" style="gap:10px;padding:9px 0;border-top:1px solid var(--line)"><span class="tag">${esc((x.formato||"").toUpperCase())}</span><div style="flex:1;min-width:0"><div class="small b truncate">${esc(x.arquivo||"Texto colado")}</div><div class="xs muted">${x.n_secoes} seções · ${x.n_perguntas} perguntas · ${new Date(x.created_at).toLocaleString("pt-BR")}</div></div></div>`).join("") : '<p class="small muted">Nenhuma importação gravada ainda.</p>'}
      <div class="xs muted" style="margin-top:10px">Clientes, contratos, projetos, diagnósticos, links públicos, respostas, relatórios, planos e controles são lidos e gravados diretamente nas tabelas relacionais do PostgreSQL com isolamento por empresa (RLS).</div></div></div>`;
}
function sbContaModal(modo){
  modo = modo || "entrar";
  modal(`<div class="row between"><h2>${modo==="entrar"?"Entrar no NexusConsulting":"Criar conta"}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <div class="tabs" style="margin:10px 0 14px">${[["entrar","Entrar"],["criar","Criar conta"]].map(([k,l])=>`<button class="${modo===k?"on":""}" data-act="sb-modo" data-v="${k}">${l}</button>`).join("")}</div>
   <form id="sbForm" data-modo="${modo}" class="stack"><div class="fgrid">
    ${modo==="criar"?`<div class="field full"><label for="sbNome">Nome</label><input id="sbNome" required placeholder="Seu nome"></div>`:""}
    <div class="field full"><label for="sbEmail">E-mail</label><input id="sbEmail" type="email" required autocomplete="email"></div>
    <div class="field full"><label for="sbSenha">Senha</label><input id="sbSenha" type="password" required minlength="${modo==="criar"?8:6}" autocomplete="${modo==="criar"?"new-password":"current-password"}"></div></div>
    <p class="xs muted">${modo==="criar"?"Se o seu e-mail foi convidado por uma consultoria, você entra direto na equipe. Outros e-mails criam uma nova consultoria (mínimo 8 caracteres na senha).":"Ao entrar, os dados da sua consultoria são carregados diretamente do banco de dados."}</p>
    <div id="sbMsg" class="small" style="color:var(--crit)"></div>
    <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">${modo==="entrar"?"Entrar":"Criar conta"}</button></div></form>`);
}
document.addEventListener("submit", async ev => {
  const f = ev.target; if (f.id!=="sbForm") return; ev.preventDefault();
  const msg = $("#sbMsg"), email = $("#sbEmail").value.trim(), senha = $("#sbSenha").value;
  if (!SB.client){ msg.textContent = SB.erro || "Supabase indisponível neste ambiente."; return; }
  msg.style.color = "var(--muted)"; msg.textContent = "Conectando…";
  try {
    if (f.dataset.modo==="criar"){
      if (senha.length < 8){ msg.style.color = "var(--crit)"; msg.textContent = "A senha deve ter pelo menos 8 caracteres."; return; }
      const {data, error} = await SB.client.auth.signUp({email, password:senha, options:{emailRedirectTo:(location.protocol.startsWith("http")?location.origin+location.pathname:undefined), data:{nome:$("#sbNome").value.trim()}}});
      if (error) throw error;
      if (!data.session){ msg.style.color = "var(--ok)"; msg.textContent = "Conta criada. Confirme o e-mail recebido e depois entre."; return; }
      closeModal(); await sbOnLogin(data.session);
    } else {
      const {data, error} = await SB.client.auth.signInWithPassword({email, password:senha});
      if (error) throw error;
      closeModal(); await sbOnLogin(data.session); toast("Conectado ao Supabase");
    }
  } catch(e){ msg.style.color = "var(--crit)"; msg.textContent = /Invalid login/i.test(e.message||"") ? "E-mail ou senha inválidos." : /confirm/i.test(e.message||"") ? "Confirme o e-mail antes de entrar." : (e.message||String(e)); }
}, true);
Object.assign(HANDLERS, {
  "sb-conta": () => { openDD = null; renderTop(); if (SB.ok){ if (typeof ehAdminGlobal==="function" && !ehAdminGlobal()){ toast("Acesso restrito ao administrador global."); return; } go("banco"); return; } sbContaModal("entrar"); },
  "sb-modo": el => sbContaModal(el.dataset.v),
  "sb-sync": async () => { await sbPush(true); toast(SB.erro||"Workspace gravado no Supabase"); render(true); },
  "sb-pull": async () => { try { const {data} = await SB.client.rpc("get_workspace_state"); if (data && data.state){ const curTid = SB.ctx && SB.ctx.tenant_id; if (curTid && data.state.tenantId && data.state.tenantId !== curTid){ S = typeof workspaceVazio==="function" ? workspaceVazio() : S; } else { S = data.state; } const p = S.perfil, t = S.tenant; S.perfil = p; S.tenant = t; S.tenantId = curTid || S.tenantId; ensureStudio(); if (typeof window.nxSanitizeTenantState==="function") window.nxSanitizeTenantState(); persistLocal(); SB.last = new Date(data.updated_at); toast("Recarregado do banco"); render(); } } catch(e){ toast("Falha: "+(e.message||e)); } },
  "sb-sair": async () => { try { await SB.client.auth.signOut(); } catch(e){} SB.ok = false; SB.ctx = null; toast("Desconectado do Supabase"); render(true); },
  "sb-contar": () => { SB.counts = null; render(true); sbContagens(); }
});
ROUTES.banco = vBanco;
