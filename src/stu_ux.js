/* ================= UX SIMPLIFICADA (dez/2026 · sugestões da Camila) =================
   1. Cadastros e seleções em painel lateral à direita (drawer), com "Voltar" entre painéis
      e botão Voltar do navegador/celular fechando o painel.
   2. Botão "Voltar" nas páginas de detalhe.
   3. Menu lateral com um item por área; as páginas da área viram abas no topo.
   4. Cliente 360 em página única (seções recolhíveis) + lista de clientes ao lado.
   5. Carteira de clientes em visão geral única.
   6. Contrato sinaliza (não bloqueia), campanha sem cliente, convites por e-mail/WhatsApp,
      indicadores do diagnóstico, "Minhas pesquisas" real, avaliação respondível e 9 Box pela calibragem.
*/
const UX = {stack:[], cur:"", wide:false, drawer:false, restorable:false, next:null, hist:false, popIgnore:false,
  nav:[], open:{}, cliView:"tabela", railQ:"", prevPes:""};

/* ---------- estilos ---------- */
(function(){
  const st = document.createElement("style");
  st.textContent = `
.modal-bg.drawer{justify-content:flex-end;align-items:stretch;padding:0;background:rgba(16,24,40,.38);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
.modal-bg.drawer .modal{max-width:560px;height:100vh;max-height:100vh;border-radius:22px 0 0 22px;animation:uxslide .26s cubic-bezier(.2,.8,.2,1);box-shadow:-12px 0 40px rgba(16,24,40,.18)}
.modal-bg.drawer .modal.wide{max-width:780px}
@keyframes uxslide{from{transform:translateX(48px);opacity:.3}to{transform:none;opacity:1}}
@media (max-width:767px){.modal-bg.drawer{align-items:flex-end}.modal-bg.drawer .modal{max-width:100%;height:94vh;border-radius:22px 22px 0 0;animation:pop .26s ease}}
.ux-modal-top{display:flex;align-items:center;gap:8px;margin:-6px 0 2px}
.ux-back{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--accent,#465fff);background:none;border:0;cursor:pointer;padding:6px 8px;border-radius:8px}
.ux-back:hover{background:color-mix(in srgb,var(--accent,#465fff) 10%,transparent)}
.ux-pageback{margin:-4px 0 10px}
.ux-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 18px;padding:4px;border-radius:12px;background:color-mix(in srgb,var(--line,#e4e7ec) 45%,transparent);width:max-content;max-width:100%;overflow-x:auto}
.ux-tabs a{padding:8px 14px;border-radius:9px;font-size:14px;font-weight:500;color:inherit;text-decoration:none;white-space:nowrap;opacity:.75}
.ux-tabs a.on{background:var(--card,#fff);opacity:1;box-shadow:0 1px 3px rgba(16,24,40,.12);font-weight:600}
html.dark .ux-tabs a.on{background:#1d2939}
.ux-360{display:grid;grid-template-columns:1fr;gap:20px;align-items:start}
@media (min-width:1280px){.ux-360{grid-template-columns:250px minmax(0,1fr)}}
.ux-rail{display:none;position:sticky;top:90px;max-height:calc(100vh - 110px);overflow:auto;padding:12px}
@media (min-width:1280px){.ux-rail{display:block}}
.ux-rail a{display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;text-decoration:none;color:inherit;font-size:14px}
.ux-rail a:hover{background:color-mix(in srgb,var(--line,#e4e7ec) 50%,transparent)}
.ux-rail a.on{background:color-mix(in srgb,var(--accent,#465fff) 12%,transparent);font-weight:600}
.ux-rail .dot{width:8px;height:8px;border-radius:50%;flex:none}
.ux-secnav{position:sticky;top:72px;z-index:5;display:flex;gap:6px;overflow-x:auto;padding:8px 0 10px;margin-bottom:6px;background:var(--bg,#f9fafb)}
html.dark .ux-secnav{background:#0c111d}
.ux-secnav button{border:1px solid var(--line,#e4e7ec);background:var(--card,#fff);border-radius:999px;padding:6px 12px;font-size:13px;white-space:nowrap;cursor:pointer;color:inherit}
html.dark .ux-secnav button{background:#101828;border-color:#1d2939}
.ux-sec{margin-bottom:14px;padding:0!important;scroll-margin-top:130px}
.ux-sec>details>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 20px}
.ux-sec>details>summary::-webkit-details-marker{display:none}
.ux-sec>details>summary h3{margin:0;font-size:17px}
.ux-sec>details>summary .chev{transition:transform .2s;opacity:.6}
.ux-sec>details[open]>summary .chev{transform:rotate(90deg)}
.ux-sec>details>.ux-body{padding:0 20px 20px}
.ux-sec .ux-cnt{font-size:12px;font-weight:600;padding:2px 9px;border-radius:999px;background:color-mix(in srgb,var(--line,#e4e7ec) 70%,transparent)}
.ux-servs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.ux-serv{border:1px solid var(--line,#e4e7ec);border-radius:12px;padding:12px}
.ux-scale{display:flex;gap:6px;flex-wrap:wrap}
.ux-scale label{flex:1;min-width:64px;text-align:center;border:1px solid var(--line,#e4e7ec);border-radius:10px;padding:8px 4px;cursor:pointer;font-size:12px}
.ux-scale input{display:none}
.ux-scale label:has(input:checked){border-color:var(--accent,#465fff);background:color-mix(in srgb,var(--accent,#465fff) 12%,transparent);font-weight:700}
.ux-syncwarn{position:sticky;top:70px;z-index:6;margin-bottom:12px}
.ux-chk{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--line,#e4e7ec);font-size:14px}
`;
  document.head.appendChild(st);
})();

