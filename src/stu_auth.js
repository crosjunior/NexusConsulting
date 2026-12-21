/* =====================================================================
   AUTENTICAÇÃO · tela de login obrigatória no site publicado
   (no Claude e em arquivo local o app segue em modo demonstração)
   ===================================================================== */
const EXIGE_LOGIN = location.protocol.startsWith("http") && !/claude|anthropic/i.test(location.host);
const AUTH = {pronto:!EXIGE_LOGIN, modo:"entrar", msg:"", tipo:"", ocupado:false, recuperacao:false};

const _renderPub = render;
render = function(keep){
  if (isPubRoute() || !EXIGE_LOGIN || (SB.ok && !AUTH.recuperacao)){ document.body.classList.remove("authmode"); return _renderPub(keep); }
  document.body.classList.add("authmode");
  let root = document.getElementById("authView");
  if (!root){ root = document.createElement("div"); root.id = "authView"; document.body.appendChild(root); }
  root.innerHTML = authHtml();
  document.title = "Entrar · NexusConsulting";
};

function authHtml(){
  const m = AUTH.modo, cor = AUTH.tipo==="ok" ? "var(--ok)" : AUTH.tipo==="info" ? "var(--muted)" : "var(--crit)";
  const msg = AUTH.msg ? `<div class="small" style="color:${cor};margin-top:4px">${esc(AUTH.msg)}</div>` : "";
  const btn = l => `<button class="btn primary auth-btn" type="submit" ${AUTH.ocupado?"disabled":""}>${AUTH.ocupado?"Aguarde…":l}</button>`;
  let corpo;
  if (!AUTH.pronto) corpo = `<p class="small muted">Verificando sua sessão…</p>`;
  else if (!SB.client) corpo = `<h2>Serviço indisponível</h2><p class="small muted" style="margin-top:8px">Não foi possível carregar a autenticação. Verifique sua conexão e recarregue a página.</p>`;
  else if (AUTH.recuperacao) corpo = `<h2>Defina uma nova senha</h2><p class="small muted" style="margin:6px 0 18px">Escolha uma senha com pelo menos 8 caracteres.</p>
     <form id="authNova" class="stack"><div class="field"><label for="auNova">Nova senha</label><input id="auNova" type="password" minlength="8" required autocomplete="new-password"></div>
     <div class="field"><label for="auNova2">Confirme a nova senha</label><input id="auNova2" type="password" minlength="8" required autocomplete="new-password"></div>${msg}${btn("Salvar nova senha")}</form>`;
  else if (SB.session && !SB.ok) corpo = `<h2>Acesso pendente</h2><p class="small muted" style="margin:8px 0 18px">Você entrou como <b>${esc(SB.session.user.email)}</b>, mas esta conta ainda não está vinculada a uma consultoria${SB.erro?` (${esc(SB.erro)})`:""}. Peça ao administrador um convite para este e-mail.</p><button class="btn" data-act="auth-sair">Entrar com outra conta</button>`;
  else if (m==="esqueci") corpo = `<h2>Recuperar senha</h2><p class="small muted" style="margin:6px 0 18px">Informe seu e-mail. Enviaremos um link para criar uma nova senha.</p>
     <form id="authReset" class="stack"><div class="field"><label for="auEmail">E-mail</label><input id="auEmail" type="email" required autocomplete="email"></div>${msg}${btn("Enviar link")}</form>
     <button class="btn ghost sm" data-act="auth-modo" data-v="entrar" style="margin-top:12px">${ico("back",14)} Voltar para o login</button>`;
  else corpo = `<h2>${m==="criar"?"Criar conta":"Entrar"}</h2><p class="small muted" style="margin:6px 0 16px">${m==="criar"?"Use o e-mail em que você recebeu o convite da consultoria.":"Acesse a plataforma da sua consultoria."}</p>
     <div class="seg" style="margin-bottom:18px">${[["entrar","Entrar"],["criar","Criar conta"]].map(([k,l])=>`<button type="button" class="${m===k?"on":""}" data-act="auth-modo" data-v="${k}">${l}</button>`).join("")}</div>
     <form id="authForm" class="stack">${m==="criar"?`<div class="field"><label for="auNome">Nome</label><input id="auNome" type="text" required autocomplete="name"></div>`:""}
      <div class="field"><label for="auEmail">E-mail</label><input id="auEmail" type="email" required autocomplete="email"></div>
      <div class="field"><label for="auSenha">Senha</label><input id="auSenha" type="password" required minlength="${m==="criar"?8:6}" autocomplete="${m==="criar"?"new-password":"current-password"}"></div>
      ${msg}${btn(m==="criar"?"Criar conta":"Entrar")}</form>
     ${m==="entrar"?`<button class="btn ghost sm" data-act="auth-modo" data-v="esqueci" style="margin-top:12px">Esqueci minha senha</button>`:""}`;
  return `<div class="auth-wrap"><aside class="auth-side"><div class="row nowrap" style="gap:12px"><span class="auth-logo">C</span><div><b style="font-size:20px">Nexus<span style="color:#9cb9ff">Consulting</span></b><div class="xs" style="opacity:.8">Plataforma de consultoria de RH</div></div></div>
    <div><h1 class="auth-h1">Diagnósticos, pessoas e resultados em um só lugar.</h1><p style="opacity:.85;line-height:1.6;margin-top:12px">Clientes, contratos, projetos, diagnósticos organizacionais, avaliações e conformidade NR-01 com dados seguros por consultoria.</p></div>
    <p class="xs" style="opacity:.7">Seus dados são protegidos e tratados conforme a LGPD.</p></aside>
   <main class="auth-main"><div class="auth-card">${corpo}</div></main></div>`;
}
const authMsg = (msg, tipo) => { const e = $("#auEmail"), n = $("#auNome"), ev = e ? e.value : "", nv = n ? n.value : ""; AUTH.msg = msg; AUTH.tipo = tipo || "erro"; AUTH.ocupado = false; render(true); const e2 = $("#auEmail"), n2 = $("#auNome"); if (e2) e2.value = ev; if (n2) n2.value = nv; };
const traduzErro = e => { const t = (e && e.message) || String(e);
  return /Invalid login/i.test(t) ? "E-mail ou senha inválidos." : /Email not confirmed|confirm/i.test(t) ? "Confirme seu e-mail pelo link que enviamos antes de entrar."
    : /already registered|already been registered/i.test(t) ? "Este e-mail já tem conta. Use Entrar ou recupere a senha." : /rate limit|security purposes/i.test(t) ? "Muitas tentativas. Aguarde um minuto e tente novamente."
    : /Password should/i.test(t) ? "A senha precisa ter pelo menos 8 caracteres." : /Failed to fetch|NetworkError/i.test(t) ? "Sem conexão com o servidor. Verifique sua internet e tente novamente." : t; };

