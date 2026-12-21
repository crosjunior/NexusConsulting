/* =====================================================================
   DADOS REAIS · no site conectado ao Supabase não há dados de demonstração.
   O workspace de cada empresa começa vazio e tudo é gravado/lido do banco.
   (Dentro do Claude e no HTML baixado o app segue em modo demonstração.)
   ===================================================================== */
const FORMS_DEMO = ["f_clima26","f_nr0126","f_36026","f_td26"];
const CHAVES_DADOS = ["clientes","contatos","setores","colaboradores","servicos","oportunidades","propostas","contratos","projetos","horas","agenda","ciclos","disc","cargos","salarios","treinamentos","pdis","clima","nr01","entregaveis","consentimentos","aplicacoes","ninebox","feedbacks","mentorias","npsConsultor"];
const CHAVES_STUDIO = ["campanhas","controles","planos","histProg","notifs","simEvid","auditoria"];
const PERFIL_LABEL = {dono:"Dono",consultor:"Consultor",analista:"Analista",professor:"Professor",gestor:"Gestor",respondente:"Respondente",rh_cliente:"RH Cliente"};

function limparDemo(s){
  CHAVES_DADOS.forEach(k => s[k] = []);
  CHAVES_STUDIO.forEach(k => s[k] = Array.isArray(s[k]) || s[k] == null ? [] : {});
  s.rascCamp = {};
  s.documentos = (s.documentos||[]).filter(d => !d.cliente && !d.exemplo);
  s.formularios = (s.formularios||[]).filter(f => !FORMS_DEMO.includes(f.id));
  s.usuarios = []; s.clienteSel = ""; s.exemplo = false; s.semDemo = true;
  s.stuSel = s.formularios[0] ? s.formularios[0].id : "";
  return s;
}
function workspaceVazio(){ const s = seedState(); const old = S; S = s; ensureStudio(); S = old; return limparDemo(s); }

async function carregarEquipe(){
  if (!SB.ok) return;
  const curTid = SB.ctx && SB.ctx.tenant_id;
  let qP = SB.client.from("profiles").select("id, nome, email, perfil, ativo, ultimo_acesso, todos_clientes").order("nome");
  if (curTid) qP = qP.eq("tenant_id", curTid);
  const [{data:P}, {data:C}] = await Promise.all([
    qP,
    SB.client.rpc("tenant_invites_pendentes")]);
  const ativos = (P||[]).map(p => ({id:p.id, nome:p.nome, email:p.email, perfil:PERFIL_LABEL[p.perfil]||p.perfil, clientes:p.todos_clientes?"Todos":"Clientes vinculados", mfa:true, ultimo:(p.ultimo_acesso||"").slice(0,10), ativo:p.ativo, db:true}));
  const conv = (C||[]).map(c => ({id:"inv_"+c.email, nome:"Convite pendente", email:c.email, perfil:PERFIL_LABEL[c.perfil]||c.perfil, clientes:"—", mfa:false, ultimo:"", convite:true, db:true}));
  S.usuarios = [...ativos, ...conv];
}

const DEMO_CLIENT_IDS = new Set(["cl1","cl2","cl3","cl4","cl5"]);
const DEMO_PREFIX_RE = /^(cl[1-5]|ct[1-5]|op[1-8]|pr[1-5]|p[1-5]|c[1-5]|h[1-9]|ev[1-9]|col[1-9]|set[1-9]|cnt[1-9]|ent[1-9])$/;
function purgarRestosDemo(s){
  if (!s) return s;
  let limpo = false;
  if (Array.isArray(s.clientes)){
    const n = s.clientes.length;
    s.clientes = s.clientes.filter(c => c && !DEMO_CLIENT_IDS.has(c.id));
    if (s.clientes.length !== n) limpo = true;
  }
  const cliIds = new Set((s.clientes || []).map(c => c.id));
  ["contatos","setores","colaboradores","oportunidades","propostas","contratos","projetos","agenda","ciclos","disc","salarios","treinamentos","pdis","clima","nr01","entregaveis","consentimentos","aplicacoes","ninebox","feedbacks","mentorias","campanhas","planos","documentos"].forEach(k => {
    if (!Array.isArray(s[k])) return;
    const n = s[k].length;
    s[k] = s[k].filter(x => {
      if (!x) return false;
      if (x.cliente && DEMO_CLIENT_IDS.has(x.cliente)) return false;
      if (!x.db && DEMO_PREFIX_RE.test(String(x.id || ""))) return false;
      return true;
    });
    if (s[k].length !== n) limpo = true;
  });
  if (s.clienteSel && !cliIds.has(s.clienteSel)) s.clienteSel = "";
  return limpo;
}