/* ---------- painel lateral + pilha de "Voltar" ---------- */
const uxEhForm = html => /id="ff_|class="field|<form/.test(html);
const _uxModal = modal, _uxClose = closeModal;
function uxMoldura(html){
  if (!UX.stack.length) return html;
  return `<div class="ux-modal-top"><button type="button" class="ux-back" data-act="ux-voltar">${ico("back",16)} Voltar</button></div>` + html;
}
modal = function(html, wide){
  const bg = $("#modalBg"), aberto = bg.classList.contains("show"), nx = UX.next || {}; UX.next = null;
  if (aberto && UX.cur && UX.restorable && !nx.replace) UX.stack.push({html:UX.cur, wide:UX.wide, drawer:UX.drawer});
  else if (!aberto || !nx.keepStack) { if (!nx.replace) UX.stack = []; }
  UX.cur = html; UX.wide = !!wide; UX.restorable = !!nx.restorable;
  UX.drawer = nx.drawer != null ? nx.drawer : uxEhForm(html);
  _uxModal(uxMoldura(html), wide);
  bg.classList.toggle("drawer", UX.drawer);
  if (!aberto && !UX.hist){ try { history.pushState({nxModal:1}, ""); UX.hist = true; } catch(e){} }
};
function uxDrawer(html, wide){ UX.next = {restorable:true, drawer:true}; modal(html, wide); }
function uxCabecalho(t, sub){ return `<div class="row between nowrap" style="gap:10px;align-items:flex-start"><div><h2>${t}</h2>${sub?`<p class="xs muted" style="margin-top:4px">${sub}</p>`:""}</div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>`; }
function uxFecharBase(){ UX.stack = []; UX.cur = ""; UX.restorable = false; _uxClose(); $("#modalBg").classList.remove("drawer"); }
closeModal = function(){
  const estava = $("#modalBg").classList.contains("show");
  uxFecharBase();
  if (estava && UX.hist){ UX.hist = false; try { history.replaceState({nxDead:1}, ""); } catch(e){} }
};
function uxFecharUsuario(){
  if (UX.stack.length) return uxVoltar();
  const h = UX.hist; uxFecharBase();
  if (h){ UX.hist = false; UX.popIgnore = true; history.back(); }
}
function uxVoltar(){
  const prev = UX.stack.pop(); if (!prev){ uxFecharUsuario(); return; }
  UX.next = {restorable:true, drawer:prev.drawer, replace:true, keepStack:true};
  modal(prev.html, prev.wide);
}
window.addEventListener("popstate", () => {
  if (UX.popIgnore){ UX.popIgnore = false; return; }
  const bg = $("#modalBg");
  if (bg.classList.contains("show") && UX.hist){
    UX.hist = false;
    if (UX.stack.length){ uxVoltar(); try { history.pushState({nxModal:1}, ""); UX.hist = true; } catch(e){} }
    else uxFecharBase();
    return;
  }
  if (history.state && history.state.nxDead) history.back();
});
$("#modalBg").addEventListener("mousedown", e => { if (e.target.id==="modalBg"){ e.stopImmediatePropagation(); uxFecharUsuario(); } }, true);
window.addEventListener("keydown", e => { if (e.key==="Escape" && $("#modalBg").classList.contains("show")){ e.stopImmediatePropagation(); uxFecharUsuario(); } }, true);

/* ---------- navegação: menu por área + abas + voltar ---------- */
const uxGrupos = () => menuVisivel().flatMap(([g,items]) => items.filter(it=>it.sub && it.sub.length));
const _uxRenderNav = renderNav;
renderNav = function(r){
  if (S.perfil==="Respondente" || S.perfil==="RH Cliente") return _uxRenderNav(r);
  const orig = menuVisivel;
  menuVisivel = () => orig().map(([g,items]) => [g, items.map(it => it.sub ? {n:it.n, i:it.i, r:it.sub[0][0], badge:it.badge} : it)]);
  try { _uxRenderNav(r); } finally { menuVisivel = orig; }
  const cur = curRoute(r);
  uxGrupos().forEach(it => {
    const a = document.querySelector(`#sidebar a[href="#${it.sub[0][0]}"]`); if (!a) return;
    const on = it.sub.some(s=>s[0]===cur);
    a.classList.toggle("menu-item-active", on); a.classList.toggle("menu-item-inactive", !on);
    const sp = a.querySelector("span"); if (sp){ sp.classList.toggle("menu-item-icon-active", on); sp.classList.toggle("menu-item-icon-inactive", !on); }
  });
};
UX.nav = [rota()];
window.addEventListener("hashchange", () => { const r = rota(); if (UX.nav[UX.nav.length-1] !== r) UX.nav.push(r); if (UX.nav.length > 40) UX.nav.shift(); });
const UX_PAI = {cliente:"clientes", contrato:"contratos", projeto:"projetos", servico:"catalogo", diag:"diagnosticos", ciclo:"avaliacoes", aval:"avaliacoes", camp:"campanhas", res:"resultados", form:"biblioteca", trilha:"trilhas", respub:"resultados"};
function uxPosRender(){
  if (document.body.classList.contains("authmode") || document.body.classList.contains("pubmode")) return;
  const v = $("#view"); if (!v) return;
  const r = rota(), b = r.split("-")[0], cur = curRoute(r);
  // aviso de falha de gravação na nuvem
  if (typeof SB!=="undefined" && SB.erro && /Falha ao gravar/.test(SB.erro)){
    v.insertAdjacentHTML("afterbegin", `<div class="banner warn ux-syncwarn"><span><b>Não foi possível salvar na nuvem.</b> Suas alterações estão guardadas neste navegador e serão enviadas assim que a conexão voltar. <span class="xs muted">(${esc(SB.erro.slice(0,140))})</span></span></div>`);
  }
  if (S.perfil==="Respondente" || S.perfil==="RH Cliente") return;
  // abas da área
  const g = uxGrupos().find(it => it.sub.length > 1 && it.sub.some(s=>s[0]===cur));
  if (g && r === cur){
    v.insertAdjacentHTML("afterbegin", `<nav class="ux-tabs" aria-label="${esc(g.n)}">${g.sub.map(([k,l])=>`<a href="#${k}" class="${k===cur?"on":""}">${esc(l)}</a>`).join("")}</nav>`);
  }
  // voltar em páginas de detalhe
  if (r.includes("-") && UX_PAI[b]){
    const col = v.querySelector(".ux-360 > div:last-child");
    const alvo = col ? null : (v.querySelector(".crumbs") || v.querySelector(".page-head"));
    const html = `<div class="ux-pageback"><button type="button" class="ux-back" data-act="ux-pg-voltar" data-p="${UX_PAI[b]}">${ico("back",16)} Voltar</button></div>`;
    if (col) col.insertAdjacentHTML("afterbegin", html); else if (alvo) alvo.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("afterbegin", html);
  }
}
const _uxRender = render;
render = function(keep){ _uxRender(keep); try { uxPosRender(); } catch(e){ console.error(e); } };

/* ---------- utilidades ---------- */
const uxServNome = id => { const s = S.servicos.find(x=>x.id===id||x.dbId===id||x.codigo===id); return s ? s.nome : (typeof servNome==="function" ? servNome(id) : id); };
const uxBloq = () => !!(S.politicas && S.politicas.bloqSemContrato);
const uxPubUrl = f => f && f.link && f.link.slug ? PUB_BASE + "#pub-" + f.link.slug : "";
async function uxToken(){
  if (typeof SB==="undefined" || !SB.client) return null;
  const {data} = await SB.client.auth.getSession(); return data && data.session ? data.session.access_token : null;
}
const uxMeuEmail = () => (typeof SB!=="undefined" && SB.session && SB.session.user && SB.session.user.email || "").toLowerCase();
const uxEhStaffReal = () => typeof SB!=="undefined" && SB.ctx && ["dono","consultor","analista"].includes(String(SB.ctx.perfil||"").toLowerCase());