document.addEventListener("submit", async ev => {
  const f = ev.target; if (!["authForm","authReset","authNova"].includes(f.id)) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  if (!SB.client) return;
  const val = id => { const el = $("#"+id); return el ? el.value : ""; };
  const email = val("auEmail").trim(), senha = val("auSenha"), nome = val("auNome").trim(), nova = val("auNova"), nova2 = val("auNova2");
  AUTH.ocupado = true; AUTH.msg = ""; render(true);
  const refill = () => { const e = $("#auEmail"); if (e) e.value = email; const n = $("#auNome"); if (n) n.value = nome; };
  try {
    if (f.id==="authReset"){
      const {error} = await SB.client.auth.resetPasswordForEmail(email, {redirectTo:location.origin + location.pathname});
      if (error) throw error; return authMsg("Se o e-mail estiver cadastrado, você receberá o link em instantes.", "ok");
    }
    if (f.id==="authNova"){
      const a = nova, b = nova2; if (a.length < 8) return authMsg("A senha precisa ter pelo menos 8 caracteres.");
      if (a !== b) return authMsg("As senhas não conferem.");
      const {error} = await SB.client.auth.updateUser({password:a, data:{trocar_senha:false}}); if (error) throw error; AUTH.senhaTrocada = true;
      AUTH.recuperacao = false; AUTH.ocupado = false; toast("Senha alterada"); const {data} = await SB.client.auth.getSession(); if (data.session) await sbOnLogin(data.session); render(); return;
    }
    if (AUTH.modo==="criar"){
      if (senha.length < 8) return authMsg("A senha precisa ter pelo menos 8 caracteres.");
      const {data, error} = await SB.client.auth.signUp({email, password:senha, options:{emailRedirectTo:location.origin + location.pathname, data:{nome}}});
      if (error) throw error;
      if (!data.session){ AUTH.modo = "entrar"; return authMsg("Conta criada. Confirme o e-mail que enviamos para " + email + " e depois entre.", "ok"); }
      await sbOnLogin(data.session);
    } else {
      const {data, error} = await SB.client.auth.signInWithPassword({email, password:senha});
      if (error) throw error;
      AUTH.msg = "Carregando seus dados…"; AUTH.tipo = "info"; render(true);
      await sbOnLogin(data.session);
    }
    AUTH.ocupado = false; AUTH.msg = ""; if (!SB.ok) render(true); else { if (/^pub-/.test(rota())) return; render(); }
  } catch(e){ authMsg(traduzErro(e)); refill(); }
}, true);