/* sincronização: depois de ler o workspace do banco, remove a demonstração uma única vez e carrega a equipe real */
const _sbPullDados = sbPull;
sbPull = async function(){
  await _sbPullDados();
  if (!EXIGE_LOGIN || !SB.ok) return;
  let mudou = false;
  const curTid = SB.ctx && SB.ctx.tenant_id;
  if (curTid && S.tenantId && S.tenantId !== curTid){
    const keep = {perfil:S.perfil, tenant:Object.assign({}, S.tenant), owner:S.owner, tenantId:curTid};
    S = Object.assign(workspaceVazio(), keep);
    mudou = true;
  }
  if (!S.semDemo){
    const base = S.exemplo ? workspaceVazio() : limparDemo(S);
    if (S.exemplo){ const keep = {perfil:S.perfil, tenant:S.tenant, owner:S.owner}; S = Object.assign(base, keep); }
    logA("Removeu dados de demonstração do workspace", "Workspace passa a usar só dados reais da empresa");
    mudou = true;
  }
  if (purgarRestosDemo(S)) mudou = true;
  if (curTid) S.tenantId = curTid;
  if (typeof window.nxSanitizeTenantState === "function" && window.nxSanitizeTenantState()) mudou = true;
  try { await carregarEquipe(); } catch(e){}
  if (SB.ctx){
    S.tenant.nome = SB.ctx.consultoria || S.tenant.nome;
    S.tenant.consultor = S.tenant.consultor || SB.ctx.nome || "";
    if (SB.ctx.tenant_perfil && typeof SB.ctx.tenant_perfil === "object"){
      S.tenant = Object.assign({}, SB.ctx.tenant_perfil, S.tenant, {nome: SB.ctx.consultoria || S.tenant.nome});
    }
  }
  persistLocal();
  if (mudou && !SB.semWorkspace) await sbPush(true);
};

/* equipe: convites gravados no banco */
const HANDLERS_LOCAL_USER = HANDLERS["user-novo"], HANDLERS_RESET = HANDLERS["reset-demo"];
Object.assign(HANDLERS, {
  "reset-demo": () => EXIGE_LOGIN ? toast("No ambiente conectado não há dados de demonstração.") : HANDLERS_RESET(),
  "user-novo": () => {
    if (!(EXIGE_LOGIN && SB.ok)) return HANDLERS_LOCAL_USER();
    openForm("Convidar usuário", [
      {k:"nome",l:"Nome",req:1,help:"Nome completo do usuário."},
      {k:"email",l:"E-mail",t:"email",req:1,help:"E-mail usado para criar a conta e entrar na plataforma."},
      {k:"perfil",l:"Perfil",t:"select",o:Object.values(PERFIL_LABEL),req:1,help:"Defina como Professor para que o usuário apareça como instrutor em Novo treinamento."}
    ], {perfil:"Consultor"}, async v => {
      const k = Object.keys(PERFIL_LABEL).find(x => PERFIL_LABEL[x]===v.perfil) || "consultor";
      const {error} = await SB.client.rpc("tenant_invite", {p_email:v.email, p_perfil:k});
      if (error){
        // Fallback se o enum/check do banco ainda não aceitar 'professor'
        if (k === "professor"){
          S.usuarios.push({id:uid("u"), nome:v.nome, email:v.email, perfil:"Professor", clientes:"Todos", mfa:false, ultimo:"", convite:true});
          save(); render(true);
          toast("Usuário Professor cadastrado localmente (" + v.nome + ").");
          return;
        }
        toast(error.message); return;
      }
      await carregarEquipe();
      const inv = S.usuarios.find(u => u.email === v.email);
      if (inv && v.nome) inv.nome = v.nome;
      save(); render(true);
      toast("Convite registrado para " + v.nome + " (" + v.email + ").");
    });
  },
});