/* ---------- Cliente 360 em página única ---------- */
const UX_SEC_ABERTA = {geral:1, servicos:1, contratos:1, diag:1, aval:1, projetos:1};
function uxServicosCliente(id){
  const cts = S.contratos.filter(x=>x.cliente===id);
  const itens = []; cts.forEach(ct => (ct.servicos||[]).forEach(s => itens.push({s, ct, vig:contratoVigente(ct)})));
  const vig = cts.some(contratoVigente);
  const atividades = [
    ...S.aplicacoes.filter(a=>a.cliente===id).map(a=>"Diagnóstico: "+formById(a.form).nome),
    ...(S.campanhas||[]).filter(c=>c.cliente===id && c.status==="Ativa").map(c=>"Campanha: "+c.nome),
    ...S.ciclos.filter(c=>c.cliente===id && c.status==="Em andamento").map(c=>"Avaliação: "+c.nome)];
  const aviso = !vig && atividades.length ? `<div class="banner warn" style="margin-bottom:12px"><span><b>Atividades sem contrato vigente.</b> ${uxBloq()?"A política da consultoria bloqueia novas ativações.":"Seguem liberadas e ficam sinalizadas para regularização."} <span class="xs muted">${esc(atividades.slice(0,4).join(" · "))}${atividades.length>4?" …":""}</span></span></div>` : "";
  const cards = itens.length ? `<div class="ux-servs">${itens.map(x=>`<div class="ux-serv"><div class="row between nowrap" style="gap:8px"><b class="small">${esc(uxServNome(x.s))}</b><span class="pill ${x.vig?"p-ok":"p-warn"}">${x.vig?"Vigente":"Fora de vigência"}</span></div><div class="xs muted" style="margin-top:6px">Contrato ${esc(x.ct.numero||"—")} · ${esc(x.ct.status)}${x.ct.fim?" · até "+fd(x.ct.fim):""}</div></div>`).join("")}</div>`
    : `<p class="small muted">Nenhum serviço contratado. Os serviços escolhidos no contrato aparecem aqui automaticamente.</p>`;
  return {html: aviso + cards + `<div class="row" style="margin-top:12px"><button class="btn sm primary" data-act="contrato-novo" data-c="${id}">${ico("plus")} Novo contrato</button></div>`, n: itens.length};
}
function uxRail(id){
  const q = UX.railQ.toLowerCase();
  const L = S.clientes.filter(c => !q || (c.fantasia+" "+(c.razao||"")).toLowerCase().includes(q));
  return `<aside class="card ux-rail" aria-label="Clientes"><input type="search" id="uxRailQ" placeholder="Buscar cliente" value="${esc(UX.railQ)}" style="margin-bottom:8px" aria-label="Buscar cliente">
   <a href="#clientes" style="font-weight:600">${ico("grid",16)} Visão da carteira</a>
   ${L.map(c=>{ const h = saudeCliente(c); return `<a href="#cliente-${c.id}" class="${c.id===id?"on":""}"><span class="dot" style="background:${h.cor}"></span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.fantasia)}</span></a>`; }).join("") || '<p class="xs muted">Nenhum cliente.</p>'}</aside>`;
}
const _uxVCliente = vCliente;
vCliente = function(id){
  const c = CLI(id); if (!c) return _uxVCliente(id);
  const MARK = "<!--NXTABS-->", tb = tabsBar, salvo = tab360; let lista = [], topo = "", secs = [];
  tabsBar = (cur, list) => { lista = list; return MARK; };
  try {
    tab360 = "geral"; const g = _uxVCliente(id); const i = g.indexOf(MARK);
    if (i < 0) return g;
    topo = g.slice(0, i); const corpoGeral = g.slice(i + MARK.length);
    for (const [k,l] of lista){
      let body = corpoGeral;
      if (k !== "geral"){ tab360 = k; const h = _uxVCliente(id); body = h.slice(h.indexOf(MARK) + MARK.length); }
      if (k === "diag") body = body.replace(/data-act="aplicar-form"/g, 'data-act="ux-diag-ind"');
      secs.push([k, l, body]);
    }
  } finally { tabsBar = tb; tab360 = salvo; }
  const cnt = {contatos:S.contatos.filter(x=>x.cliente===id).length, estrutura:S.setores.filter(s=>s.cliente===id).length, pessoas:S.colaboradores.filter(p=>p.cliente===id).length,
    contratos:S.contratos.filter(x=>x.cliente===id).length, projetos:S.projetos.filter(x=>x.cliente===id).length, diag:S.aplicacoes.filter(a=>a.cliente===id).length,
    aval:S.ciclos.filter(x=>x.cliente===id).length, td:S.treinamentos.filter(t=>t.cliente===id).length + S.pdis.filter(p=>p.cliente===id).length};
  const sv = uxServicosCliente(id);
  secs.splice(1, 0, ["servicos", "Serviços contratados", sv.html]); cnt.servicos = sv.n;
  // campanhas do cliente junto dos diagnósticos
  const camps = (S.campanhas||[]).filter(x=>x.cliente===id);
  if (camps.length){ const d = secs.find(s=>s[0]==="diag"); if (d) d[2] += `<h3 style="margin:18px 0 8px">Campanhas de coleta</h3><div class="grid g3">${camps.map(x=>{ const n = x.respostas.filter(r=>r.ok).length; return `<a class="card flat hov" href="#camp-${x.id}" style="text-decoration:none;color:inherit"><div class="row between">${campPill(x.status)}<span class="xs muted">${n}/${x.volume}</span></div><b class="small" style="display:block;margin-top:6px">${esc(x.nome)}</b><div class="xs muted">prazo ${fd(x.prazo)}</div></a>`; }).join("")}</div>`; }
  const aberto = k => (UX.open[id+":"+k] != null ? UX.open[id+":"+k] : UX_SEC_ABERTA[k]);
  const troca = `<select id="uxTrocaCli" style="width:auto;max-width:260px" aria-label="Trocar de cliente">${S.clientes.map(x=>`<option value="${x.id}" ${x.id===id?"selected":""}>${esc(x.fantasia)}</option>`).join("")}</select>`;
  const nav = `<div class="ux-secnav" role="navigation" aria-label="Seções do cliente">${secs.map(([k,l])=>`<button type="button" data-act="ux-sec" data-v="${k}">${esc(l)}${cnt[k]?` · ${cnt[k]}`:""}</button>`).join("")}</div>`;
  const corpo = secs.map(([k,l,body]) => `<section class="card ux-sec" id="uxsec-${k}"><details data-uxsec="${id}:${k}" ${aberto(k)?"open":""}><summary><span class="row nowrap" style="gap:10px"><span class="chev">${ico("arrow",16)}</span><h3>${esc(l)}</h3>${cnt[k]!=null?`<span class="ux-cnt">${cnt[k]}</span>`:""}</span></summary><div class="ux-body">${body}</div></details></section>`).join("");
  return `<div class="ux-360">${uxRail(id)}<div style="min-width:0">${topo.replace('<div class="crumbs"', `<div class="row between" style="margin-bottom:8px;gap:10px"><div class="crumbs"`).replace("</div>", `</div>${troca}</div>`)}${nav}${corpo}</div></div>`;
};
document.addEventListener("toggle", e => { const d = e.target; if (d && d.dataset && d.dataset.uxsec) UX.open[d.dataset.uxsec] = d.open ? 1 : 0; }, true);
document.addEventListener("input", e => { if (e.target && e.target.id==="uxRailQ"){ UX.railQ = e.target.value; const pos = e.target.selectionStart; render(true); const n = $("#uxRailQ"); if (n){ n.focus(); try { n.setSelectionRange(pos,pos); } catch(_){} } } });
document.addEventListener("change", e => { if (e.target && e.target.id==="uxTrocaCli") go("cliente-"+e.target.value); });