async function sair(){
  try { if (SB.client) await SB.client.auth.signOut(); } catch(e){}
  SB.ok = false; SB.session = null; SB.ctx = null;
  if (typeof DB!=="undefined" && DB.clearCache) DB.clearCache();
  try { ["ca_hrhub_v2","nx_tours","hub_theme","hub_sb"].forEach(k=>localStorage.removeItem(k)); } catch(e){}
  if (EXIGE_LOGIN){ location.hash = ""; location.reload(); }
  else { toast("Sessão encerrada"); render(true); }
}
Object.assign(HANDLERS, {
  "auth-modo": el => { AUTH.modo = el.dataset.v; AUTH.msg = ""; render(true); setTimeout(()=>{ const i = $("#auNome") || $("#auEmail"); i && i.focus(); }, 30); },
  "auth-sair": () => sair(),
  sair: () => { openDD = null; sair(); },
  "sb-sair": () => sair(),
});

/* administrador global: troca de empresa */
async function carregarEmpresasAdmin(){
  if (!SB.ok || !SB.client || !(SB.ctx && SB.ctx.admin_global)) return [];
  try {
    const {data, error} = await SB.client.rpc("admin_list_tenants");
    if (!error && Array.isArray(data)){ SB.empresas = data; return data; }
  } catch(e){}
  return SB.empresas || [];
}
async function admEmpresas(){
  if (typeof ehAdminGlobal==="function" && !ehAdminGlobal()){ toast("Acesso restrito ao administrador global."); return; }
  modal(`<div class="row between"><h2>Empresas da plataforma</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin-top:8px">Carregando…</p>`, true);
  const {data, error} = await SB.client.rpc("admin_list_tenants");
  if (error){ modal(`<div class="row between"><h2>Empresas da plataforma</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small" style="color:var(--crit);margin-top:8px">${esc(error.message)}</p>`, true); return; }
  SB.empresas = data || [];
  const atual = SB.ctx && SB.ctx.tenant_id;
  modal(`<div class="row between"><h2>Empresas da plataforma</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <p class="small muted" style="margin:6px 0 14px">Como administrador global, você pode alternar sua visão para qualquer consultoria como administrador dela. Você vê apenas os clientes e dados da empresa selecionada.</p>
   ${tbl(["Empresa",">Usuários",">Clientes",""], (data||[]).map(t=>`<tr><td class="b">${esc(t.nome)}${t.id===atual?' <span class="pill p-ok">atual</span>':""}</td><td class="r num">${t.usuarios}</td><td class="r num">${t.clientes}</td><td class="r">${t.id===atual?"":`<button class="btn sm primary" data-act="adm-entrar" data-id="${t.id}">Entrar</button>`}</td></tr>`), {empty:"Nenhuma empresa cadastrada."})}`, true);
}
async function admEntrar(id){
  if (typeof ehAdminGlobal==="function" && !ehAdminGlobal()){ toast("Acesso restrito ao administrador global."); return; }
  if (!id || (SB.ctx && SB.ctx.tenant_id === id)) return;
  SB.switching = true;
  clearTimeout(SB.pushT); SB.pushT = null; SB.pend = false;
  if (typeof saveT !== "undefined"){ clearTimeout(saveT); saveT = null; }
  let tries = 0;
  while (SB.pushing && tries < 25){ await new Promise(r => setTimeout(r, 100)); tries++; }
  const {error} = await SB.client.rpc("admin_switch_tenant", {p_tenant:id});
  if (error){ SB.switching = false; toast(error.message); return; }
  if (typeof DB!=="undefined" && DB.clearCache) DB.clearCache();
  if (typeof UX!=="undefined") UX.prevPes = "";
  if (typeof JN!=="undefined") JN.lista = null;
  if (typeof AP_STATE!=="undefined") AP_STATE.acessos = null;
  try { ["ca_hrhub_v2"].forEach(k=>localStorage.removeItem(k)); } catch(e){}
  location.hash = "painel"; location.reload();
}
const _sbPullApp = sbPull;
sbPull = async function(){
  return _sbPullApp();
  const {data, error} = await SB.client.rpc("get_workspace_state"); if (error) throw error;
  if (data && data.state && data.state.v===2){ const perfil = S.perfil, tenant = S.tenant; S = data.state; S.perfil = perfil; S.tenant = tenant; ensureStudio(); persistLocal(); SB.last = new Date(data.updated_at); return; }
  const perfil = S.perfil, tenant = S.tenant, owner = S.owner;
  S = typeof workspaceVazio==="function" ? workspaceVazio() : S;
  S.perfil = perfil; S.tenant = tenant; S.owner = owner;
  persistLocal();
  toast("Empresa pronta para uso: workspace iniciado limpo.");
};
Object.assign(HANDLERS, {
  "adm-empresas": () => { openDD = null; renderTop(); admEmpresas(); },
  "adm-entrar": el => admEntrar(el.dataset.id),
});
document.addEventListener("change", ev => {
  if (ev.target && ev.target.id === "userTenantSel" && ev.target.value){
    openDD = null;
    admEntrar(ev.target.value);
  }
});

