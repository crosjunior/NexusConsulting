/* =====================================================================
   PLATAFORMA · gestão de usuários de todas as empresas (admin global)
   ===================================================================== */
const PERFIS_DB = [["dono","Dono"],["consultor","Consultor"],["analista","Analista"],["gestor","Gestor"],["rh_cliente","RH Cliente"],["respondente","Respondente"]];
const perfilNome = k => (PERFIS_DB.find(p=>p[0]===k)||[0,k||"—"])[1];
const PLAT = {d:null, carregando:false, erro:"", emp:"", q:""};
const ehAdminGlobal = () => !!(typeof SB!=="undefined" && SB.ok && SB.ctx && SB.ctx.admin_global);

async function admApi(acao, corpo){
  const {data} = await SB.client.auth.getSession();
  const tok = data && data.session && data.session.access_token;
  if (!tok) throw new Error("Sessão expirada. Entre novamente.");
  const r = await fetch(SB_URL + "/functions/v1/nx-admin-users", {method:"POST", headers:{"Content-Type":"application/json", apikey:SB_KEY, Authorization:"Bearer " + tok}, body:JSON.stringify({acao, redirect:location.origin + location.pathname, ...(corpo||{})})});
  let j = {}; try { j = await r.json(); } catch(e){}
  if (!r.ok || j.error) throw new Error(j.error || ("Erro " + r.status));
  return j;
}
async function platCarregar(){
  PLAT.carregando = true; PLAT.erro = ""; if (rota()==="plataforma") render(true);
  try { PLAT.d = await admApi("listar"); } catch(e){ PLAT.erro = e.message; }
  PLAT.carregando = false; if (rota()==="plataforma") render(true);
}
function vPlataforma(){
  if (!ehAdminGlobal()) return sem403("plataforma");
  if (!PLAT.d && !PLAT.carregando && !PLAT.erro) setTimeout(platCarregar, 0);
  const d = PLAT.d || {usuarios:[], empresas:[], convites:[]};
  const q = PLAT.q.trim().toLowerCase();
  const L = d.usuarios.filter(u => (!PLAT.emp || u.tenant_id===PLAT.emp) && (!q || (u.nome+" "+u.email+" "+u.empresa).toLowerCase().includes(q)));
  const st = u => !u.perfil ? '<span class="pill p-warn">Sem empresa</span>' : !u.ativo ? '<span class="pill p-mut">Inativo</span>' : !u.confirmado ? '<span class="pill p-warn">E-mail não confirmado</span>' : '<span class="pill p-ok">Ativo</span>';
  return head("Administração","Usuários da plataforma","Como administrador global, você cria, edita e remove usuários de todas as empresas.",
     `<button class="btn" data-act="plat-reload">${ico("back")} Atualizar</button><button class="btn" data-act="adm-empresas">${ico("users")} Trocar de empresa</button><button class="btn primary" data-act="plat-novo">${ico("plus")} Novo usuário</button>`)
  + (PLAT.erro ? `<div class="card flat small" style="border-color:var(--crit);color:var(--crit);margin-bottom:16px">${ico("alert",14)} ${esc(PLAT.erro)}</div>` : "")
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Empresas", d.empresas.length, "na plataforma", "users")}${kpi("Usuários", d.usuarios.length, `${d.usuarios.filter(u=>u.ativo).length} ativos`, "users", "ok")}${kpi("Convites pendentes", d.convites.length, "aguardando cadastro", "send", d.convites.length?"warn":"")}${kpi("Admins globais", d.usuarios.filter(u=>u.admin_global).length, "acesso a todas as empresas", "shield", "acc")}</div>
  <div class="card" style="margin-bottom:16px;padding:14px 16px"><div class="row" style="gap:10px"><input id="platQ" type="search" placeholder="Buscar por nome, e-mail ou empresa" value="${esc(PLAT.q)}" style="max-width:360px">
   <select id="platEmp" style="max-width:280px"><option value="">Todas as empresas</option>${d.empresas.map(e=>`<option value="${e.id}" ${PLAT.emp===e.id?"selected":""}>${esc(e.nome)}</option>`).join("")}</select>${PLAT.carregando?'<span class="xs muted">Carregando…</span>':""}</div></div>`
  + tbl(["Usuário","Empresa","Perfil","Status","Último acesso",""], L.map(u=>`<tr><td><b>${esc(u.nome||"—")}</b>${u.admin_global?' <span class="pill p-acc">admin global</span>':""}${u.eu?' <span class="xs muted">(você)</span>':""}<div class="xs muted">${esc(u.email)}</div></td>
     <td class="small">${esc(u.empresa||"—")}</td><td><span class="pill p-g">${esc(perfilNome(u.perfil))}</span></td><td>${st(u)}</td><td class="small nowrap">${u.ultimo_acesso?new Date(u.ultimo_acesso).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):"nunca"}</td>
     <td class="r nowrap"><button class="btn sm" data-act="plat-editar" data-id="${u.id}">${ico("edit",14)} Editar</button>${u.eu?"":`<button class="btn sm ghost" data-act="plat-senha" data-id="${u.id}" title="Enviar redefinição de senha">${ico("lock",14)}</button><button class="btn sm ghost" data-act="plat-rm" data-id="${u.id}" aria-label="Remover usuário">${ico("trash",14)}</button>`}</td></tr>`), {empty:PLAT.carregando?"Carregando usuários…":"Nenhum usuário encontrado."})
  + (d.convites.length ? `<h3 style="margin:24px 0 12px">Convites pendentes</h3>` + tbl(["E-mail","Empresa","Perfil","Criado em"], d.convites.map(c=>`<tr><td class="small">${esc(c.email)}</td><td class="small">${esc(c.empresa)}</td><td><span class="pill p-g">${esc(perfilNome(c.perfil))}</span></td><td class="small">${fd(c.created_at)}</td></tr>`)) : "");
}
function platUsuario(id){ return ((PLAT.d||{}).usuarios||[]).find(u=>u.id===id); }
const empOpts = sel => ((PLAT.d||{}).empresas||[]).map(e=>`<option value="${e.id}" ${sel===e.id?"selected":""}>${esc(e.nome)}</option>`).join("");
const perfOpts = sel => PERFIS_DB.map(([k,l])=>`<option value="${k}" ${sel===k?"selected":""}>${l}</option>`).join("");
function platNovo(){
  FORM_CB = async () => {
    const nome = $("#pn_nome").value.trim(), email = $("#pn_email").value.trim().toLowerCase(), empSel = $("#pn_emp").value, nova = ($("#pn_nova")||{}).value || "";
    const modo = ($('input[name="pn_modo"]:checked')||{}).value, senha = $("#pn_senha").value;
    if (!nome || !email){ toast("Preencha nome e e-mail"); return; }
    if (empSel==="__nova" && !nova.trim()){ toast("Informe o nome da nova empresa"); return; }
    if (!empSel){ toast("Escolha a empresa"); return; }
    if (modo==="senha" && senha.length < 6){ toast("A senha precisa ter pelo menos 6 caracteres"); return; }
    const b = $("#genForm button[type=submit]"); b.disabled = true; b.textContent = "Criando…";
    try {
      const r = await admApi("criar", {nome, email, perfil:$("#pn_perfil").value, tenant_id:empSel==="__nova"?"":empSel, nova_empresa:empSel==="__nova"?nova.trim():"", senha:modo==="senha"?senha:"", trocar_senha:$("#pn_trocar").checked});
      closeModal(); toast(r.convite_enviado ? "Convite enviado para " + email : "Usuário criado: " + email); PLAT.d = null; platCarregar();
    } catch(e){ b.disabled = false; b.textContent = "Criar usuário"; toast(e.message); }
  };
  modal(`<div class="row between"><h2>Novo usuário</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <form id="genForm" class="stack"><div class="fgrid">
    <div class="field"><label for="pn_nome">Nome *</label><input id="pn_nome" type="text" required></div>
    <div class="field"><label for="pn_email">E-mail *</label><input id="pn_email" type="email" required></div>
    <div class="field"><label for="pn_emp">Empresa *</label><select id="pn_emp" data-plat="emp"><option value="">Selecione</option>${empOpts(SB.ctx&&SB.ctx.tenant_id)}<option value="__nova">+ Nova empresa…</option></select></div>
    <div class="field"><label for="pn_perfil">Perfil</label><select id="pn_perfil">${perfOpts("dono")}</select></div>
    <div class="field full" id="pn_novaBox" style="display:none"><label for="pn_nova">Nome da nova empresa *</label><input id="pn_nova" type="text" placeholder="Ex.: Camila Dias Consultoria"></div>
    <div class="field full"><label>Acesso</label>
     <label class="row nowrap small" style="gap:10px"><input type="radio" name="pn_modo" value="senha" checked data-plat="modo"> Definir senha inicial</label>
     <label class="row nowrap small" style="gap:10px;margin-top:6px"><input type="radio" name="pn_modo" value="convite" data-plat="modo"> Enviar convite por e-mail (a pessoa cria a senha)</label></div>
    <div class="field" id="pn_senhaBox"><label for="pn_senha">Senha inicial</label><input id="pn_senha" type="text" autocomplete="off" minlength="6"></div>
    <div class="field" id="pn_trocarBox"><label>&nbsp;</label><label class="row nowrap small" style="gap:10px"><span class="sw"><input type="checkbox" id="pn_trocar" checked><span></span></span> Pedir nova senha no primeiro acesso</label></div></div>
    <div class="row between"><span class="xs muted">A conta é criada já confirmada e entra direto na empresa escolhida.</span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Criar usuário</button></div></div></form>`, true);
}
function platEditar(u){
  FORM_CB = async () => {
    const senha = $("#pe_senha").value;
    if (senha && senha.length < 6){ toast("A senha precisa ter pelo menos 6 caracteres"); return; }
    const b = $("#genForm button[type=submit]"); b.disabled = true; b.textContent = "Salvando…";
    try {
      await admApi("editar", {user_id:u.id, nome:$("#pe_nome").value.trim(), perfil:$("#pe_perfil").value, tenant_id:$("#pe_emp").value, ativo:$("#pe_ativo").checked, senha:senha||undefined});
      closeModal(); toast("Usuário atualizado"); PLAT.d = null; await platCarregar();
      if (u.eu){ toast("Seu perfil mudou: recarregando"); setTimeout(()=>location.reload(), 800); }
    } catch(e){ b.disabled = false; b.textContent = "Salvar"; toast(e.message); }
  };
  modal(`<div class="row between"><h2>Editar usuário</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin:4px 0 12px">${esc(u.email)}</p>
   <form id="genForm" class="stack"><div class="fgrid">
    <div class="field full"><label for="pe_nome">Nome</label><input id="pe_nome" type="text" value="${esc(u.nome)}"></div>
    <div class="field"><label for="pe_emp">Empresa</label><select id="pe_emp"><option value="">Selecione</option>${empOpts(u.tenant_id)}</select></div>
    <div class="field"><label for="pe_perfil">Perfil</label><select id="pe_perfil">${perfOpts(u.perfil||"consultor")}</select></div>
    <div class="field"><label for="pe_senha">Nova senha <span class="muted">(opcional)</span></label><input id="pe_senha" type="text" autocomplete="off" placeholder="Deixe em branco para manter"></div>
    <div class="field"><label>&nbsp;</label><label class="row nowrap small" style="gap:10px"><span class="sw"><input type="checkbox" id="pe_ativo" ${u.ativo!==false?"checked":""} ${u.eu?"disabled":""}><span></span></span> Acesso ativo</label></div></div>
    <p class="xs muted">Ao definir nova senha, a pessoa será solicitada a trocá-la no próximo acesso.</p>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></div></form>`, true);
}
let PLAT_RM = null;
Object.assign(HANDLERS, {
  "plat-reload": () => { PLAT.d = null; platCarregar(); },
  "plat-novo": () => { if (!PLAT.d){ toast("Aguarde carregar a lista"); return; } platNovo(); },
  "plat-editar": el => { const u = platUsuario(el.dataset.id); if (u) platEditar(u); },
  "plat-rm": el => { const u = platUsuario(el.dataset.id); if (!u) return; PLAT_RM = u; confirmar("Remover usuário?", `<b>${esc(u.nome||u.email)}</b> (${esc(u.email)}) perde o acesso e a conta é excluída. Os registros de auditoria são mantidos. Esta ação não pode ser desfeita.`, "plat-rm-ok", "", "Remover"); },
  "plat-rm-ok": async () => { const u = PLAT_RM; closeModal(); try { await admApi("remover", {user_id:u.id}); toast("Usuário removido"); PLAT.d = null; platCarregar(); } catch(e){ toast(e.message); } },
  "plat-senha": async el => { const u = platUsuario(el.dataset.id); if (!u) return; try { await admApi("redefinir_senha", {user_id:u.id}); toast("Link de redefinição enviado para " + u.email); } catch(e){ toast(e.message); } },
});
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.id==="platEmp"){ PLAT.emp = t.value; render(true); }
  if (t.dataset && t.dataset.plat==="emp"){ const b = $("#pn_novaBox"); if (b) b.style.display = t.value==="__nova" ? "" : "none"; if (t.value==="__nova") setTimeout(()=>$("#pn_nova").focus(), 20); }
  if (t.dataset && t.dataset.plat==="modo"){ const s = t.value==="senha"; ["#pn_senhaBox","#pn_trocarBox"].forEach(x=>{ const b = $(x); if (b) b.style.display = s ? "" : "none"; }); }
});
const _debPlatQ = debounce(() => { const el = $("#platQ"); const pos = el ? el.selectionStart : 0; render(true); const n = $("#platQ"); if (n){ n.focus(); n.setSelectionRange(pos,pos); } }, 180);
document.addEventListener("input", ev => { if (ev.target.id==="platQ"){ PLAT.q = ev.target.value; _debPlatQ(); } });

/* rota e menu (só aparece para o admin global) */
ROUTES.plataforma = vPlataforma;
(MENU.flatMap(([g,items])=>items).find(it=>it.n==="Admin")||{sub:[]}).sub.unshift(["plataforma","Usuários da plataforma"]);
const _podeVerApp = podeVer;
podeVer = r => (r==="plataforma" || r==="banco") ? ehAdminGlobal() : _podeVerApp(r);

/* primeiro acesso com senha definida pelo admin: pedir nova senha */
const _sbOnLoginAuth = sbOnLogin;
sbOnLogin = async function(session){
  await _sbOnLoginAuth(session);
  const u = session && session.user;
  if (EXIGE_LOGIN && SB.ok && !AUTH.senhaTrocada && u && u.user_metadata && u.user_metadata.trocar_senha){ AUTH.recuperacao = true; AUTH.msg = "Por segurança, defina uma senha pessoal para continuar."; AUTH.tipo = "info"; render(); }
};