/* ---------- carteira em visão geral ---------- */
const _uxVClientes = vClientes;
vClientes = function(){
  const h = _uxVClientes();
  const tog = `<div class="chips" style="margin-bottom:14px"><button class="chip ${UX.cliView==="tabela"?"on":""}" data-act="ux-cliview" data-v="tabela">Visão geral</button><button class="chip ${UX.cliView==="cards"?"on":""}" data-act="ux-cliview" data-v="cards">Cartões</button></div>`;
  const i = h.indexOf('<div class="grid g3">'); if (i < 0) return h;
  if (UX.cliView === "cards") return h.slice(0, i) + tog + h.slice(i);
  const q = (typeof fCli!=="undefined" ? fCli : {q:"",st:"",seg:""});
  const L = S.clientes.filter(c => (!q.q || (c.fantasia+c.razao+c.cnpj+c.cidade).toLowerCase().includes(q.q.toLowerCase())) && (!q.st||c.status===q.st) && (!q.seg||c.segmento===q.seg));
  const ctsV = S.contratos.filter(contratoVigente);
  const kp = `<div class="grid g4" style="margin-bottom:16px">${kpi("Clientes ativos", S.clientes.filter(c=>c.status==="Ativo").length, S.clientes.length+" na carteira","building")}${kpi("Contratos vigentes", ctsV.length, brlK(sum(ctsV,x=>x.valor))+" em carteira","file","g")}${kpi("Coletas ativas", (S.campanhas||[]).filter(c=>c.status==="Ativa").length + S.ciclos.filter(c=>c.status==="Em andamento").length, "campanhas e avaliações","pulse")}${kpi("Sem contrato vigente", S.clientes.filter(c=>c.status==="Ativo" && !S.contratos.some(x=>x.cliente===c.id&&contratoVigente(x))).length, "clientes ativos para regularizar","alert","warn")}</div>`;
  const linhas = L.map(c => { const s = saudeCliente(c), cts = S.contratos.filter(x=>x.cliente===c.id), vig = cts.filter(contratoVigente), servs = [...new Set(cts.flatMap(x=>x.servicos||[]))];
    const prox = vig.map(x=>x.fim).filter(Boolean).sort()[0];
    return `<tr class="click" data-act="go" data-r="cliente-${c.id}"><td><span class="row nowrap">${monoCli(c)}<span><b>${esc(c.fantasia)}</b><div class="xs muted">${esc(c.segmento||"—")}</div></span></span></td>
     <td><span class="row xs b nowrap" style="color:${s.cor}"><span class="sem" style="background:${s.cor};color:${s.cor}"></span>${s.s}</span></td>
     <td class="r num">${vig.length}${cts.length>vig.length?` <span class="xs muted">/ ${cts.length}</span>`:""}</td>
     <td class="small">${servs.slice(0,2).map(x=>`<span class="tag">${esc(uxServNome(x))}</span>`).join(" ")}${servs.length>2?` <span class="xs muted">+${servs.length-2}</span>`:""}${servs.length?"":'<span class="xs muted">—</span>'}</td>
     <td class="r num">${S.aplicacoes.filter(a=>a.cliente===c.id).length}</td>
     <td class="r num">${(S.campanhas||[]).filter(x=>x.cliente===c.id&&x.status==="Ativa").length + S.ciclos.filter(x=>x.cliente===c.id&&x.status==="Em andamento").length}</td>
     <td>${prox?fd(prox):(vig.length?"—":'<span class="pill p-warn">Sem contrato</span>')}</td><td>${ico("arrow")}</td></tr>`; });
  return h.slice(0, i) + tog + kp + tbl(["Cliente","Saúde",">Contratos","Serviços",">Diagnósticos",">Coletas ativas","Próx. vencimento",""], linhas, {empty:"Nenhum cliente encontrado. Clique em <b>+ Novo cliente</b> para cadastrar o primeiro."});
};
ROUTES.clientes = vClientes;

/* ---------- contrato sinaliza (não bloqueia) ---------- */
const UX_TXT_BLOQ = [
  ["Novos ciclos ficam bloqueados (RN-10, R-C5).", "Novos ciclos continuam liberados e ficam sinalizados para regularização."],
  ["Novos ciclos e avaliações estão bloqueados (RN-10).", "Novos ciclos e avaliações seguem liberados, sinalizados para regularização."],
  ["Contrato vencido bloqueia novas campanhas (RN-10).", "Campanhas de clientes sem contrato vigente ficam sinalizadas."]];
const uxSemBloq = h => uxBloq() ? h : UX_TXT_BLOQ.reduce((a,[x,y]) => a.split(x).join(y), h);
["vCiclo","vContrato"].forEach(n => { const f = window[n]; if (typeof f === "function") window[n] = function(){ return uxSemBloq(f.apply(this, arguments)); }; });
{ const f = ROUTES.campanhas; ROUTES.campanhas = function(){ return uxSemBloq(f.apply(this, arguments)); }; }
HANDLERS["camp-st"] = el => { const c = CAMP(el.dataset.id), v = el.dataset.v, f = formById(c.form);
  if (v==="Ativa"){
    if (!isPub(f) && !(f.versoes||[]).some(x=>x.v===c.versao)){ toast("Instrumento não publicado"); return; }
    if (c.cliente && !temContrato(c.cliente) && S.contratos.length){
      if (uxBloq()){ logX("Bloqueou ativação de campanha (RN-10)","Campanha",c.nome); save(); toast("Cliente sem contrato vigente: ativação bloqueada pela política da consultoria"); render(true); return; }
      logX("Ativou campanha sem contrato vigente (sinalizado)","Campanha",c.nome); toast("Atenção: cliente sem contrato vigente — campanha ativada e sinalizada");
    }
  }
  const a = c.status; c.status = v; logX("Alterou status de campanha","Campanha",c.nome,a,v); if (typeof DB!=="undefined"&&DB.upsertCampaign) DB.upsertCampaign(c); save(); render(true); toast("Campanha: "+v); };