/* sessão: a tela de login só some depois que o contexto da consultoria carrega */
const _sbOnLoginApp = sbOnLogin;
sbOnLogin = async function(session){
  if (session && session.user && S && S.owner && S.owner !== session.user.id){   // outro usuário neste navegador: começa limpo
    location.reload(); return;
  }
  await _sbOnLoginApp(session);
  if (SB.ok && session && session.user){ S.owner = session.user.id; persistLocal(); }
  if (SB.ok && SB.ctx && SB.ctx.admin_global){ carregarEmpresasAdmin().then(()=>{ if (openDD==="user") renderTop(); }); }
  AUTH.pronto = true; render(true);
};
function authInit(){
  if (!EXIGE_LOGIN || !SB.client) AUTH.pronto = true;
}

(function(){ const st = document.createElement("style"); st.textContent = `
body.authmode>*:not(#authView):not(#modalBg):not(#toast):not(script):not(style){display:none!important}
body:not(.authmode) #authView{display:none}
.auth-wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:100vh}
.auth-side{display:flex;flex-direction:column;justify-content:space-between;gap:28px;padding:48px;background:linear-gradient(150deg,#465fff 0%,#2a31d8 60%,#1d2785 100%);color:#fff}
.auth-logo{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#fff;color:#465fff;font-weight:800;font-size:20px}
.auth-h1{font-size:34px;line-height:1.2;font-weight:700;max-width:460px;color:#fff!important}
.auth-main{display:grid;place-items:center;padding:32px 20px;background:var(--surface,#fff)}
.auth-card{width:100%;max-width:400px}
.auth-card h2{font-size:26px;font-weight:700}
.auth-btn{width:100%;justify-content:center;height:46px;margin-top:6px}
@media(max-width:860px){.auth-wrap{grid-template-columns:1fr}.auth-side{padding:28px 22px;gap:14px}.auth-side>div:nth-child(2) p,.auth-side>p{display:none}.auth-h1{font-size:22px}}
`; document.head.appendChild(st); })();