/* ---------- campanha sem cliente (modelo anual / todos) ---------- */
HANDLERS["camp-nova"] = () => { const pubs = FORMS_NATIVOS.filter(isPub).concat(S.formularios.filter(isPub)); if (!pubs.length){ toast("Publique um instrumento antes"); return; }
  openForm("Nova campanha",[{k:"nome",l:"Nome da campanha",req:1,full:1},{k:"cliente",l:"Cliente",t:"select",blank:false,o:[["","Sem cliente — campanha geral / anual"]].concat(CLI_OPTS()),help:"Deixe sem cliente para campanhas anuais aplicadas a vários clientes."},{k:"form",l:"Instrumento publicado",t:"select",o:pubs.map(f=>[f.id,f.nome+" · v"+f.versao]),req:1},{k:"acesso",l:"Modo de acesso",t:"select",o:["Link público","Lista específica","QR Code / quiosque","Grupo"],blank:false},{k:"publico",l:"Público",ph:"Ex.: todos os colaboradores ativos"},{k:"setores",l:"Unidades / departamentos (separados por vírgula)",full:1},{k:"volume",l:"Volume esperado",t:"number",req:1},{k:"prazo",l:"Prazo",t:"date",req:1},{k:"k",l:"Limiar de anonimato (k)",t:"number"},{k:"lembretes",l:"Lembretes automáticos",t:"check"}],
   {cliente:S.clienteSel||"",acesso:"Link público",volume:50,prazo:addD(15),k:S.politicas.k,lembretes:true,setores:""},v=>{ const f = formById(v.form);
     const c = {...v,id:uid("cp"),versao:f.versao,setores:String(v.setores||"").split(",").map(s=>s.trim()).filter(Boolean),k:Math.max(3,+v.k||S.politicas.k),volume:+v.volume,status:"Rascunho",criada:iso(HOJE),respostas:[]};
     S.campanhas.push(c); logX("Criou campanha","Campanha",c.nome,"","Rascunho · "+f.nome+" v"+f.versao+(c.cliente?"":" · sem cliente")); if (typeof DB!=="undefined"&&DB.upsertCampaign) DB.upsertCampaign(c); setTimeout(()=>go("camp-"+c.id),50); }, {wide:true}); };

/* ---------- política opcional de bloqueio ---------- */
if (ROUTES.governanca){ const f = ROUTES.governanca; ROUTES.governanca = function(){ const h = f.apply(this, arguments), ed = can("acessos");
  const item = `<label class="card flat row nowrap hov" style="gap:14px;cursor:${ed?"pointer":"default"};align-items:flex-start"><input type="checkbox" data-pol="bloqSemContrato" ${uxBloq()?"checked":""} ${ed?"":"disabled"} style="margin-top:3px"><div><b class="small">Bloquear atividades de clientes sem contrato vigente</b><div class="xs muted">Desligado (recomendado): campanhas, ciclos e diagnósticos seguem liberados e ficam sinalizados. Ligado: a ativação é bloqueada (RN-10).</div></div></label>`;
  const i = h.indexOf('data-pol="marcaDagua"'); if (i < 0) return h; const j = h.lastIndexOf("<label", i); return h.slice(0, j) + item + h.slice(j); }; }

/* ---------- indicadores do diagnóstico (em vez de abrir o questionário) ---------- */
function uxDiagIndicadores(fid, cid){
  const f = formById(fid); if (!f){ toast("Instrumento não encontrado"); return; }
  const apps = S.aplicacoes.filter(a=>a.form===fid && a.cliente===cid).sort((a,b)=>b.data.localeCompare(a.data));
  const camps = (S.campanhas||[]).filter(c=>c.form===fid && (c.cliente===cid || !c.cliente));
  const acoes = `<div class="row" style="margin-top:16px;gap:8px"><button class="btn primary" data-act="ux-convite" data-f="${fid}" data-c="${cid}">${ico("send")} Enviar para responder</button><button class="btn" data-act="aplicar-form" data-f="${fid}" data-c="${cid}">${ico("play")} Preencher agora</button></div>`;
  let corpo;
  if (!apps.length){
    corpo = `<div class="empty" style="margin-top:12px">Este diagnóstico ainda não foi respondido para ${esc(cliNome(cid))}.<br><span class="xs muted">Envie o link por e-mail ou WhatsApp, ou preencha agora em reunião com o cliente.</span></div>`;
  } else {
    const a = apps[0], r = apurar(f, a.resp), ant = apps[1] ? apurar(f, apps[1].resp) : null;
    const delta = ant ? r.pctGeral - ant.pctGeral : null;
    const dims = Object.entries(r.por).sort((x,y)=>x[1]-y[1]);
    corpo = `<div class="grid g2" style="margin:14px 0">${kpi("Índice geral", pct(r.pctGeral), delta==null?`aplicado em ${fd(a.data)}`:`${delta>=0?"▲":"▼"} ${pct(Math.abs(delta))} vs. ${fd(apps[1].data)}`, "chart", r.geral<2.6?"crit":r.geral<3.4?"warn":"ok")}${kpi("Nível de maturidade", nivelMat(r.geral), `${apps.length} aplicação(ões)`, "target")}</div>
     <div class="card flat"><h3 style="margin-bottom:8px">Por dimensão</h3>${dims.map(([d,v])=>`<div style="padding:6px 0"><div class="row between small"><span>${esc(d)}</span><b class="num">${v.toFixed(1)}</b></div><div class="bar" style="margin-top:4px"><i style="width:${Math.max(4,(v-1)/4*100)}%;background:${v<2.6?"var(--crit)":v<3.4?"var(--warn)":"var(--ok)"}"></i></div></div>`).join("")}</div>
     ${r.gaps.length?`<div class="card flat" style="margin-top:12px"><h3 style="margin-bottom:6px">Principais lacunas</h3>${r.gaps.slice(0,4).map(g=>`<div class="small" style="padding:4px 0;border-top:1px solid var(--line)">${esc(g.q.t||g.q.texto||"")} <span class="xs muted">· ${esc(g.d)} · ${g.sc.toFixed(1)}</span></div>`).join("")}</div>`:""}
     <div class="row" style="margin-top:12px"><button class="btn sm" data-act="ux-go" data-r="diag-${a.id}">${ico("doc")} Relatório completo</button></div>`;
  }
  const lk = f.link && f.link.slug ? `<div class="xs muted" style="margin-top:10px">${ico("link",13)} Link público ativo · ${f.link.n||0} resposta(s) recebida(s)</div>` : "";
  const cp = camps.length ? `<div style="margin-top:14px"><h3 style="margin-bottom:6px">Campanhas deste diagnóstico</h3>${camps.map(c=>`<div class="row between small" style="padding:6px 0;border-top:1px solid var(--line)"><a href="#camp-${c.id}" data-act="ux-go" data-r="camp-${c.id}">${esc(c.nome)}</a><span>${campPill(c.status)} <span class="xs muted">${c.respostas.filter(x=>x.ok).length}/${c.volume}</span></span></div>`).join("")}</div>` : "";
  uxDrawer(uxCabecalho(esc(f.nome), esc(cliNome(cid))) + corpo + lk + cp + acoes, true);
}

/* ---------- enviar convites: link, QR, WhatsApp e e-mail (pessoa ou setor) ---------- */
async function uxConvite(o){
  const c = o.camp ? CAMP(o.camp) : null, cy = o.cy ? S.ciclos.find(x=>x.id===o.cy) : null;
  const f = c ? formById(c.form) : o.f ? formById(o.f) : null;
  const cid = c ? c.cliente : cy ? cy.cliente : o.c || "";
  const titulo = cy ? cy.nome : c ? c.nome : f ? f.nome : "Pesquisa";
  let url = "";
  if (cy) url = PUB_BASE + "#minhas";
  else if (f){
    url = uxPubUrl(f);
    if (!url && typeof linkGerar === "function"){ try { await linkGerar(f); url = uxPubUrl(f); } catch(e){ toast("Não foi possível gerar o link público: "+(e.message||e)); } }
  }
  const pes = S.colaboradores.filter(p=>(!cid || p.cliente===cid) && p.status!=="Inativo" && p.email);
  const setores = S.setores.filter(s=>!cid || s.cliente===cid);
  const prazo = cy ? cy.prazo : c ? c.prazo : "";
  const msgPadrao = cy
    ? `Olá! Você foi convidado(a) para o ciclo de avaliação "${titulo}". Acesse a plataforma com o seu e-mail, abra "Minhas pesquisas" e responda.${prazo?` Prazo: ${fd(prazo)}.`:""}`
    : `Olá! Sua opinião é muito importante. Responda a pesquisa "${titulo}" pelo link abaixo — leva poucos minutos.${prazo?` Prazo: ${fd(prazo)}.`:""}`;
  const qr = url && typeof qrDataUrl === "function" ? qrDataUrl(url, 4) : "";
  UX.conv = {url, titulo, prazo:prazo?fd(prazo):"", ref:(c?"camp:"+c.id:cy?"ciclo:"+cy.id:f?"form:"+f.id:""), cid, cy:cy?cy.id:""};
  const html = uxCabecalho("Enviar convites", esc(titulo)+(cid?" · "+esc(cliNome(cid)):""))
   + (url ? `<div class="card flat" style="margin-top:12px"><div class="row nowrap" style="gap:14px;align-items:center">${qr?`<img src="${qr}" alt="QR Code" width="96" height="96" style="border-radius:8px;border:1px solid var(--line);background:#fff;padding:4px;image-rendering:pixelated">`:""}<div style="min-width:0"><div class="xs muted">Link para responder</div><div class="small b" style="word-break:break-all">${esc(url)}</div><div class="row" style="margin-top:8px;gap:6px"><button class="btn sm" data-act="copy-txt" data-v="${esc(url)}">${ico("copy")} Copiar</button><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${ico("link")} Abrir</a></div></div></div></div>`
          : `<div class="banner warn" style="margin-top:12px"><span>Publique o instrumento para gerar o link de resposta.</span></div>`)
   + `<div class="field" style="margin-top:14px"><label for="uxMsg">Mensagem</label><textarea id="uxMsg" style="min-height:90px">${esc(msgPadrao)}</textarea></div>`
   + `<div class="card flat" style="margin-top:12px"><h3>${ico("whats")} WhatsApp</h3><p class="xs muted" style="margin:4px 0 10px">Abre o WhatsApp com a mensagem e o link prontos. Escolha um contato ou grupo.</p><button class="btn sm primary" data-act="ux-wa" ${url?"":"disabled"}>${ico("whats")} Compartilhar no WhatsApp</button></div>`
   + `<div class="card flat" style="margin-top:12px"><h3>${ico("send")} E-mail</h3>
      <p class="xs muted" style="margin:4px 0 8px">Marque as pessoas ou informe e-mails de setor (ex.: rh@cliente.com). E-mails de setor recebem orientação para repassar o link a toda a equipe.</p>
      ${pes.length?`<div class="row between" style="margin-top:6px"><b class="small">Pessoas (${pes.length})</b><label class="row small" style="gap:6px"><input type="checkbox" data-act="ux-todos"> Selecionar todos</label></div><div style="max-height:220px;overflow:auto;margin-top:4px">${pes.map(p=>`<label class="ux-chk"><input type="checkbox" class="ux-pes" value="${esc(p.email)}" data-n="${esc(p.nome)}"><span style="flex:1">${esc(p.nome)}</span><span class="xs muted">${esc(p.email)}</span></label>`).join("")}</div>`:`<p class="small muted">Nenhum colaborador com e-mail cadastrado${cid?" para este cliente":""}.</p>`}
      ${setores.length?`<b class="small" style="display:block;margin-top:12px">E-mails de setor</b>${setores.map(s=>`<div class="row nowrap" style="gap:8px;margin-top:6px"><span class="small" style="width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.nome)}</span><input type="email" class="ux-set" data-id="${s.id}" data-n="${esc(s.nome)}" value="${esc(s.email||"")}" placeholder="email@do-setor"></div>`).join("")}`:""}
      <div class="field" style="margin-top:12px"><label for="uxExtra">Outros e-mails (um por linha; opcional "Setor; email")</label><textarea id="uxExtra" placeholder="financeiro@cliente.com&#10;Operação; operacao@cliente.com" style="min-height:64px"></textarea></div>
      <div class="row between" style="margin-top:10px"><span class="xs muted" id="uxEnvInfo"></span><button class="btn primary" data-act="ux-email" ${url?"":"disabled"}>${ico("send")} Enviar e-mails</button></div></div>`;
  uxDrawer(html, true);
}
async function uxEnviarEmails(btn){
  const C = UX.conv; if (!C || !C.url) return;
  const dest = [];
  document.querySelectorAll(".ux-pes:checked").forEach(i => dest.push({email:i.value, nome:i.dataset.n}));
  document.querySelectorAll(".ux-set").forEach(i => { const e = i.value.trim(); const s = S.setores.find(x=>x.id===i.dataset.id); if (s && s.email !== e){ s.email = e; } if (e) dest.push({email:e, setor:i.dataset.n}); });
  ($("#uxExtra").value||"").split(/\n+/).map(l=>l.trim()).filter(Boolean).forEach(l => { const p = l.split(/[;,]/).map(x=>x.trim()); const e = p.find(x=>x.includes("@")); if (e) dest.push({email:e, setor:p.length>1 ? p.find(x=>!x.includes("@")) : ""}); });
  const ok = dest.filter(d => typeof isValidEmail==="function" ? isValidEmail(d.email) : /\S+@\S+\.\S+/.test(d.email));
  if (!ok.length){ toast("Selecione pessoas ou informe pelo menos um e-mail"); return; }
  save();
  const tok = await uxToken();
  if (!tok){ toast("Entre com sua conta para enviar e-mails"); return; }
  btn.disabled = true; const info = $("#uxEnvInfo"); if (info) info.textContent = `Enviando ${ok.length} convite(s)…`;
  try {
    const r = await fetch(SB_URL + "/functions/v1/nx-invite", {method:"POST", headers:{"Content-Type":"application/json", apikey:SB_KEY, Authorization:"Bearer "+tok},
      body:JSON.stringify({destinos:ok, link:C.url, titulo:C.titulo, mensagem:($("#uxMsg").value||""), prazo:C.prazo, remetente:S.tenant.nome||"", referencia:C.ref})});
    let j = {}; try { j = await r.json(); } catch(_){}
    if (!r.ok || j.error) throw new Error(j.error || ("Erro "+r.status));
    (S.convites = S.convites||[]).unshift({data:new Date().toISOString(), ref:C.ref, n:j.enviados, erros:j.erros});
    logA("Enviou convites por e-mail", C.titulo, `${j.enviados} enviado(s)${j.erros?`, ${j.erros} com erro`:""}`); save();
    toast(j.erros ? `${j.enviados} enviado(s), ${j.erros} com erro` : `${j.enviados} convite(s) enviado(s) por e-mail`);
    if (info) info.textContent = `Último envio: ${j.enviados} enviado(s)${j.erros?`, ${j.erros} com erro`:""}.`;
  } catch(e){
    toast("Não foi possível enviar: "+(e.message||e)); if (info) info.textContent = "Falha no envio. Use o link ou o WhatsApp enquanto isso.";
  } finally { btn.disabled = false; }
}

/* ---------- respondente: minhas pesquisas reais ---------- */
function uxEu(){
  const em = uxMeuEmail();
  if (UX.prevPes) return PES(UX.prevPes) || null;
  return em ? S.colaboradores.find(p => (p.email||"").toLowerCase() === em) || null : null;
}
function vMinhasUX(){
  const preview = uxEhStaffReal() || !(typeof SB!=="undefined" && SB.ok);
  const eu = uxEu();
  const sel = preview ? `<div class="banner info" style="margin-bottom:14px"><span><b>Pré-visualização do respondente.</b> Escolha uma pessoa para ver exatamente o que ela recebe: <select id="uxPrevPes" style="width:auto;max-width:280px;margin-left:6px"><option value="">Selecione</option>${S.colaboradores.filter(p=>p.status!=="Inativo").map(p=>`<option value="${p.id}" ${UX.prevPes===p.id?"selected":""}>${esc(p.nome)} · ${esc(cliNome(p.cliente))}</option>`).join("")}</select></span></div>` : "";
  const cab = head("Respondente","Minhas pesquisas", eu ? `Olá, ${esc(eu.nome.split(" ")[0])}! Aqui estão as pesquisas e avaliações abertas para você.` : "Pesquisas e avaliações abertas para você.", "");
  if (!eu) return cab + sel + `<div class="empty">${preview ? "Selecione uma pessoa acima para visualizar." : "Seu e-mail ainda não está vinculado a um colaborador. Peça à consultoria para cadastrar o seu e-mail."}</div>`;
  const C = (S.campanhas||[]).filter(c => c.status==="Ativa" && (!c.cliente || c.cliente===eu.cliente));
  const itens = [];
  C.forEach(c => { const f = formById(c.form), d = (S.rascCamp||{})[c.id]; const url = f && f.link && f.link.slug ? "#pub-"+f.link.slug : "#r-"+c.id;
    itens.push(`<div class="card stack fade-up" style="gap:10px"><span class="pill ${d&&d.done?"p-ok":d?"p-warn":"p-acc"}">${d&&d.done?"Respondida":d?"Em andamento":"Pesquisa"}</span><h3>${esc(c.nome)}</h3><p class="xs muted">${esc(f.tempo||"10 min")} · prazo ${fd(c.prazo)}</p><a class="btn primary" href="${url}" style="margin-top:auto;justify-content:center">${d&&!d.done?"Continuar":"Responder"} ${ico("arrow")}</a></div>`); });
  S.ciclos.filter(cy => cy.status==="Em andamento" && cy.cliente===eu.cliente).forEach(cy => {
    if (cy.participantes.includes(eu.id) && cy.pesos.auto > 0){ const feito = !!(cy.av[eu.id] && cy.av[eu.id].auto);
      itens.push(`<div class="card stack fade-up" style="gap:10px"><span class="pill ${feito?"p-ok":"p-acc"}">${feito?"Enviada":"Autoavaliação"}</span><h3>${esc(cy.nome)}</h3><p class="xs muted">Sua autoavaliação · prazo ${fd(cy.prazo)}</p><button class="btn ${feito?"":"primary"}" data-act="ux-aval" data-cy="${cy.id}" data-p="${eu.id}" data-m="auto" style="margin-top:auto;justify-content:center">${feito?"Revisar":"Responder"} ${ico("arrow")}</button></div>`); }
    cy.participantes.map(PES).filter(p => p && p.gestor === eu.id).forEach(p => { const feito = !!(cy.av[p.id] && cy.av[p.id].gestor);
      itens.push(`<div class="card stack fade-up" style="gap:10px"><span class="pill ${feito?"p-ok":"p-warn"}">${feito?"Enviada":"Avaliar liderado"}</span><h3>${esc(p.nome)}</h3><p class="xs muted">${esc(cy.nome)} · prazo ${fd(cy.prazo)}</p><button class="btn ${feito?"":"primary"}" data-act="ux-aval" data-cy="${cy.id}" data-p="${p.id}" data-m="gestor" style="margin-top:auto;justify-content:center">${feito?"Revisar":"Avaliar"} ${ico("arrow")}</button></div>`); });
  });
  return cab + sel + (itens.length ? `<div class="grid g3">${itens.join("")}</div>` : `<div class="empty">Nenhuma pesquisa ou avaliação aberta para você no momento.</div>`);
}
ROUTES.minhas = vMinhasUX;
document.addEventListener("change", e => { if (e.target && e.target.id==="uxPrevPes"){ UX.prevPes = e.target.value; render(true); } });

/* ---------- formulário de avaliação (autoavaliação / gestor) ---------- */
function uxAvalForm(cyId, pid, m){
  const cy = S.ciclos.find(x=>x.id===cyId), p = PES(pid); if (!cy || !p) return;
  const atual = (cy.av[pid] && cy.av[pid][m]) || {};
  const html = uxCabecalho(m==="auto" ? "Autoavaliação" : "Avaliação de "+esc(p.nome), esc(cy.nome)+" · escala de 1 (muito abaixo) a 5 (referência)")
   + `<div class="stack" style="gap:14px;margin-top:12px">${SINAPSE.map(d=>`<div class="card flat"><b class="small">${esc(d.nome)}</b><div class="xs muted" style="margin:4px 0 8px">${esc((d.comp||[]).slice(0,3).join(" · "))}</div><div class="ux-scale" role="radiogroup" aria-label="${esc(d.nome)}">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="uxd_${d.id}" value="${n}" ${atual[d.id]===n?"checked":""}><span class="b">${n}</span><br><span class="xs">${esc(ESCALA_SINAPSE[n])}</span></label>`).join("")}</div></div>`).join("")}
      <div class="field"><label for="uxAvCom">Comentário (opcional)</label><textarea id="uxAvCom"></textarea></div></div>
     <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Cancelar</button><button class="btn primary" data-act="ux-aval-salvar" data-cy="${cyId}" data-p="${pid}" data-m="${m}">${ico("check")} Enviar avaliação</button></div>`;
  uxDrawer(html, true);
}
function uxAvalSalvar(el){
  const cy = S.ciclos.find(x=>x.id===el.dataset.cy), pid = el.dataset.p, m = el.dataset.m; if (!cy) return;
  const notas = {}; for (const d of SINAPSE){ const i = document.querySelector(`input[name="uxd_${d.id}"]:checked`); if (!i){ toast("Responda: "+d.nome); return; } notas[d.id] = +i.value; }
  cy.av[pid] = cy.av[pid] || {gestor:null,auto:null,calib:null,liberado:false,potencial:2,comentarios:[]};
  cy.av[pid][m] = notas;
  const com = ($("#uxAvCom")||{}).value; if (com && com.trim()) (cy.av[pid].comentarios = cy.av[pid].comentarios||[]).push({m, txt:com.trim(), data:iso(HOJE)});
  logA(m==="auto"?"Enviou autoavaliação":"Enviou avaliação do gestor", pesNome(pid)+" · "+cy.nome);
  if (!can("editar") && typeof SB!=="undefined" && SB.ok){
    el.disabled = true;
    SB.client.rpc("nx_submit_cycle_eval", {p_cycle:cy.id, p_person:pid, p_modo:m, p_notas:notas, p_comentario:com||null}).then(({error}) => {
      if (error){ el.disabled = false; toast("Não foi possível enviar: "+error.message); return; }
      persistLocal(); closeModal(); render(true); toast("Avaliação enviada");
    });
    return;
  }
  closeModal(); save(); render(true); toast("Avaliação enviada");
}
{ const f = window.vCiclo; window.vCiclo = function(id){ const h = f.apply(this, arguments), cy = S.ciclos.find(x=>x.id===id); if (!cy) return h;
  const bt = `<button class="btn" data-act="ux-convite" data-cy="${id}">${ico("send")} Enviar convites</button><button class="btn" data-act="ux-aval-escolher" data-cy="${id}">${ico("edit")} Registrar avaliação</button>`;
  return h.replace('<a class="btn" href="#ninebox">', bt + '<a class="btn" href="#ninebox">'); }; }
function uxAvalEscolher(cyId){
  const cy = S.ciclos.find(x=>x.id===cyId); if (!cy) return;
  const linhas = cy.participantes.map(PES).filter(Boolean).map(p => { const a = cy.av[p.id]||{};
    return `<tr><td><b class="small">${esc(p.nome)}</b><div class="xs muted">${esc(p.cargo||"")}</div></td><td>${a.auto?'<span class="pill p-ok">Recebida</span>':`<button class="btn sm" data-act="ux-aval" data-cy="${cy.id}" data-p="${p.id}" data-m="auto">Registrar</button>`}</td><td>${a.gestor?'<span class="pill p-ok">Recebida</span>':`<button class="btn sm primary" data-act="ux-aval" data-cy="${cy.id}" data-p="${p.id}" data-m="gestor">Registrar</button>`}</td></tr>`; });
  uxDrawer(uxCabecalho("Registrar avaliação", esc(cy.nome)+" · use em reunião ou quando a pessoa não tiver acesso à plataforma") + `<div style="margin-top:12px">${tbl(["Pessoa","Autoavaliação","Gestor"], linhas, {empty:"Sem participantes."})}</div>`, true);
}

/* ---------- 9 Box a partir da avaliação + calibragem ---------- */
HANDLERS.calibrar = el => { const cy = S.ciclos.find(x=>x.id===el.dataset.c), pid = el.dataset.id, r = idsPessoa(cy, pid); if (!r){ toast("A avaliação do gestor ainda não foi recebida"); return; }
  const a = cy.av[pid];
  openForm("Calibrar — "+pesNome(pid),[{k:"nota",l:"Nota de desempenho calibrada (1-5)",t:"number",req:1},{k:"pot",l:"Potencial (comitê)",t:"select",blank:false,o:[["3","Alto"],["2","Médio"],["1","Baixo"]]},{k:"just",l:"Justificativa",t:"textarea",req:1}],{nota:+(a.calib?a.calib.nota:r.ids).toFixed(1), pot:String(a.potencial||2)},v=>{
    if (v.nota<1||v.nota>5){ toast("Nota entre 1 e 5"); return false; }
    a.calib = {nota:v.nota, just:v.just, autor:S.tenant.consultor, data:iso(HOJE), original:+r.ids.toFixed(2)};
    a.potencial = +v.pot || 2;
    const antes = S.ninebox.length; S.ninebox = S.ninebox.filter(n => !(n.ciclo===cy.id && n.colab===pid));
    logA("Calibrou nota e potencial", pesNome(pid), v.just + (antes!==S.ninebox.length?" · posição manual do 9 Box substituída pela calibragem":""));
    toast("Calibragem salva — 9 Box atualizado");
  },{intro:`IDS original ${f1(r.ids)}. A posição no 9 Box é recalculada automaticamente (desempenho calibrado × potencial). As respostas originais não são alteradas (RN-06).`}); };
if (ROUTES.ninebox){ const f = ROUTES.ninebox; ROUTES.ninebox = function(){ const h = f.apply(this, arguments);
  return h.replace('<div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)" id="nbGrid">', `<div class="banner info" style="margin-bottom:12px"><span><b>Montado automaticamente</b> a partir do resultado da avaliação (IDS) e atualizado a cada calibragem — o potencial é definido no comitê, na própria calibragem.</span></div><div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)" id="nbGrid">`); }; }

/* ---------- ações ---------- */
Object.assign(HANDLERS, {
  close: () => uxFecharUsuario(),
  "ux-voltar": () => uxVoltar(),
  "ux-pg-voltar": el => { const anterior = UX.nav.length > 1 ? UX.nav[UX.nav.length-2] : null; if (anterior){ UX.nav.pop(); UX.nav.pop(); history.back(); } else go(el.dataset.p); },
  "ux-sec": el => { const s = $("#uxsec-"+el.dataset.v); if (!s) return; const d = s.querySelector("details"); if (d && !d.open) d.open = true; s.scrollIntoView({behavior:"smooth", block:"start"}); },
  "ux-cliview": el => { UX.cliView = el.dataset.v; render(true); },
  "ux-diag-ind": el => uxDiagIndicadores(el.dataset.f, el.dataset.c || S.clienteSel),
  "ux-convite": el => uxConvite({camp:el.dataset.camp, f:el.dataset.f, c:el.dataset.c, cy:el.dataset.cy}),
  "camp-tokens": el => uxConvite({camp:el.dataset.id}),
  "ux-wa": () => { const C = UX.conv; if (!C) return; window.open("https://wa.me/?text="+encodeURIComponent(($("#uxMsg").value||"")+"\n"+C.url), "_blank", "noopener"); logA("Compartilhou convite via WhatsApp", C.titulo); save(); },
  "ux-email": el => uxEnviarEmails(el),
  "ux-todos": el => document.querySelectorAll(".ux-pes").forEach(i => i.checked = el.checked),
  "ux-aval": el => uxAvalForm(el.dataset.cy, el.dataset.p, el.dataset.m),
  "ux-aval-salvar": el => uxAvalSalvar(el),
  "ux-aval-escolher": el => uxAvalEscolher(el.dataset.cy),
  "ux-go": el => { closeModal(); go(el.dataset.r); }
});
