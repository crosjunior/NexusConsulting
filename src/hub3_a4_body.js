
/* ================= ROTEADOR ================= */
const ROUTES = {painel:vPainel,analytics:vAnalytics,clientes:vClientes,crm:vCRM,catalogo:vCatalogo,contratos:vContratos,financeiro:vFinanceiro,projetos:vProjetos,agenda:vAgenda,formularios:vFormularios,diagnosticos:vDiagnosticos,nr01:vNR,avaliacoes:vAvaliacoes,ninebox:vNinebox,disc:vDisc,competencias:vCompetencias,td:vTD,ia:vIA,portal:vPortal,admin:vAdmin,mais:vMais};
function rota(){ const h = decodeURIComponent((location.hash||"").slice(1)); return h || (S.perfil==="RH Cliente"?"portal":"painel"); }
function render(keep){
  let r = rota(); if (S.perfil==="RH Cliente" && !/^(portal|gestao-acessos|aprovacoes|resultados|res|respub|relatorios|planos|trilhas|trilha|ajuda)/.test(r)) r = "portal";
  if (S.perfil==="Respondente" && !/^(minhas|r-)/.test(r)) r = "minhas";
  if (S.perfil==="Profissional"){
    const rClean = r.split("?")[0];
    if (!["prof-home","prof-auto","prof-pdi","prof-resultados","acesso-bloqueado","primeiro-acesso"].includes(rClean)){
      r = (typeof AP_STATE!=="undefined" && AP_STATE.bloqueioMsg) ? "acesso-bloqueado" : "prof-home";
    }
  }
  if (S.perfil==="Gestor" && r==="painel") r = "dashdiag";
  renderNav(r); renderTop();
  const rBase = r.split("?")[0];
  const [b, a, c] = rBase.split("-");
  const permKey = ROUTES[rBase] ? rBase : b;
  let html;
  try {
    if (!podeVer(permKey)){ html = sem403(permKey); if (!keep){ logA("Acesso negado", permKey, "", "Navegação"); save(); } }
    else if (ROUTES[rBase]) html = ROUTES[rBase]();
    else if (b==="cliente") html = vCliente(r.slice(8));
    else if (b==="contrato") html = vContrato(r.slice(9));
    else if (b==="projeto") html = vProjeto(r.slice(8));
    else if (b==="servico") html = vServico(r.slice(8));
    else if (b==="form") html = vForm(r.slice(5));
    else if (b==="aplicar") html = vAplicar(r.slice(8));
    else if (b==="diag") html = vDiag(r.slice(5));
    else if (b==="ciclo") html = vCiclo(r.slice(6));
    else if (b==="aval") html = vAval(a, c);
    else html = (ROUTES[b]||vPainel)();
  } catch(e){ console.error(e); html = `<div class="empty">Não foi possível abrir esta tela. <a href="#painel">Voltar ao painel</a></div>`; }
  const v = $("#view"), y = window.scrollY;
  v.innerHTML = html;
  mountCharts();
  if (!keep){ v.classList.remove("enter"); void v.offsetWidth; v.classList.add("enter"); window.scrollTo(0,0); } else window.scrollTo(0,y);
  const cv = $("#heroCv"); if (cv) heroCanvas(cv);
  if (window.innerWidth < 980) ["#dashGrid","#agGrid","#nbGrid","#iaGrid"].forEach(s => { const g = $(s); if (g) g.style.gridTemplateColumns = "1fr"; });
  $$("[data-count]").forEach(el => { const n = +el.dataset.count, t0 = performance.now(); const step = t => { const k = Math.min(1,(t-t0)/600); el.textContent = Math.round(n*(1-Math.pow(1-k,3))); if (k<1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
}
function go(r){ if (location.hash.slice(1)===r) render(); else location.hash = r; }
window.addEventListener("hashchange", () => render());
/* redesenha só quando a LARGURA muda: no celular o teclado altera a altura e o redesenho tirava o foco do campo */
let _rzW = window.innerWidth;
window.addEventListener("resize", () => { clearTimeout(window._rz); window._rz = setTimeout(()=>{
  const w = window.innerWidth; if (w === _rzW) return; _rzW = w;
  const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (document.body.classList.contains("authmode") || document.body.classList.contains("pubmode")) return;
  render(true); }, 200); });
let heroRAF = null;
function heroCanvas(cv){
  cancelAnimationFrame(heroRAF);
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio||1; cv.width = r.width*dpr; cv.height = r.height*dpr;
  const x = cv.getContext("2d"); x.scale(dpr,dpr); let s = 11; const rn = () => (s = (s*9301+49297)%233280)/233280;
  const pts = Array.from({length:42}, (_,i) => ({x:r.width*(.3+rn()*.72), y:r.height*rn(), vx:(rn()-.5)*.35, vy:(rn()-.5)*.35, g:i%5===0}));
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = t => {
    if (!cv.isConnected) return;
    x.clearRect(0,0,r.width,r.height);
    pts.forEach(p => { if (!still){ p.x += p.vx; p.y += p.vy; if (p.x<r.width*.25||p.x>r.width) p.vx*=-1; if (p.y<0||p.y>r.height) p.vy*=-1; } });
    pts.forEach((a,i)=>pts.forEach((b,j)=>{ if (j<=i) return; const d = Math.hypot(a.x-b.x,a.y-b.y); if (d<125){ x.strokeStyle = `rgba(95,140,255,${.4*(1-d/125)})`; x.lineWidth = 1; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke(); } }));
    pts.forEach((p,i) => { const pulse = p.g ? 3+Math.sin(t/500+i)*1.2 : 2; x.fillStyle = p.g?"#2fc79a":"rgba(150,180,255,.9)"; x.beginPath(); x.arc(p.x,p.y,pulse,0,7); x.fill(); if (p.g){ x.fillStyle = "rgba(47,199,154,.15)"; x.beginPath(); x.arc(p.x,p.y,pulse*3,0,7); x.fill(); } });
    if (!still) heroRAF = requestAnimationFrame(frame);
  };
  heroRAF = requestAnimationFrame(frame);
}


/* ================= AÇÕES ================= */
const CLI_OPTS = () => S.clientes.map(c=>[c.id,c.fantasia]);
const PES_OPTS = cid => S.colaboradores.filter(p=>(!cid||p.cliente===cid)&&p.status==="Ativo").map(p=>[p.id,p.nome+" · "+cliNome(p.cliente)]);
const GESTOR_OPTS = (cid, excl) => S.colaboradores.filter(p=>(!cid||p.cliente===cid)&&p.status==="Ativo"&&p.id!==excl&&isCargoGestor(p.cargo)).map(p=>[p.id,p.nome+" · "+p.cargo]);
function marcarReal(){ if (S.exemplo){ S.exemplo = false; } }
function novaProposta(cliente, empresa, servs, oport){
  const n = S.propostas.length + 42;
  const p = {id:uid("pr"),numero:"PROP-"+HOJE.getFullYear()+"-"+String(n).padStart(3,"0"),oport:oport||"",cliente:cliente||"",empresa:empresa||cliNome(cliente),versao:1,itens:servs.map(s=>({serv:s,qtd:1,preco:(SERV(s)||{}).preco||0})),escopo:servs.map(servNome).join("; "),premissas:"Patrocínio da diretoria e acesso aos dados de RH",prazo:"A definir",validade:addD(15),condicoes:"40% na assinatura e saldo por entrega",status:"Rascunho",data:iso(HOJE)};
  S.propostas.unshift(p); logA("Gerou proposta", p.numero+" · "+p.empresa); return p;
}
function abrirProposta(id){
  const p = S.propostas.find(x=>x.id===id); if (!p) return;
  const tot = sum(p.itens,i=>i.qtd*i.preco);
  modal(`<div class="row between"><div><div class="eyebrow">Proposta · v${p.versao}</div><h2>${esc(p.numero)} · ${esc(p.empresa)}</h2></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  ${tbl(["Serviço",">Qtd",">Preço",">Subtotal",""], p.itens.map((it,i)=>`<tr><td class="small b">${esc(servNome(it.serv))}</td><td class="r"><input type="number" class="mini" style="width:70px" value="${it.qtd}" data-act="prop-item" data-p="${p.id}" data-i="${i}" data-f="qtd" aria-label="Quantidade"></td><td class="r"><input type="number" class="mini" style="width:110px" value="${it.preco}" data-act="prop-item" data-p="${p.id}" data-i="${i}" data-f="preco" aria-label="Preço"></td><td class="r num b">${brl(it.qtd*it.preco)}</td><td><button class="btn sm ghost" data-act="prop-rm" data-p="${p.id}" data-i="${i}" aria-label="Remover">${ico("trash",13)}</button></td></tr>`))}
  <div class="row between"><select id="propAdd" style="width:auto;max-width:60%" aria-label="Adicionar serviço"><option value="">+ Adicionar serviço do catálogo</option>${S.servicos.map(s=>`<option value="${s.id}">${esc(s.nome)}</option>`).join("")}</select><div class="big num" style="font:700 22px var(--display)">${brl(tot)}</div></div>
  <div class="fgrid small"><div class="field full"><label>Escopo</label><textarea data-act="prop-f" data-p="${p.id}" data-f="escopo">${esc(p.escopo)}</textarea></div><div class="field"><label>Premissas</label><input type="text" value="${esc(p.premissas)}" data-act="prop-f" data-p="${p.id}" data-f="premissas"></div><div class="field"><label>Prazo</label><input type="text" value="${esc(p.prazo)}" data-act="prop-f" data-p="${p.id}" data-f="prazo"></div><div class="field"><label>Condições</label><input type="text" value="${esc(p.condicoes)}" data-act="prop-f" data-p="${p.id}" data-f="condicoes"></div><div class="field"><label>Validade</label><input type="date" value="${esc(p.validade)}" data-act="prop-f" data-p="${p.id}" data-f="validade"></div></div>
  <div class="row between"><span class="pill ${p.status==="Aprovada"?"p-ok":"p-acc"}">${esc(p.status)}</span><div class="row"><button class="btn sm" data-act="prop-copiar" data-id="${p.id}">${ico("copy")} Copiar texto</button><button class="btn sm" data-act="prop-versao" data-id="${p.id}">Nova versão</button>${p.status==="Rascunho"?`<button class="btn sm primary" data-act="prop-enviar" data-id="${p.id}">${ico("send")} Enviar ao portal</button>`:""}${p.status==="Aprovada"?`<button class="btn sm green" data-act="prop-contrato" data-id="${p.id}">Gerar contrato</button>`:""}</div></div>`, true);
}
function abrirOp(id){
  const o = S.oportunidades.find(x=>x.id===id); if (!o) return;
  modal(`<div class="row between"><div><div class="eyebrow">${esc(o.etapa)} · ${o.prob}%</div><h2>${esc(o.empresa)}</h2><div class="small muted">${esc(o.contato)} · ${esc(o.cargo||"")} · origem ${esc(o.origem)}</div></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  <div class="grid g3">${kpi("Valor",brl(o.valor),"","money")}${kpi("Ponderado",brl(o.valor*o.prob/100),"","target")}${kpi("Previsão",fd(o.dataPrev),esc(o.resp),"cal")}</div>
  <div class="field"><label for="opEtapa">Etapa</label><select id="opEtapa" data-act="op-move" data-id="${o.id}">${ETAPAS_FUNIL.map(e=>`<option ${e===o.etapa?"selected":""}>${e}</option>`).join("")}</select></div>
  <p class="small"><b>Dor principal:</b> ${esc(o.dor)}</p><div class="row">${o.servicos.map(s=>`<span class="tag">${esc(servNome(s))}</span>`).join("")}</div>
  <h3>Interações</h3><div class="timeline">${o.interacoes.slice().reverse().map(i=>`<div class="ev"><div class="xs muted b">${fd(i.data)} · ${esc(i.tipo)}</div><div class="small">${esc(i.txt)}</div></div>`).join("")||'<p class="small muted" style="padding-left:14px">Sem interações.</p>'}</div>
  <form class="row nowrap" data-form="interacao" data-id="${o.id}"><select id="intTipo" style="width:auto" aria-label="Tipo"><option>Ligação</option><option>Reunião</option><option>E-mail</option><option>WhatsApp</option><option>Follow-up</option></select><input type="text" id="intTxt" placeholder="Resultado e próximo passo" required aria-label="Registro"><button class="btn primary">${ico("plus")}</button></form>
  <div class="row between"><button class="btn sm" data-act="op-edit" data-id="${o.id}">${ico("edit")} Editar dados</button><div class="row">${o.cliente?`<a class="btn sm" href="#cliente-${o.cliente}" data-act="close">Ficha do cliente</a>`:""}<button class="btn sm primary" data-act="op-proposta" data-id="${o.id}">${ico("file")} Gerar proposta do catálogo</button></div></div>`, true);
}
function moverOp(id, etapa){
  const o = S.oportunidades.find(x=>x.id===id); if (!o || o.etapa===etapa) return;
  o.etapa = etapa; o.prob = PROB_ETAPA[etapa]; o.interacoes.push({data:iso(HOJE),tipo:"Etapa",txt:"Movida para "+etapa});
  save(); render(true);
  if (etapa==="Perdido") openForm("Motivo de perda",[{k:"motivo",l:"Motivo",t:"select",o:["Preço","Concorrente","Sem orçamento","Timing","Sem resposta","Escopo"],req:1}],{},v=>{ o.motivoPerda = v.motivo; });
  if (etapa==="Ganho"){ toast("Negócio ganho!"); if (!o.cliente) setTimeout(()=>abrirModalCliente("Converter em cliente",{fantasia:o.empresa,razao:o.empresa,status:"Ativo",consultor:o.resp,contatosEmpresa:o.contato?[{nome:o.contato,tel:"",email:""}]:[],dores:o.dor},v=>{ const c = {...v,id:uid("cl"),tags:["Novo"],cor:hashCor(v.fantasia)}; S.clientes.push(c); o.cliente = c.id; (v.contatosEmpresa||[]).forEach(ct=>{ const nct = {id:uid("ct"),cliente:c.id,nome:ct.nome,cargo:"",papel:"Contato da Empresa",email:ct.email||"",whats:ct.tel||"",tel:ct.tel||""}; S.contatos.push(nct); if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(nct); }); logA("Cadastrou cliente", c.fantasia); if (typeof DB!=="undefined"&&DB.upsertClient) DB.upsertClient(c); },{ok:"Cadastrar cliente",intro:"Negócio ganho. Cadastre o cliente para gerar contrato e projetos."}),200); }
}
function criarContrato(cliente, servs, valor){ const c = {id:uid("ct"),numero:"CA-"+HOJE.getFullYear()+"-"+String(S.contratos.length+40).padStart(3,"0"),cliente,servicos:servs,tipo:"Projeto",valor:valor||0,mensal:0,inicio:iso(HOJE),fim:addM(6),renovAuto:false,reajuste:"IPCA",status:"Rascunho",horasPrev:sum(servs,s=>(SERV(s)||{}).horas||0),horasUsadas:0,sla:"",multa:"10%",lgpd:"Consultor operador; cliente controlador",foro:"",parcelas:[],aditivos:[],signatarios:[{nome:S.tenant.consultor,status:"Pendente"},{nome:(CLI(cliente)||{}).respLegal||"Cliente",status:"Pendente"}],hash:""}; S.contratos.unshift(c); logA("Criou contrato",c.numero); return c; }
function salvarDISC(){ const sc = discScores(DRUN.ans); const p = PES(DRUN.colab); const d = {id:uid("d"),colab:DRUN.colab,cliente:p?p.cliente:"",data:iso(HOJE),...sc}; S.disc.unshift(d); DRUN = null; save(); render(); discModal(d); logA("Aplicou DISC", p?p.nome:""); }
const HANDLERS = {
 close: () => closeModal(),
 go: el => go(el.dataset.r),
 "novo-rapido": () => modal(`<div class="row between"><h2>Criar novo registro</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="xs muted" style="margin:4px 0 12px">Escolha o que deseja cadastrar agora.</p><div class="grid g2">${[["wiz-abrir","pulse","Diagnóstico (passo a passo)"],["cli-novo","building","Cliente"],["op-nova","funnel","Oportunidade"],["contrato-novo","file","Contrato"],["proj-novo","kanban","Projeto"],["ciclo-novo","star","Ciclo de avaliação"],["pdi-novo","route","PDI"],["ag-novo","cal","Compromisso"],["hora-nova","clock","Lançar horas"],["tr-novo","grad","Treinamento"]].map(([a,i,l])=>`<button class="card flat hov row nowrap" style="cursor:pointer;padding:12px;text-align:left" data-act="${a}">${ico(i)}<b class="small">${l}</b></button>`).join("")}</div>`),
 tab360: el => { tab360 = el.dataset.v; render(true); }, tabcrm: el => { tabCRM = el.dataset.v; render(true); }, tabciclo: el => { tabCiclo = el.dataset.v; render(true); },
 tabcomp: el => { tabComp = el.dataset.v; render(true); }, tabtd: el => { tabTD = el.dataset.v; render(true); }, tabnr: el => { tabNR = el.dataset.v; render(true); }, tabadm: el => { tabAdm = el.dataset.v; render(true); },
 "fcli-st": el => { fCli.st = el.dataset.v; render(true); }, fcat: el => { fCat = el.dataset.v; render(true); }, fct: el => { fCt = el.dataset.v; render(true); },
 "sel-cli": el => { S.clienteSel = el.dataset.id; save(); toast("Plataforma filtrada por "+cliNome(el.dataset.id)); render(true); },
 "cli-novo": () => abrirModalCliente("Novo cliente", {status:"Ativo",consultor:S.tenant.consultor||consultoresOpts()[0],porte:"Médio"}, v => { const c = {...v,id:uid("cl"),tags:[],cor:hashCor(v.fantasia)}; S.clientes.push(c); marcarReal(); (v.contatosEmpresa||[]).forEach(ct=>{ const nct = {id:uid("ct"),cliente:c.id,nome:ct.nome,cargo:"",papel:"Contato da Empresa",email:ct.email||"",whats:ct.tel||"",tel:ct.tel||""}; S.contatos.push(nct); if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(nct); }); logA("Cadastrou cliente", c.fantasia); if (typeof DB!=="undefined"&&DB.upsertClient) DB.upsertClient(c); setTimeout(()=>go("cliente-"+c.id),50); }),
 "cli-edit": el => { const c = CLI(el.dataset.id); abrirModalCliente("Editar cliente", c, v => { Object.assign(c, v); (v.contatosEmpresa||[]).forEach(ct=>{ const ex = S.contatos.find(x=>x.cliente===c.id && ((ct.email&&x.email===ct.email)||(ct.nome&&x.nome===ct.nome))); if (ex){ ex.nome=ct.nome; ex.whats=ct.tel||ex.whats; ex.tel=ct.tel||ex.tel; ex.email=ct.email||ex.email; if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(ex); } else { const nct = {id:uid("ct"),cliente:c.id,nome:ct.nome,cargo:"",papel:"Contato da Empresa",email:ct.email||"",whats:ct.tel||"",tel:ct.tel||""}; S.contatos.push(nct); if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(nct); } }); logA("Editou cliente", c.fantasia); if (typeof DB!=="undefined"&&DB.upsertClient) DB.upsertClient(c); }); },
 "ct-novo": el => {
   const cid = el.dataset.c || S.clienteSel || "";
   const cgs = ensureCargosPadrao(cid).map(g=>g.nome);
   openForm("Novo contato",[
     {k:"nome",l:"Nome",req:1},
     {k:"email",l:"E-mail",t:"email"},
     {k:"whats",l:"WhatsApp",t:"telbr"},
     {k:"cargo",l:"Cargo",t:"select",o:cgs},
     {k:"papel",l:"Papel",t:"select",o:["Ponto de contato","Responsável legal / Sponsor","Financeiro","Gestor","RH"]},
     {k:"foto",l:"Foto do contato",t:"avatar_photo"},
     {k:"obs",l:"Observações",t:"textarea"}
   ],{},v=>{ const ct = {...v,id:uid("ct"),cliente:cid}; S.contatos.push(ct); if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(ct); }, {wide:true});
 },
 "ct-edit": el => {
   const x = S.contatos.find(c=>c.id===el.dataset.id); if (!x) return;
   const cgs = ensureCargosPadrao(x.cliente).map(g=>g.nome);
   if (x.cargo && !cgs.includes(x.cargo)) cgs.unshift(x.cargo);
   openForm("Editar contato",[
     {k:"nome",l:"Nome",req:1},
     {k:"email",l:"E-mail",t:"email"},
     {k:"whats",l:"WhatsApp",t:"telbr"},
     {k:"cargo",l:"Cargo",t:"select",o:cgs},
     {k:"papel",l:"Papel",t:"select",o:["Ponto de contato","Responsável legal / Sponsor","Financeiro","Gestor","RH"]},
     {k:"foto",l:"Foto do contato",t:"avatar_photo"},
     {k:"obs",l:"Observações",t:"textarea"}
   ],x,v=>{ Object.assign(x,v); if (typeof DB!=="undefined"&&DB.upsertContact) DB.upsertContact(x); },{del:"ct-del",wide:true});
 },
 "ct-del": el => { const id = el.dataset.id; S.contatos = S.contatos.filter(c=>c.id!==id); if (typeof DB!=="undefined"&&DB.delRow) DB.delRow("contacts", id); closeModal(); save(); render(true); },
 "setor-novo": el => abrirModalDepartamento("Novo departamento", {cliente:el.dataset.c, pai:el.dataset.pai||""}, v=>{ const u = {...v,id:uid("s"),cliente:el.dataset.c}; S.setores.push(u); logA("Cadastrou departamento", v.nome); if (typeof DB!=="undefined"&&DB.upsertUnit) DB.upsertUnit(u); }),
 "setor-edit": el => { const s = SETOR(el.dataset.id); abrirModalDepartamento("Editar departamento", s, v=>{ Object.assign(s,v); logA("Editou departamento", s.nome); if (typeof DB!=="undefined"&&DB.upsertUnit) DB.upsertUnit(s); }); },
 "csv-import": el => { const cid = el.dataset.c; modal(`<h2>Importar colaboradores (CSV)</h2><p class="small muted">Uma pessoa por linha: <code>nome;e-mail;cargo;departamento;admissão(AAAA-MM-DD)</code>. Departamentos inexistentes são criados.</p><textarea id="csvTxt" style="min-height:160px" placeholder="Maria Silva;maria@empresa.com;Analista de RH;Administrativo;2024-03-01"></textarea><div class="row"><button class="btn" data-act="close">Cancelar</button><button class="btn primary" data-act="csv-ok" data-c="${cid}">Importar</button></div>`); },
 "csv-ok": el => { const cid = el.dataset.c; let n = 0; $("#csvTxt").value.split("\n").map(l=>l.split(/[;,]/).map(x=>x.trim())).filter(a=>a[0]).forEach(a=>{ let s = S.setores.find(x=>x.cliente===cid&&x.nome.toLowerCase()===(a[3]||"").toLowerCase()); if (!s && a[3]){ s = {id:uid("s"),cliente:cid,nome:a[3],cc:"",headPrev:0,gestor:"",pai:""}; S.setores.push(s); if (typeof DB!=="undefined"&&DB.upsertUnit) DB.upsertUnit(s); } const emp = {id:uid("p"),cliente:cid,nome:a[0],email:a[1]||"",cargo:a[2]||"",setor:s?s.id:"",gestor:s?s.gestor:"",admissao:a[4]||iso(HOJE),vinculo:"CLT",status:"Ativo",nivel:""}; S.colaboradores.push(emp); if (typeof DB!=="undefined"&&DB.upsertEmployee) DB.upsertEmployee(emp); n++; }); logA("Importou colaboradores (CSV)", cliNome(cid)+" · "+n); closeModal(); save(); render(true); toast(n+" colaboradores importados"); },
 "pes-novo": el => {
   const cid = el.dataset.c || S.clienteSel || (S.clientes[0]&&S.clientes[0].id) || "";
   if (!cid){ modal(`<div class="row between"><h2>Novo colaborador</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted">Cadastre um cliente antes de adicionar colaboradores.</p><div class="row"><button class="btn" data-act="close">Fechar</button><button class="btn primary" data-act="cli-novo">Cadastrar cliente</button></div>`); return; }
   const cgs = ensureCargosPadrao(cid).map(g=>g.nome);
   const flds = [
     ...(!el.dataset.c&&S.clientes.length>1?[{k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS(),req:1}]:[]),
     {k:"foto",l:"Foto do colaborador",t:"avatar_photo"},
     {k:"nome",l:"Nome",req:1},
     {k:"email",l:"E-mail",t:"email",help:"Necessário caso o colaborador tenha acesso à plataforma para receber convite."},
     {k:"whats",l:"WhatsApp / Telefone",t:"telbr"},
     {k:"cargo",l:"Cargo",t:"select",o:cgs},
     {k:"setor",l:"Departamento",t:"select",o:S.setores.filter(s=>s.cliente===cid).map(s=>[s.id,s.nome])},
     {k:"gestor",l:"Gestor",t:"select",o:GESTOR_OPTS(cid),help:"Lista colaboradores ativos com cargo de gestor/liderança."},
     {k:"admissao",l:"Admissão",t:"date"},
     {k:"vinculo",l:"Vínculo",t:"select",o:["CLT","PJ","Estágio","Temporário"]},
     {k:"temAcesso",l:"Acesso à plataforma",t:"check",cl:"Sim, este colaborador tem acesso à plataforma (enviar convite de ativação)",full:1},
     {k:"obs",l:"Observações",t:"textarea"}
   ];
   openForm("Novo colaborador", flds, {cliente:cid,admissao:iso(HOJE),vinculo:"CLT",temAcesso:false}, v=>{
     if (v.temAcesso && !v.email){ toast("Informe o e-mail para liberar o acesso à plataforma."); return false; }
     const emp = {...v,id:uid("p"),cliente:v.cliente||cid,status:"Ativo"};
     S.colaboradores.push(emp); logA("Cadastrou colaborador", v.nome);
     if (typeof DB!=="undefined"&&DB.upsertEmployee) DB.upsertEmployee(emp);
     if (emp.temAcesso){
       modal(`<div class="row between"><h2>Colaborador salvo com acesso à plataforma</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
       <div class="banner info" data-modal-guide="1" style="margin:10px 0 14px;padding:10px 12px;font-size:12.5px"><span><b>Próximo passo:</b> Clique no botão abaixo para enviar o convite por e-mail para <b>${esc(emp.nome)}</b> (${esc(emp.email)}) ativar a conta e responder pesquisas/avaliações.</span></div>
       <div class="row between" style="margin-top:12px"><button class="btn" data-act="close">Enviar depois</button><button class="btn primary" data-act="pes-convidar" data-id="${esc(emp.id)}">${ico("send",15)} Enviar convite por e-mail</button></div>`);
       return "keep_modal";
     }
   }, {wide:true});
 },
 "pes-edit": el => {
   const p = PES(el.dataset.id); if (!p) return;
   const cgs = ensureCargosPadrao(p.cliente).map(g=>g.nome);
   if (p.cargo && !cgs.includes(p.cargo)) cgs.unshift(p.cargo);
   openForm("Editar colaborador",[
     {k:"foto",l:"Foto do colaborador",t:"avatar_photo"},
     {k:"nome",l:"Nome",req:1},
     {k:"email",l:"E-mail",t:"email"},
     {k:"whats",l:"WhatsApp / Telefone",t:"telbr"},
     {k:"cargo",l:"Cargo",t:"select",o:cgs},
     {k:"setor",l:"Departamento",t:"select",o:S.setores.filter(s=>s.cliente===p.cliente).map(s=>[s.id,s.nome])},
     {k:"gestor",l:"Gestor",t:"select",o:GESTOR_OPTS(p.cliente,p.id),help:"Lista colaboradores ativos com cargo de gestor/liderança."},
     {k:"admissao",l:"Admissão",t:"date"},
     {k:"vinculo",l:"Vínculo",t:"select",o:["CLT","PJ","Estágio","Temporário"]},
     {k:"temAcesso",l:"Acesso à plataforma",t:"check",cl:"Sim, este colaborador tem acesso à plataforma",full:1},
     {k:"obs",l:"Observações",t:"textarea"}
   ],p,v=>{
     if (v.temAcesso && !v.email){ toast("Informe o e-mail para liberar o acesso à plataforma."); return false; }
     const ativouAgora = v.temAcesso && !p.convidadoEm;
     Object.assign(p,v);
     if (typeof DB!=="undefined"&&DB.upsertEmployee) DB.upsertEmployee(p);
     if (ativouAgora){
       modal(`<div class="row between"><h2>Acesso habilitado para ${esc(p.nome)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
       <div class="banner info" data-modal-guide="1" style="margin:10px 0 14px;padding:10px 12px;font-size:12.5px"><span>Envie o convite por e-mail para <b>${esc(p.email)}</b> para que o colaborador ative sua conta.</span></div>
       <div class="row between" style="margin-top:12px"><button class="btn" data-act="close">Fechar</button><button class="btn primary" data-act="pes-convidar" data-id="${esc(p.id)}">${ico("send",15)} Enviar convite por e-mail</button></div>`);
       return "keep_modal";
     }
   }, {wide:true});
 },
 "pes-convidar": async el => {
   const p = PES(el.dataset.id); if (!p) return;
   if (!p.email){ toast("Cadastre um e-mail válido para este colaborador antes de enviar o convite."); return; }
   try {
     if (typeof SB !== "undefined" && SB.ok && SB.client){
       await SB.client.rpc("tenant_invite", {p_email:p.email, p_perfil:"respondente"});
       try { await SB.client.functions.invoke("nx-email", {body:{to:p.email, subject:"Convite de acesso · NexusConsulting", text:`Olá ${p.nome},\n\nVocê foi convidado para acessar a plataforma NexusConsulting e responder suas pesquisas e avaliações.\nAcesse: ${location.origin} e crie/ative sua conta usando o e-mail ${p.email}.`}}); } catch(_){}
     }
     if (!S.usuarios.some(u => (u.email||"").toLowerCase() === p.email.toLowerCase())){
       S.usuarios.push({id:uid("u"), nome:p.nome, email:p.email, perfil:"Respondente", clientes:cliNome(p.cliente), mfa:false, ultimo:"", convite:true});
     }
     p.temAcesso = true;
     p.convidadoEm = iso(HOJE);
     logA("Enviou convite por e-mail ao colaborador", p.nome + " (" + p.email + ")");
     save(); closeModal(); render(true);
     toast("Convite enviado por e-mail para " + p.email);
   } catch(e){ toast("Erro ao enviar convite: " + (e.message || e)); }
 },
 "pes-toggle": el => { const p = PES(el.dataset.id); p.status = p.status==="Ativo"?"Inativo":"Ativo"; logA((p.status==="Ativo"?"Reativou":"Inativou")+" colaborador", p.nome); if (typeof DB!=="undefined"&&DB.upsertEmployee) DB.upsertEmployee(p); save(); render(true); toast(p.status==="Inativo"?"Inativo: mantém histórico e sai de novos ciclos (RN-02)":"Colaborador reativado"); },
 "contrato-novo": el => openForm("Novo contrato", CT_FIELDS(), {cliente:el.dataset.c||S.clienteSel,tipo:"Projeto",status:"Rascunho",inicio:iso(HOJE),fim:addM(6),reajuste:"IPCA",numero:"NX-"+HOJE.getFullYear()+"-"+String(S.contratos.length+1).padStart(3,"0")}, v => { const c = {...v,id:uid("ct"),parcelas:[],aditivos:[],signatarios:[{nome:S.tenant.consultor,status:"Pendente"},{nome:(CLI(v.cliente)||{}).respLegal||"Cliente",status:"Pendente"}],hash:"",horasUsadas:v.horasUsadas||0}; S.contratos.unshift(c); marcarReal(); logA("Criou contrato",c.numero); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(c); setTimeout(()=>go("contrato-"+c.id),50); }, {wide:true}),
 "contrato-edit": el => { const c = S.contratos.find(x=>x.id===el.dataset.id); openForm("Editar contrato", CT_FIELDS(), c, v => { Object.assign(c, v); logA("Editou contrato", c.numero); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(c); }, {wide:true}); },
 "aditivo-novo": el => { const c = S.contratos.find(x=>x.id===el.dataset.id); openForm("Novo aditivo",[{k:"motivo",l:"Motivo",req:1,full:1},{k:"novoValor",l:"Novo valor (R$)",t:"number",req:1},{k:"novoFim",l:"Novo prazo",t:"date",req:1},{k:"aprovador",l:"Aprovador",req:1}],{novoValor:c.valor,novoFim:c.fim,aprovador:(CLI(c.cliente)||{}).respLegal},v=>{ c.aditivos.push({...v,data:iso(HOJE),anterior:c.valor,fimAnterior:c.fim}); c.valor = v.novoValor; c.fim = v.novoFim; logA("Registrou aditivo", c.numero+" · "+v.motivo); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(c); },{intro:"A versão anterior fica preservada no histórico (R-C3)."}); },
 assinar: async el => { const c = S.contratos.find(x=>x.id===el.dataset.id); c.status = "Assinado"; c.signatarios.forEach(s=>s.status="Assinado"); c.hash = await sha256(JSON.stringify({n:c.numero,v:c.valor,i:c.inicio,f:c.fim,s:c.servicos,t:Date.now()})); logA("Registrou assinatura", c.numero); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(c); save(); render(true); toast("Contrato assinado · projetos liberados"); },
 "parc-pagar": el => { const c = S.contratos.find(x=>x.id===el.dataset.ct), p = c.parcelas.find(x=>x.id===el.dataset.id); p.pago = true; p.status = "Pago"; p.pagoEm = iso(HOJE); logA("Baixou parcela", c.numero+" · "+brl(p.valor)); if (typeof DB!=="undefined"&&DB.upsertInstallment) DB.upsertInstallment(c, p); save(); render(true); },
 "parc-nova": el => { const c = S.contratos.find(x=>x.id===el.dataset.id); openForm("Nova parcela",[{k:"data",l:"Vencimento",t:"date",req:1},{k:"valor",l:"Valor (R$)",t:"number",req:1},{k:"marco",l:"Marco / medição"},{k:"nf",l:"NF"}],{data:addM(1)},v=>{ const p = {...v,id:uid("pa"),venc:v.data,pago:false,status:"A vencer"}; c.parcelas.push(p); if (typeof DB!=="undefined"&&DB.upsertInstallment) DB.upsertInstallment(c, p); }); },
 renovar: el => { const c = S.contratos.find(x=>x.id===el.dataset.id); const o = {id:uid("op"),empresa:cliNome(c.cliente),cliente:c.cliente,contato:(CLI(c.cliente)||{}).contato,cargo:"",etapa:"Proposta",valor:Math.round(c.valor*1.05),prob:70,dataPrev:c.fim,origem:"Renovação",resp:S.tenant.consultor,dor:"Renovação do contrato "+c.numero,servicos:c.servicos,concorrente:"",interacoes:[{data:iso(HOJE),tipo:"Renovação",txt:"Proposta de renovação gerada com reajuste estimado de 5%."}]}; S.oportunidades.unshift(o); if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); const p = novaProposta(c.cliente,cliNome(c.cliente),c.servicos,o.id); p.itens.forEach(i=>i.preco=Math.round(i.preco*1.05)); if (typeof DB!=="undefined"&&DB.upsertProposal) DB.upsertProposal(p); save(); tabCRM = "propostas"; go("crm"); setTimeout(()=>abrirProposta(p.id),120); toast("Oportunidade e proposta de renovação criadas"); },
 "op-nova": el => openForm("Nova oportunidade", OP_FIELDS(), {etapa:"Lead",prob:10,resp:S.tenant.consultor||consultoresOpts()[0],dataPrev:addD(30),servicos:el.dataset.s?[el.dataset.s]:[]}, v => { if (v.cliente && !v.empresa) v.empresa = cliNome(v.cliente); const o = {...v,id:uid("op"),prob:v.prob===""?PROB_ETAPA[v.etapa]:v.prob,interacoes:[]}; S.oportunidades.unshift(o); marcarReal(); if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); }, {wide:true}),
 "op-edit": el => { const o = S.oportunidades.find(x=>x.id===el.dataset.id); openForm("Editar oportunidade", OP_FIELDS(), o, v => { Object.assign(o,v); if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); }, {wide:true}); },
 "op-abrir": (el, ev) => { if (ev.target.closest("select")) return; abrirOp(el.dataset.id); },
 "op-proposta": el => { const o = S.oportunidades.find(x=>x.id===el.dataset.id); const p = novaProposta(o.cliente,o.empresa,o.servicos.length?o.servicos:[],o.id); if (["Lead","Qualificação","Diagnóstico inicial"].includes(o.etapa)){ o.etapa = "Proposta"; o.prob = 50; if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); } if (typeof DB!=="undefined"&&DB.upsertProposal) DB.upsertProposal(p); save(); abrirProposta(p.id); },
 "prop-abrir": el => abrirProposta(el.dataset.id),
 "prop-rm": el => { const p = S.propostas.find(x=>x.id===el.dataset.p); p.itens.splice(+el.dataset.i,1); save(); abrirProposta(p.id); },
 "prop-versao": el => { const p = S.propostas.find(x=>x.id===el.dataset.id); const n = JSON.parse(JSON.stringify(p)); n.id = uid("pr"); delete n.dbId; n.versao = p.versao+1; n.status = "Rascunho"; n.data = iso(HOJE); p.status = "Substituída"; S.propostas.unshift(n); logA("Criou nova versão de proposta", n.numero+" v"+n.versao); if (typeof DB!=="undefined"&&DB.upsertProposal){ DB.upsertProposal(p); DB.upsertProposal(n); } save(); abrirProposta(n.id); render(true); },
 "prop-enviar": el => { const p = S.propostas.find(x=>x.id===el.dataset.id); p.status = "Enviada"; logA("Enviou proposta ao portal", p.numero); if (typeof DB!=="undefined"&&DB.upsertProposal) DB.upsertProposal(p); save(); closeModal(); render(true); toast("Proposta disponível para aprovação no portal do cliente"); },
 "prop-aprovar": el => { const p = S.propostas.find(x=>x.id===el.dataset.id); p.status = "Aprovada"; const o = S.oportunidades.find(x=>x.id===p.oport); if (o){ o.etapa = "Ganho"; o.prob = 100; if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); } logA("Cliente aprovou proposta", p.numero); if (typeof DB!=="undefined"&&DB.upsertProposal) DB.upsertProposal(p); save(); render(true); toast("Proposta aprovada"); },
 "prop-contrato": el => { const p = S.propostas.find(x=>x.id===el.dataset.id); if (!p.cliente){ toast("Cadastre o cliente antes de gerar o contrato"); return; } const c = criarContrato(p.cliente, p.itens.map(i=>i.serv), sum(p.itens,i=>i.qtd*i.preco)); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(c); save(); closeModal(); go("contrato-"+c.id); },
 "prop-copiar": el => { const p = S.propostas.find(x=>x.id===el.dataset.id); copiar(`PROPOSTA ${p.numero} (v${p.versao}) — ${p.empresa}\n\nEscopo: ${p.escopo}\n\nServiços:\n${p.itens.map(i=>`- ${servNome(i.serv)} × ${i.qtd}: ${brl(i.qtd*i.preco)}`).join("\n")}\n\nInvestimento total: ${brl(sum(p.itens,i=>i.qtd*i.preco))}\nPrazo: ${p.prazo}\nPremissas: ${p.premissas}\nCondições: ${p.condicoes}\nValidade: ${fd(p.validade)}\n\n${S.tenant.nome} · ${S.tenant.consultor}`); },
 "serv-novo": () => openForm("Novo serviço", SERV_FIELDS, {status:"Ativo",precoModo:"Por projeto",custoHora:120,formato:"Híbrido"}, v => { const s = {...v,id:uid("s_"),etapas:[],entregaveis:[]}; S.servicos.push(s); if (typeof DB!=="undefined"&&DB.upsertService) DB.upsertService(s); setTimeout(()=>go("servico-"+s.id),50); }, {wide:true}),
 "serv-edit": el => { const s = SERV(el.dataset.id); openForm("Editar serviço", SERV_FIELDS.concat([{k:"entTxt",l:"Entregáveis (um por linha)",t:"textarea"}]), {...s,entTxt:(s.entregaveis||[]).join("\n")}, v => { const {entTxt,...r} = v; Object.assign(s, r); s.entregaveis = entTxt.split("\n").map(x=>x.trim()).filter(Boolean); if (typeof DB!=="undefined"&&DB.upsertService) DB.upsertService(s); }, {wide:true}); },
 "etapa-add": el => { const s = SERV(el.dataset.id); openForm("Novo passo do processo",[{k:"passo",l:"Passo",req:1,full:1},{k:"resp",l:"Responsável"},{k:"prazo",l:"Prazo padrão"},{k:"entrada",l:"Entrada"},{k:"saida",l:"Saída"},{k:"evid",l:"Evidência obrigatória",full:1}],{},v=>{ s.etapas.push(v); }); },
 "etapa-del": el => { SERV(el.dataset.id).etapas.splice(+el.dataset.i,1); save(); render(true); },
 "proj-novo": () => openForm("Novo projeto",[{k:"nome",l:"Nome",req:1,full:1},{k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS(),req:1},{k:"contrato",l:"Contrato",t:"select",o:S.contratos.map(c=>[c.id,c.numero+" · "+cliNome(c.cliente)+" ("+c.status+")"])},{k:"servico",l:"Serviço",t:"select",o:S.servicos.map(s=>[s.id,s.nome])},{k:"resp",l:"Responsável",t:"select",o:consultoresOpts(),blank:false},{k:"inicio",l:"Início",t:"date"},{k:"prazo",l:"Prazo",t:"date"},{k:"risco",l:"Risco",t:"select",o:["Baixo","Médio","Alto"],blank:false}],{cliente:S.clienteSel,resp:S.tenant.consultor||consultoresOpts()[0],inicio:iso(HOJE),prazo:addM(2),risco:"Baixo"},v=>{ const ct = S.contratos.find(c=>c.id===v.contrato); const p = {...v,id:uid("pj"),fase:ct&&ct.status==="Assinado"?"Diagnóstico":"Planejamento",avanco:0,tarefas:[],atas:[]}; S.projetos.unshift(p); if (ct && ct.status!=="Assinado") toast("Contrato não assinado: projeto fica em Planejamento (R-C1)"); marcarReal(); if (typeof DB!=="undefined"&&DB.upsertProject) DB.upsertProject(p); }),
 "proj-edit": el => { const p = S.projetos.find(x=>x.id===el.dataset.id); openForm("Editar projeto",[{k:"nome",l:"Nome",req:1,full:1},{k:"fase",l:"Fase",t:"select",o:FASES_PROJ,blank:false},{k:"risco",l:"Risco",t:"select",o:["Baixo","Médio","Alto"],blank:false},{k:"resp",l:"Responsável"},{k:"prazo",l:"Prazo",t:"date"},{k:"avanco",l:"% avanço",t:"number"}],p,v=>{ Object.assign(p,v); if (typeof DB!=="undefined"&&DB.upsertProject) DB.upsertProject(p); }); },
 timer: el => { const id = el.dataset.id; if (timer && timer.p===id){ const h = Math.max(.25, Math.round((Date.now()-timer.t)/36e5*4)/4); const ct = S.contratos.find(c=>c.id===(S.projetos.find(p=>p.id===id)||{}).contrato); const te = {id:uid("h"),data:iso(HOJE),projeto:id,proj:id,contrato:ct?ct.id:"",horas:h,faturavel:true,desc:"Cronômetro"}; S.horas.push(te); if (ct){ ct.horasUsadas = +((ct.horasUsadas||0)+h).toFixed(2); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(ct); } if (typeof DB!=="undefined"&&DB.upsertTimeEntry) DB.upsertTimeEntry(te); timer = null; save(); render(true); toast(f1(h)+"h apontadas"); } else { timer = {p:id,t:Date.now()}; render(true); toast("Cronômetro iniciado"); } },
 "tar-nova": el => { const p = S.projetos.find(x=>x.id===el.dataset.id); openForm("Nova tarefa",[{k:"titulo",l:"Título",req:1,full:1},{k:"resp",l:"Responsável"},{k:"venc",l:"Vencimento",t:"date",req:1},{k:"prio",l:"Prioridade",t:"select",o:["Alta","Média","Baixa"],blank:false}],{venc:addD(7),prio:"Média",resp:p.resp},v=>{ const t = {...v,id:uid("t"),status:"A fazer"}; p.tarefas.push(t); if (typeof DB!=="undefined"&&DB.upsertTask) DB.upsertTask(p, t); }); },
 "ata-nova": el => { const p = S.projetos.find(x=>x.id===el.dataset.id); openForm("Registro de atendimento",[{k:"tipo",l:"Tipo",t:"select",o:["Reunião de status","Workshop","Sessão de mentoria","Comitê","Entrevista","Devolutiva"],blank:false},{k:"data",l:"Data",t:"date"},{k:"duracao",l:"Duração (min)",t:"number"},{k:"faturavel",l:"Lançar como horas faturáveis",t:"check"},{k:"resumo",l:"Resumo e decisões",t:"textarea",req:1},{k:"acoes",l:"Encaminhamentos (ação, responsável, prazo)",t:"textarea"}],{data:iso(HOJE),duracao:60,faturavel:true},v=>{ p.atas.unshift(v); if (v.faturavel){ const te = {id:uid("h"),data:v.data,projeto:p.id,proj:p.id,contrato:p.contrato||"",horas:(+v.duracao||0)/60,faturavel:true,desc:v.tipo}; S.horas.push(te); if (typeof DB!=="undefined"&&DB.upsertTimeEntry) DB.upsertTimeEntry(te); } }); },
 "ent-novo": el => { const p = S.projetos.find(x=>x.id===el.dataset.id); openForm("Novo entregável",[{k:"nome",l:"Arquivo / entregável",req:1,full:1},{k:"versao",l:"Versão",t:"number"}],{versao:1},v=>{ const ent = {...v,id:uid("e"),cliente:p.cliente,projeto:p.id,status:"Aguardando aprovação",aprovador:"",data:iso(HOJE)}; S.entregaveis.unshift(ent); if (typeof DB!=="undefined"&&DB.upsertDeliverable) DB.upsertDeliverable(ent); }); },
 "ent-aprovar": el => { const e = S.entregaveis.find(x=>x.id===el.dataset.id); e.status = "Aprovado"; e.aprovador = (CLI(e.cliente)||{}).contato||"Cliente"; logA("Cliente aprovou entregável", e.nome); if (typeof DB!=="undefined"&&DB.upsertDeliverable) DB.upsertDeliverable(e); save(); render(true); toast("Entregável aprovado"); },
 "ent-ajuste": el => { const e = S.entregaveis.find(x=>x.id===el.dataset.id); openForm("Solicitar ajuste",[{k:"c",l:"Comentário",t:"textarea",req:1}],{},v=>{ e.status = "Ajustes solicitados"; e.comentario = v.c; logA("Cliente pediu ajuste", e.nome); if (typeof DB!=="undefined"&&DB.upsertDeliverable) DB.upsertDeliverable(e); }); },
 "hora-nova": el => openForm("Lançar horas",[{k:"projeto",l:"Projeto",t:"select",o:S.projetos.map(p=>[p.id,p.nome+" · "+cliNome(p.cliente)]),req:1},{k:"data",l:"Data",t:"date",req:1},{k:"horas",l:"Horas",t:"number",req:1},{k:"faturavel",l:"Faturável",t:"check"},{k:"desc",l:"Atividade",full:1}],{projeto:el.dataset.id||"",data:iso(HOJE),horas:1,faturavel:true},v=>{ const ct = S.contratos.find(c=>c.id===(S.projetos.find(p=>p.id===v.projeto)||{}).contrato); const te = {...v,id:uid("h"),proj:v.projeto,contrato:ct?ct.id:""}; S.horas.push(te); if (ct && v.faturavel){ ct.horasUsadas = +((ct.horasUsadas||0)+v.horas).toFixed(2); if (typeof DB!=="undefined"&&DB.upsertContract) DB.upsertContract(ct); } if (typeof DB!=="undefined"&&DB.upsertTimeEntry) DB.upsertTimeEntry(te); }),
 "ag-novo": () => openForm("Novo compromisso",[{k:"titulo",l:"Título",req:1,full:1},{k:"data",l:"Data",t:"date",req:1},{k:"hora",l:"Hora",t:"time",req:1},{k:"tipo",l:"Tipo",t:"select",o:["Reunião","Sessão","Workshop","Mentoria","Comercial"],blank:false},{k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS()},{k:"local",l:"Local / link"}],{data:iso(HOJE),hora:"09:00",cliente:S.clienteSel},v=>{ const ev = {...v,id:uid("a")}; S.agenda.push(ev); if (typeof DB!=="undefined"&&DB.upsertEvent) DB.upsertEvent(ev); }),
 "ag-del": el => { const id = el.dataset.id; S.agenda = S.agenda.filter(a=>a.id!==id); if (typeof DB!=="undefined"&&DB.delRow) DB.delRow("events", id); save(); render(true); },
 "form-novo": () => { closeModal(); go("assistente-diag"); },
 "form-clonar": el => { const o = formById(el.dataset.id); const f = JSON.parse(JSON.stringify(o)); f.id = uid("f_"); delete f.dbId; delete f.link; f.nome = o.nome+" (personalizado)"; f.versao = 1; f.status = "Rascunho"; S.formularios.push(f); if (typeof DB!=="undefined"&&DB.saveInstrument) DB.saveInstrument(f); save(); go("form-"+f.id); },
 "form-versao": el => { const o = formById(el.dataset.id); const f = JSON.parse(JSON.stringify(o)); f.id = uid("f_"); delete f.dbId; delete f.link; f.versao = o.versao+1; f.status = "Rascunho"; f.origem = o.id; S.formularios.push(f); logA("Criou nova versão de formulário", f.nome+" v"+f.versao); if (typeof DB!=="undefined"&&DB.saveInstrument) DB.saveInstrument(f); save(); go("form-"+f.id); },
 "form-publicar": async el => { const f = formById(el.dataset.id); if (!f.secoes.some(s=>s.perguntas.length)){ toast("Adicione ao menos uma pergunta"); return; } f.status = "Publicado"; logA("Publicou formulário", f.nome+" v"+f.versao); if (typeof DB!=="undefined"&&DB.publishInstrument){ await DB.publishInstrument(f, "Publicado pelo editor"); } save(); render(true); toast("Publicado: esta versão agora é imutável (RN-09)"); },
 "form-link": el => { const f = formById(el.dataset.id); if (typeof modalCompartilhar==="function" && isPub(f)) return modalCompartilhar(f); toast("Publique o diagnóstico para gerar o link público."); },
 "copy-txt": el => copiar(el.dataset.v || el.dataset.t || ""),
 "sec-add": el => { const f = formById(el.dataset.id); openForm("Nova seção",[{k:"nome",l:"Nome",req:1},{k:"dim",l:"Dimensão (para o mapa)"},{k:"peso",l:"Peso",t:"number"}],{peso:1},v=>{ f.secoes.push({...v,perguntas:[]}); }); },
 "sec-del": el => { formById(el.dataset.id).secoes.splice(+el.dataset.s,1); save(); render(true); },
 "q-add": el => { const f = formById(el.dataset.id); openForm("Nova pergunta",[{k:"t",l:"Pergunta",req:1,full:1},{k:"tipo",l:"Tipo",t:"select",o:TIPOS_Q,blank:false},{k:"opcoes",l:"Opções (múltipla escolha, separadas por ;)",full:1},{k:"serv",l:"Serviço recomendado se a resposta for fraca",t:"select",o:S.servicos.map(s=>[s.id,s.nome])},{k:"obrig",l:"Obrigatória",t:"check"}],{tipo:"escala5",obrig:true},v=>{ f.secoes[+el.dataset.s].perguntas.push({id:uid("q"),t:v.t,tipo:v.tipo,opcoes:v.opcoes?v.opcoes.split(";").map(x=>x.trim()).filter(Boolean):null,serv:v.serv||null,obrig:v.obrig}); }); },
 "q-del": el => { formById(el.dataset.id).secoes[+el.dataset.s].perguntas.splice(+el.dataset.q,1); save(); render(true); },
 "aplicar-form": el => { const fid = el.dataset.f; const cid = el.dataset.c || S.clienteSel; const f = formById(fid);
   const start = c => { const ct = S.contratos.find(x=>x.cliente===c&&contratoVigente(x)); RUN = {f:fid,c,i:0,resp:(S.rascunhos||{})[fid+c]||{}}; if (!ct && CLI(c) && CLI(c).status==="Ativo") toast("Atenção: cliente sem contrato vigente (R-C5)"); closeModal(); go("aplicar-"+fid); };
   if (cid) start(cid); else openForm("Aplicar "+f.nome,[{k:"c",l:"Cliente",t:"select",o:CLI_OPTS(),req:1}],{},v=>{ setTimeout(()=>start(v.c),30); return true; },{ok:"Iniciar"}); },
 "run-ans": el => { const f = formById(RUN.f), qs = f.secoes.flatMap(s=>s.perguntas); const q = qs[RUN.i]; let v = el.dataset.v; if (["escala5","escala10","nps"].includes(q.tipo)) v = +v; RUN.resp[q.id] = v; S.rascunhos = S.rascunhos||{}; S.rascunhos[RUN.f+RUN.c] = RUN.resp; save(); if (RUN.i < qs.length-1){ RUN.i++; } render(true); },
 "run-prev": () => { runTxt(); RUN.i = Math.max(0,RUN.i-1); render(true); },
 "run-next": () => { runTxt(); RUN.i++; render(true); },
 "run-sair": () => { runTxt(); toast("Respostas salvas; continue depois"); go("diagnosticos"); },
 "run-fim": () => { runTxt(); const a = {id:uid("ap"),form:RUN.f,cliente:RUN.c,data:iso(HOJE),resp:{...RUN.resp}}; S.aplicacoes.push(a); if (a.resp.o24==="Sim"||a.resp.k7!=null) S.consentimentos.unshift({titular:(CLI(RUN.c)||{}).respLegal||"Respondente",cliente:RUN.c,finalidade:formById(RUN.f).nome,versao:"Termo v2.1",data:iso(HOJE),ip:"dispositivo local",base:"Consentimento"}); delete (S.rascunhos||{})[RUN.f+RUN.c]; logA("Concluiu diagnóstico", formById(RUN.f).nome+" · "+cliNome(RUN.c)); RUN = null; marcarReal(); save(); go("diag-"+a.id); },
 "diag-proposta": el => { const a = S.aplicacoes.find(x=>x.id===el.dataset.id); const r = apurar(formById(a.form),a.resp); const servs = a.form==="f_td" ? ["s_td"] : r.servs.slice(0,3); const c = CLI(a.cliente); const o = {id:uid("op"),empresa:c.fantasia,cliente:c.id,contato:c.contato,cargo:"",etapa:"Proposta",valor:sum(servs,s=>(SERV(s)||{}).preco||0),prob:50,dataPrev:addD(21),origem:"Diagnóstico",resp:S.tenant.consultor,dor:r.gaps.slice(0,2).map(g=>g.d).join(", ")||c.dores,servicos:servs,concorrente:"",interacoes:[{data:iso(HOJE),tipo:"Diagnóstico",txt:"Proposta gerada automaticamente a partir do diagnóstico."}]}; S.oportunidades.unshift(o); if (typeof DB!=="undefined"&&DB.upsertOpportunity) DB.upsertOpportunity(o); const p = novaProposta(c.id,c.fantasia,servs,o.id); p.escopo = "A partir do "+formById(a.form).nome+": "+r.gaps.slice(0,3).map(g=>g.q.t).join(" | "); if (typeof DB!=="undefined"&&DB.upsertProposal) DB.upsertProposal(p); save(); tabCRM = "propostas"; go("crm"); setTimeout(()=>abrirProposta(p.id),150); toast("Diagnóstico → proposta pré-preenchida"); },
 "copiar-diag": el => { const a = S.aplicacoes.find(x=>x.id===el.dataset.id), f = formById(a.form), r = apurar(f,a.resp); copiar(`${f.nome} — ${cliNome(a.cliente)} (${fd(a.data)})\nÍndice geral: ${pct(r.pctGeral)} · ${nivelMat(r.geral)}\n\nPor dimensão:\n${Object.entries(r.por).map(([d,v])=>`- ${d}: ${f1(v)} (${nivelMat(v)})`).join("\n")}\n\nLacunas:\n${r.gaps.slice(0,8).map(g=>"- "+g.q.t).join("\n")}\n\nServiços recomendados:\n${r.servs.map(s=>"- "+servNome(s)).join("\n")}`); },
 "ia-diag": el => { const a = S.aplicacoes.find(x=>x.id===el.dataset.id); IAst = {p:0,c:a.cliente,out:"",busy:false}; go("ia"); setTimeout(()=>runIA(PROMPTS_IA[0].p, ctxIA("diagnostico",a.cliente)),100); },
 "ia-ciclo": el => { const cy = S.ciclos.find(x=>x.id===el.dataset.id); IAst = {p:1,c:cy.cliente,out:"",busy:false}; go("ia"); setTimeout(()=>runIA(PROMPTS_IA[1].p, ctxIA("ciclo",cy.cliente)),100); },
 "ia-pdi": el => { const cy = S.ciclos.find(x=>x.id===el.dataset.c), r = idsPessoa(cy,el.dataset.id), p = PES(el.dataset.id); IAst = {p:2,c:cy.cliente,out:"",busy:false}; go("ia"); setTimeout(()=>runIA(PROMPTS_IA[2].p, JSON.stringify({pessoa:p.nome,cargo:p.cargo,ids_por_dimensao:Object.fromEntries(SINAPSE.map(d=>[d.nome,+r.por[d.id].toFixed(2)])),classificacao:r.classe.n})),100); },
 "ia-nr": el => { IAst = {p:4,c:el.dataset.v,out:"",busy:false}; go("ia"); setTimeout(()=>runIA(PROMPTS_IA[4].p, ctxIA("nr01",el.dataset.v)),100); },
 "ia-ctx": el => { IAst = {p:+el.dataset.p,c:el.dataset.c,out:"",busy:false}; go("ia"); },
 "ia-p": el => { IAst.p = +el.dataset.i; IAst.out = ""; render(true); },
 "ia-run": () => runIA($("#iaPrompt").value, ctxIA(PROMPTS_IA[IAst.p].ctx, IAst.c)),
 "ia-copy-prompt": () => copiar($("#iaPrompt").value+"\n\nDados (JSON):\n"+ctxIA(PROMPTS_IA[IAst.p].ctx, IAst.c)),
 "ia-copy-out": () => copiar($("#iaOut").value),
 "ciclo-novo": el => {
   const cid = el.dataset.c || S.clienteSel || "";
   const colabs = cid ? S.colaboradores.filter(p=>p.cliente===cid&&p.status==="Ativo") : S.colaboradores.filter(p=>p.status==="Ativo");
   if (!colabs.length){
     const targetCid = cid || (S.clientes[0]&&S.clientes[0].id) || "";
     modal(`<div class="row between"><h2>Novo ciclo de avaliação</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
     <div class="banner warn" style="margin:12px 0"><span><b>Nenhum colaborador cadastrado${cid?" para este cliente":""}.</b> Só é possível criar um novo ciclo de avaliação depois que cadastrar colaboradores.</span></div>
     <div class="row between"><button class="btn" data-act="close">Fechar</button>${targetCid?`<button class="btn primary" data-act="pes-novo" data-c="${esc(targetCid)}">${ico("plus")} Cadastrar colaboradores</button>`:`<button class="btn primary" data-act="cli-novo">${ico("plus")} Cadastrar cliente primeiro</button>`}</div>`);
     return;
   }
   openForm("Novo ciclo de avaliação",[{k:"nome",l:"Nome",req:1,full:1},{k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS(),req:1},{k:"tipo",l:"Tipo",t:"select",o:["90°","180°","360°","Personalizada"],blank:false},{k:"modelo",l:"Modelo de formulário",t:"select",o:["SINAPSE 180°","SINAPSE 360°"],blank:false},{k:"periodo",l:"Período"},{k:"prazo",l:"Prazo",t:"date",req:1},{k:"pg",l:"Peso gestor (%)",t:"number"},{k:"pa",l:"Peso auto (%)",t:"number"},{k:"pp",l:"Peso pares (%)",t:"number"},{k:"ps",l:"Peso subordinados (%)",t:"number"}],{cliente:cid||(S.clientes[0]&&S.clientes[0].id)||"",tipo:"180°",modelo:"SINAPSE 180°",prazo:addD(30),pg:70,pa:30,pp:0,ps:0,periodo:"Jan-Dez "+HOJE.getFullYear()},v=>{
     if ((+v.pg)+(+v.pa)+(+v.pp)+(+v.ps)!==100){ toast("Os pesos precisam somar 100% (RN-03)"); return false; }
     const parts = S.colaboradores.filter(p=>p.cliente===v.cliente&&p.status==="Ativo").map(p=>p.id);
     if (!parts.length){ toast("Só é possível criar um novo ciclo de avaliação depois que cadastrar colaboradores ativos para este cliente."); return false; }
     const av = {}; parts.forEach(p=>av[p]={gestor:null,auto:null,calib:null,liberado:false,potencial:2,comentarios:[]});
     const cy = {id:uid("cy"),nome:v.nome,cliente:v.cliente,tipo:v.tipo,modelo:v.modelo,periodo:v.periodo,prazo:v.prazo,pesos:{gestor:+v.pg,auto:+v.pa,pares:+v.pp,sub:+v.ps},status:"Em andamento",participantes:parts,av,minRespondentes:3};
     S.ciclos.unshift(cy); logA("Abriu ciclo de avaliação", cy.nome); marcarReal(); if (typeof DB!=="undefined"&&DB.upsertCycle) DB.upsertCycle(cy); setTimeout(()=>go("ciclo-"+cy.id),50);
   },{intro:"Regras: participantes ativos e pesos somando 100% (RN-03)."});
 },
 "ciclo-status": el => { const cy = S.ciclos.find(x=>x.id===el.dataset.id); cy.status = el.dataset.v; if (typeof DB!=="undefined"&&DB.upsertCycle) DB.upsertCycle(cy); save(); render(true); },
 "ciclo-part-status": el => {
   const cy = S.ciclos.find(x=>x.id===el.dataset.c), p = PES(el.dataset.id);
   if (!cy || !p) return;
   const a = cy.av[p.id] = cy.av[p.id] || {gestor:null, auto:null, calib:null, liberado:false, potencial:2, comentarios:[]};
   const curAuto = a.auto ? "Recebida" : (a.autoStatus === "Dispensada" ? "Dispensada" : "Pendente");
   const curGest = a.gestor ? "Recebida" : (a.gestorStatus === "Dispensada" ? "Dispensada" : "Pendente");
   openForm("Alterar status no ciclo — " + p.nome, [
     {k:"autoSt",l:"Status da Autoavaliação",t:"select",o:["Pendente","Dispensada","Recebida"],blank:false,help:"Marque como Dispensada para remover da lista de pendentes ou Pendente para aguardar resposta."},
     {k:"gestSt",l:"Status da Avaliação do Gestor",t:"select",o:["Pendente","Dispensada","Recebida"],blank:false,help:"Marque como Dispensada caso o gestor não precise avaliar esta pessoa neste ciclo."},
     {k:"dispensado",l:"Dispensar participante deste ciclo",t:"check",help:"Remove o participante das pendências sem apagar o cadastro do colaborador."}
   ], {autoSt:curAuto, gestSt:curGest, dispensado:!!a.dispensado}, v => {
     const mkBase = () => Object.fromEntries(SINAPSE.map(d=>[d.id, 3]));
     if (v.autoSt === "Pendente"){ a.auto = null; delete a.autoStatus; }
     else if (v.autoSt === "Dispensada"){ a.auto = null; a.autoStatus = "Dispensada"; }
     else if (v.autoSt === "Recebida"){ if (!a.auto) a.auto = mkBase(); delete a.autoStatus; }
     if (v.gestSt === "Pendente"){ a.gestor = null; delete a.gestorStatus; }
     else if (v.gestSt === "Dispensada"){ a.gestor = null; a.gestorStatus = "Dispensada"; }
     else if (v.gestSt === "Recebida"){ if (!a.gestor) a.gestor = mkBase(); delete a.gestorStatus; }
     a.dispensado = !!v.dispensado;
     logA("Alterou status de participante no ciclo", p.nome + " · " + cy.nome);
     if (typeof DB!=="undefined"&&DB.upsertCycle) DB.upsertCycle(cy);
     save(); render(true);
     toast("Status atualizado para " + p.nome, "ok");
   }, {intro:"Ajuste o status da autoavaliação, da avaliação do gestor ou dispense o participante deste ciclo."});
 },
 "ciclo-part-del": el => {
   const cy = S.ciclos.find(x=>x.id===el.dataset.c), p = PES(el.dataset.id);
   if (!cy || !p) return;
   confirmar("Remover participante do ciclo?", `Deseja remover <b>${esc(p.nome)}</b> do ciclo <b>${esc(cy.nome)}</b>? O cadastro do colaborador será mantido na empresa.`, "ciclo-part-del-ok", `${cy.id}|${p.id}`, "Remover");
 },
 "ciclo-part-del-ok": el => {
   const [cid, pid] = String(el.dataset.v||"").split("|");
   const cy = S.ciclos.find(x=>x.id===cid); if (!cy) return;
   const nome = pesNome(pid);
   cy.participantes = (cy.participantes || []).filter(x => x !== pid);
   if (cy.av) delete cy.av[pid];
   logA("Removeu participante do ciclo", nome + " · " + cy.nome);
   if (typeof DB!=="undefined"&&DB.upsertCycle) DB.upsertCycle(cy);
   closeModal(); save(); render(true);
   toast(nome + " removido(a) do ciclo", "ok");
 },
 lembrar: el => { const p = PES(el.dataset.id); logA("Enviou lembrete", p.nome); save(); toast("Lembrete registrado para "+p.nome.split(" ")[0]); },
 liberar: el => { const cy = S.ciclos.find(x=>x.id===el.dataset.c); cy.av[el.dataset.id].liberado = true; logA("Liberou resultado individual", pesNome(el.dataset.id)+" · "+cy.nome); save(); render(true); toast("Resultado liberado ao avaliado (RN-07)"); },
 "liberar-todos": el => { const cy = S.ciclos.find(x=>x.id===el.dataset.id); let n = 0; cy.participantes.forEach(p=>{ if (cy.av[p].gestor && !cy.av[p].liberado){ cy.av[p].liberado = true; n++; } }); logA("Liberou resultados em lote", cy.nome+" · "+n); save(); render(true); toast(n+" resultados liberados"); },
 calibrar: el => { const cy = S.ciclos.find(x=>x.id===el.dataset.c), r = idsPessoa(cy,el.dataset.id); openForm("Calibrar — "+pesNome(el.dataset.id),[{k:"nota",l:"Nota calibrada (1-5)",t:"number",req:1},{k:"just",l:"Justificativa",t:"textarea",req:1}],{nota:+r.ids.toFixed(1)},v=>{ if (v.nota<1||v.nota>5){ toast("Nota entre 1 e 5"); return false; } cy.av[el.dataset.id].calib = {nota:v.nota,just:v.just,autor:S.tenant.consultor,data:iso(HOJE),original:+r.ids.toFixed(2)}; logA("Calibrou nota", pesNome(el.dataset.id), v.just); },{intro:`IDS original ${f1(r.ids)}. As respostas originais não são alteradas (RN-06).`}); },
 "pdi-de-aval": el => { const cy = S.ciclos.find(x=>x.id===el.dataset.c), r = idsPessoa(cy,el.dataset.id), p = PES(el.dataset.id); const pior = SINAPSE.slice().sort((a,b)=>r.por[a.id]-r.por[b.id])[0]; const pdi = {id:uid("pdi"),colab:p.id,cliente:p.cliente,competencia:"c9",objetivo:"Evoluir em "+pior.nome+": "+pior.comp[1].toLowerCase(),acoes:[{txt:"Desafio prático: "+pior.comp[0].toLowerCase(),tipo:70,prazo:addD(60),status:"A fazer"},{txt:"Mentoria quinzenal com o gestor",tipo:20,prazo:addD(90),status:"A fazer"},{txt:"Curso/leitura sobre "+pior.nome.toLowerCase(),tipo:10,prazo:addD(45),status:"A fazer"}],resp:p.gestor?pesNome(p.gestor):"Gestor",status:"Ativo",revisao:addD(90)}; S.pdis.unshift(pdi); if (typeof DB!=="undefined"&&DB.upsertPdi) DB.upsertPdi(pdi); save(); tabTD = "pdi"; go("td"); toast("PDI criado a partir da avaliação"); },
 "nb-q": (el, ev) => { if (ev.target.closest(".pchip")) return; const q = NINEBOX[+el.dataset.r][+el.dataset.c]; modal(`<div class="row between"><h2>${q.n}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p>${q.a}</p><p class="xs muted">Sugestões de PDI, mentoria, treinamento, sucessão ou retenção. A posição não decide promoção ou desligamento.</p>`); },
 "nb-move": el => { const pid = el.dataset.id; openForm("Comitê de talentos — "+pesNome(pid),[{k:"q",l:"Quadrante",t:"select",o:NINEBOX.flatMap((row,r)=>row.map((q,c)=>[r+"-"+c,q.n])),req:1},{k:"just",l:"Justificativa (registrada em ata)",t:"textarea",req:1}],{},v=>{ const [r,c] = v.q.split("-").map(Number); S.ninebox.push({ciclo:nbCiclo,colab:pid,row:r,col:c,just:v.just,data:iso(HOJE)}); const cy = S.ciclos.find(x=>x.id===nbCiclo); if (cy && cy.av[pid]) cy.av[pid].potencial = 3-r; logA("Ajustou 9 Box em comitê", pesNome(pid)+" → "+NINEBOX[r][c].n, v.just); }); },
 "disc-novo": () => openForm("Aplicar DISC",[{k:"p",l:"Pessoa",t:"select",o:PES_OPTS(S.clienteSel),req:1}],{},v=>{ DRUN = {colab:v.p,i:0,ans:[]}; setTimeout(()=>go("disc"),30); return true; },{ok:"Iniciar (12 blocos, ~6 min)"}),
 "disc-m": el => { const a = DRUN.ans[DRUN.i] = DRUN.ans[DRUN.i]||{}; a.m = +el.dataset.k; if (a.l===a.m) a.l = null; render(true); },
 "disc-l": el => { const a = DRUN.ans[DRUN.i] = DRUN.ans[DRUN.i]||{}; a.l = +el.dataset.k; if (a.l===a.m) a.m = null; render(true); },
 "disc-prev": () => { DRUN.i--; render(true); }, "disc-next": () => { DRUN.i++; render(true); }, "disc-sair": () => { DRUN = null; render(); },
 "disc-fim": () => salvarDISC(),
 "disc-ver": el => discModal(S.disc.find(d=>d.id===el.dataset.id)),
 "mx-sel": el => { mxSelId = el.dataset.id; render(true); },
 "mx-nova": () => {
   const flds = [
     {k:"nome",l:"Nome da matriz",req:1,help:"Ex.: Matriz Liderança, Matriz Operacional, Matriz Comportamental."},
     {k:"cliente",l:"Abrangência / Cliente",t:"select",o:[["__global__","Global (todos os clientes)"],...CLI_OPTS()],blank:false,req:1,help:"Global fica disponível em todos os clientes; ou vincule a um cliente específico."},
     {k:"eixoX",l:"Disposição dos eixos",t:"select",o:[["comp","Competências no eixo X · Cargos no eixo Y"],["cargo","Cargos no eixo X · Competências no eixo Y"]],blank:false,req:1,help:"Define o que aparece nas colunas (eixo X) e nas linhas (eixo Y). Você pode inverter depois."}
   ];
   openForm("Nova matriz de cargo × competência", flds, {cliente:S.clienteSel||"__global__", eixoX:"comp"}, v=>{
     const isGlobal = v.cliente==="__global__" || !v.cliente;
     const m = {id:uid("mx"), nome:v.nome, cliente:isGlobal?"":v.cliente, eixoX:v.eixoX||"comp", cargos:[], comps:[], valores:{}};
     ensureMatrizes().push(m);
     mxSelId = m.id;
     logA("Criou matriz de competências", m.nome);
   }, {intro:"<b>Orientação:</b> Crie uma nova matriz para cruzar cargos e competências. Depois de salvar, arraste as competências e cargos disponíveis para dentro da matriz."});
 },
 "mx-edit": el => {
   const m = ensureMatrizes().find(x=>x.id===el.dataset.id); if (!m) return;
   const flds = [
     {k:"nome",l:"Nome da matriz",req:1,help:"Nome identificador desta matriz."},
     {k:"cliente",l:"Abrangência / Cliente",t:"select",o:[["__global__","Global (todos os clientes)"],...CLI_OPTS()],blank:false,req:1,help:"Global ou exclusiva de um cliente."},
     {k:"eixoX",l:"Disposição dos eixos",t:"select",o:[["comp","Competências no eixo X · Cargos no eixo Y"],["cargo","Cargos no eixo X · Competências no eixo Y"]],blank:false,req:1,help:"Define colunas (eixo X) e linhas (eixo Y)."}
   ];
   openForm("Editar matriz", flds, {...m, cliente:m.cliente||"__global__"}, v=>{
     const isGlobal = v.cliente==="__global__" || !v.cliente;
     m.nome = v.nome; m.cliente = isGlobal?"":v.cliente; m.eixoX = v.eixoX||"comp";
     logA("Editou matriz de competências", m.nome);
   }, {del:"mx-del", intro:"<b>Orientação:</b> Altere o nome, a abrangência ou a disposição dos eixos (X/Y) desta matriz."});
 },
 "mx-del": el => {
   const m = ensureMatrizes().find(x=>x.id===el.dataset.id); if (!m) return;
   if (!confirm(`Remover a matriz "${m.nome}"?`)) return;
   S.matrizes = S.matrizes.filter(x=>x.id!==m.id);
   if (mxSelId===m.id) mxSelId = null;
   logA("Removeu matriz de competências", m.nome);
   closeModal(); save(); render(true); toast("Matriz removida");
 },
 "mx-swap": el => {
   const m = ensureMatrizes().find(x=>x.id===el.dataset.id); if (!m) return;
   m.eixoX = m.eixoX === "cargo" ? "comp" : "cargo";
   save(); render(true); toast(m.eixoX==="cargo" ? "Eixos invertidos: Cargos (X) × Competências (Y)" : "Eixos invertidos: Competências (X) × Cargos (Y)");
 },
 "mx-add-item": el => {
   const m = ensureMatrizes().find(x=>x.id===mxSelId); if (!m) return;
   const t = el.dataset.t, id = el.dataset.id;
   if (t==="comp" && !m.comps.includes(id)) m.comps.push(id);
   if (t==="cargo" && !m.cargos.includes(id)) m.cargos.push(id);
   save(); render(true);
 },
 "mx-rm-item": el => {
   const m = ensureMatrizes().find(x=>x.id===mxSelId); if (!m) return;
   const t = el.dataset.t, id = el.dataset.id;
   if (t==="comp") m.comps = (m.comps||[]).filter(x=>x!==id);
   if (t==="cargo") m.cargos = (m.cargos||[]).filter(x=>x!==id);
   save(); render(true);
 },
 "mx-set": el => {
   const g = S.cargos.find(x=>x.id===el.dataset.g); if (!g) return;
   const m = ensureMatrizes().find(x=>x.id===(el.dataset.m||mxSelId));
   const cid = el.dataset.c, key = g.id+"::"+cid;
   const cur = (m && m.valores && m.valores[key] != null) ? m.valores[key] : (g.comps[cid]||0);
   const v = cur + 1;
   if (v > 5){ delete g.comps[cid]; if (m && m.valores) delete m.valores[key]; }
   else { g.comps[cid] = v; if (m){ m.valores = m.valores||{}; m.valores[key] = v; } }
   save(); render(true);
 },
 "cargo-novo": () => {
   const flds = [
     {k:"nome",l:"Cargo",req:1,help:"Nome oficial do cargo na estrutura (ex.: CEO, Gerente Comercial, Analista de RH)."},
     {k:"cliente",l:"Abrangência / Cliente",t:"select",o:[["__global__","Global (todos os clientes)"],...CLI_OPTS()],blank:false,req:1,help:"Global fica disponível para todos os clientes; ou vincule apenas ao cliente selecionado."},
     {k:"nivel",l:"Nível",t:"select",o:NIVEIS_CARGO,blank:false,req:1,help:"Classificação na estrutura: Executivo, Estratégico, Tático ou Operacional."},
     {k:"cbo",l:"CBO",help:"Código Brasileiro de Ocupações (opcional, ex.: 1231-05) para referência legal."},
     {k:"faixaMin",l:"Faixa mínima (R$)",t:"number",help:"Piso salarial do cargo (menor valor da tabela)."},
     {k:"faixaMid",l:"Ponto médio (R$)",t:"number",help:"Salário de referência (100% do compa-ratio)."},
     {k:"faixaMax",l:"Faixa máxima (R$)",t:"number",help:"Teto salarial previsto para o cargo."},
     {k:"desc",l:"Descrição, requisitos e responsabilidades",t:"textarea",help:"Descreva missão, entregas principais, formação e requisitos do cargo."}
   ];
   const defCli = S.clienteSel || "__global__";
   openForm("Novo cargo", flds, {cliente:defCli, nivel:"Operacional"}, v=>{
     const isGlobal = v.cliente === "__global__" || !v.cliente;
     const g = {...v, id:uid("cg"), cliente:isGlobal?"":v.cliente, global:isGlobal, comps:{}};
     S.cargos.push(g);
     if (typeof DB!=="undefined"&&DB.upsertJobRole && !isGlobal) DB.upsertJobRole(g);
     logA("Cadastrou cargo", g.nome + (isGlobal?" (Global)":""));
   }, {wide:true, intro:"<b>Orientação:</b> Cadastre cargos <b>Globais</b> (reutilizáveis em qualquer cliente) ou exclusivos de um cliente. O <b>Nível</b> define a camada organizacional (Executivo, Estratégico, Tático ou Operacional) e as <b>Faixas salariais</b> alimentam o cálculo de compa-ratio."});
 },
 "cargo-edit": el => {
   const g = S.cargos.find(x=>x.id===el.dataset.id); if (!g) return;
   const flds = [
     {k:"nome",l:"Cargo",req:1,help:"Nome oficial do cargo na estrutura."},
     {k:"cliente",l:"Abrangência / Cliente",t:"select",o:[["__global__","Global (todos os clientes)"],...CLI_OPTS()],blank:false,req:1,help:"Global fica disponível para todos os clientes; ou vincule apenas a um cliente."},
     {k:"nivel",l:"Nível",t:"select",o:NIVEIS_CARGO,blank:false,req:1,help:"Classificação na estrutura: Executivo, Estratégico, Tático ou Operacional."},
     {k:"cbo",l:"CBO",help:"Código Brasileiro de Ocupações (opcional)."},
     {k:"faixaMin",l:"Faixa mínima (R$)",t:"number",help:"Piso salarial do cargo."},
     {k:"faixaMid",l:"Ponto médio (R$)",t:"number",help:"Salário de referência (100% do compa-ratio)."},
     {k:"faixaMax",l:"Faixa máxima (R$)",t:"number",help:"Teto salarial previsto para o cargo."},
     {k:"desc",l:"Descrição, requisitos e responsabilidades",t:"textarea",help:"Missão, entregas, formação e requisitos do cargo."}
   ];
   const vals = {...g, cliente:(!g.cliente || g.global) ? "__global__" : g.cliente, nivel: NIVEIS_CARGO.includes(g.nivel) ? g.nivel : "Operacional"};
   openForm("Editar cargo", flds, vals, v=>{
     const isGlobal = v.cliente === "__global__" || !v.cliente;
     Object.assign(g, v, {cliente:isGlobal?"":v.cliente, global:isGlobal});
     if (typeof DB!=="undefined"&&DB.upsertJobRole && !isGlobal) DB.upsertJobRole(g);
     logA("Editou cargo", g.nome);
   }, {wide:true, del:"cargo-del", intro:"<b>Orientação:</b> Atualize a abrangência (Global ou cliente específico), o nível organizacional (Executivo, Estratégico, Tático ou Operacional), as faixas salariais e a descrição do cargo."});
 },
 "cargo-del": el => {
   const g = S.cargos.find(x=>x.id===el.dataset.id); if (!g) return;
   if (!confirm(`Remover o cargo "${g.nome}"?`)) return;
   S.cargos = S.cargos.filter(x=>x.id!==g.id);
   (S.matrizes||[]).forEach(m=>{ m.cargos = (m.cargos||[]).filter(id=>id!==g.id); });
   if (typeof DB!=="undefined"&&DB.delRow) DB.delRow("job_roles", g.dbId || g.id);
   logA("Removeu cargo", g.nome);
   closeModal(); save(); render(true); toast("Cargo removido");
 },
 "tr-novo": () => {
   const profs = (S.usuarios||[]).filter(u => /^professor$/i.test(String(u.perfil||""))).map(u => [u.nome, u.nome + (u.email ? " ("+u.email+")" : "")]);
   openForm("Novo treinamento / turma",[
     {k:"tema",l:"Tema",req:1,full:1},
     {k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS(),req:1},
     {k:"data",l:"Data",t:"date"},
     {k:"carga",l:"Carga horária",t:"number"},
     {k:"instrutor",l:"Instrutor (Professor)",t:"combo",o:profs,ph:"Buscar professor cadastrado...",emptyTxt:"Nenhum usuário com perfil Professor. Cadastre em Administração → Usuários.",help:"Lista usuários com perfil Professor cadastrados em Administração → Usuários."},
     {k:"modalidade",l:"Modalidade",t:"select",o:["Presencial","Online","Híbrido"]},
     {k:"custo",l:"Custo (R$)",t:"number"},
     {k:"competencia",l:"Competência-alvo",t:"select",o:COMPETENCIAS.map(c=>[c.id,c.nome])},
     {k:"inscritos",l:"Inscritos",t:"number"},
     {k:"obrig",l:"Treinamento obrigatório (NR/compliance)",t:"check"},
     {k:"validade",l:"Validade do certificado",t:"date"}
   ],{cliente:S.clienteSel,data:addD(14),carga:8,inscritos:20},v=>{ const tr = {...v,id:uid("tr"),presentes:0,reacao:null,aprendizagem:null,comportamento:null,resultado:""}; S.treinamentos.unshift(tr); if (typeof DB!=="undefined"&&DB.upsertTraining) DB.upsertTraining(tr); });
 },
 "tr-edit": el => { const t = S.treinamentos.find(x=>x.id===el.dataset.id); openForm("Turma — "+t.tema,[{k:"presentes",l:"Presentes (lista/QR Code)",t:"number"},{k:"inscritos",l:"Inscritos",t:"number"},{k:"reacao",l:"1 · Reação (0-10)",t:"number"},{k:"aprendizagem",l:"2 · Aprendizagem (% acerto)",t:"number"},{k:"comportamento",l:"3 · Comportamento (% aplicando em 30/90 dias)",t:"number"},{k:"resultado",l:"4 · Resultado (indicador de negócio)",full:1},{k:"validade",l:"Validade do certificado",t:"date"}],t,v=>{ ["reacao","aprendizagem","comportamento"].forEach(k=>{ if (v[k]==="") v[k] = null; }); Object.assign(t,v); if (typeof DB!=="undefined"&&DB.upsertTraining) DB.upsertTraining(t); }); },
 "pdi-novo": () => openForm("Novo PDI",[{k:"colab",l:"Pessoa",t:"select",o:PES_OPTS(S.clienteSel),req:1},{k:"competencia",l:"Competência",t:"select",o:COMPETENCIAS.map(c=>[c.id,c.nome]),req:1},{k:"objetivo",l:"Objetivo",req:1,full:1},{k:"a70",l:"Ação 70 (prática no trabalho)",full:1},{k:"a20",l:"Ação 20 (relações: mentoria, feedback)",full:1},{k:"a10",l:"Ação 10 (curso, leitura)",full:1},{k:"resp",l:"Responsável",req:1},{k:"prazo",l:"Prazo das ações",t:"date",req:1}],{prazo:addD(90),resp:"Gestor imediato"},v=>{ const acoes = [[v.a70,70],[v.a20,20],[v.a10,10]].filter(a=>a[0]).map(([t,tp])=>({txt:t,tipo:tp,prazo:v.prazo,status:"A fazer"})); if (!acoes.length){ toast("Inclua ao menos uma ação (RN-11)"); return false; } const pdi = {id:uid("pdi"),colab:v.colab,cliente:(PES(v.colab)||{}).cliente,competencia:v.competencia,objetivo:v.objetivo,acoes,resp:v.resp,status:"Ativo",revisao:addD(90)}; S.pdis.unshift(pdi); if (typeof DB!=="undefined"&&DB.upsertPdi) DB.upsertPdi(pdi); }),
 "pdi-abrir": el => { const p = S.pdis.find(x=>x.id===el.dataset.id); modal(`<div class="row between"><div><div class="eyebrow">PDI · revisão ${fd(p.revisao)}</div><h2>${esc(pesNome(p.colab))}</h2><div class="small muted">${esc((COMPETENCIAS.find(c=>c.id===p.competencia)||{}).nome||"")} · ${esc(p.objetivo)}</div></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>${p.acoes.map((a,i)=>`<div class="row nowrap" style="padding:8px 0;border-top:1px solid var(--line)"><span class="pill ${a.tipo===70?"p-acc":a.tipo===20?"p-v":"p-g"}">${a.tipo}</span><div style="flex:1" class="small b">${esc(a.txt)}<div class="xs muted">prazo ${fd(a.prazo)}</div></div><select class="mini" style="width:auto" data-act="pdi-st" data-id="${p.id}" data-i="${i}" aria-label="Status">${["A fazer","Em andamento","Concluída"].map(s=>`<option ${a.status===s?"selected":""}>${s}</option>`).join("")}</select></div>`).join("")}<div class="row between"><span class="xs muted">Responsável: ${esc(p.resp)}</span><button class="btn sm primary" data-act="pdi-revisar" data-id="${p.id}">Registrar revisão trimestral</button></div>`); },
 "pdi-revisar": el => { const p = S.pdis.find(x=>x.id===el.dataset.id); p.revisao = addD(90); logA("Revisou PDI", pesNome(p.colab)); if (typeof DB!=="undefined"&&DB.upsertPdi) DB.upsertPdi(p); save(); closeModal(); render(true); toast("Próxima revisão em 90 dias"); },
 "fb-novo": () => openForm("Registro de 1:1 / feedback",[{k:"colab",l:"Pessoa",t:"select",o:PES_OPTS(S.clienteSel),req:1},{k:"data",l:"Data",t:"date"},{k:"humor",l:"Humor",t:"select",o:["Positivo","Neutro","Preocupado"],blank:false},{k:"topicos",l:"Tópicos",t:"textarea",req:1},{k:"acoes",l:"Combinados",t:"textarea"}],{data:iso(HOJE)},v=>{ S.feedbacks.unshift({...v,id:uid("fb"),cliente:(PES(v.colab)||{}).cliente}); }),
 "nr-cli": el => { nrCli = el.dataset.v; render(true); },
 "nr-versao": async el => { const n = S.nr01.find(x=>x.cliente===el.dataset.v); n.versao++; const h = await sha256(JSON.stringify({s:n.setores,a:n.acoes,v:n.versao})); (n.hashes = n.hashes||[]).push({v:n.versao,h,data:iso(HOJE)}); logA("Emitiu relatório NR-01", cliNome(n.cliente)+" v"+n.versao); save(); render(true); toast("Versão "+n.versao+" registrada com SHA-256"); },
 "nr-acao": el => { const n = S.nr01.find(x=>x.cliente===el.dataset.v); openForm("Ação para o risco",[{k:"risco",l:"Risco",req:1,full:1},{k:"acao",l:"Ação",req:1,full:1},{k:"resp",l:"Responsável",req:1},{k:"prazo",l:"Prazo",t:"date",req:1}],{risco:el.dataset.r,prazo:addD(30)},v=>{ n.acoes.push({...v,status:"A fazer"}); }); },
 "copiar-ind": () => copiar($$("#view table.tbl tbody tr").map(tr=>[...tr.children].map(td=>td.textContent.trim()).join(" | ")).join("\n")),
 "nps-proj": el => { const p = S.projetos.find(x=>x.id===el.dataset.id); modal(`<h2>Quanto você recomendaria nossa consultoria?</h2><p class="small muted">${esc(p.nome)}</p><div class="scale10">${[0,1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="opt" data-act="nps-ok" data-v="${n}"><b>${n}</b></button>`).join("")}</div>`); },
 "nps-ok": el => { S.npsConsultor.push(+el.dataset.v); logA("Cliente respondeu NPS", el.dataset.v); save(); closeModal(); toast("Obrigado pela avaliação!"); },
 "user-novo": () => openForm("Convidar usuário",[{k:"nome",l:"Nome",req:1,help:"Nome completo do usuário."},{k:"email",l:"E-mail",t:"email",req:1,help:"E-mail para login e convite."},{k:"perfil",l:"Perfil",t:"select",o:PERFIS,req:1,help:"Selecione Professor para disponibilizar o usuário como instrutor de treinamentos."}],{perfil:"Consultor"},v=>{ S.usuarios.push({...v,id:uid("u"),clientes:"Todos",mfa:true,ultimo:""}); logA("Convidou usuário", v.nome+" · "+v.email+" ("+v.perfil+")"); toast("Usuário cadastrado"); }),
 anonimizar: el => { const c = S.consentimentos[+el.dataset.i]; const nome = c.titular; c.titular = "Titular anonimizado #"+(+el.dataset.i+1); c.ip = "—"; S.colaboradores.filter(p=>p.nome===nome).forEach(p=>{ p.nome = "Anonimizado "+p.id.slice(-4); p.email = ""; p.status = "Inativo"; if (typeof DB!=="undefined"&&DB.anonymizeEmployee) DB.anonymizeEmployee(p.id); }); logA("Anonimizou titular (direito de exclusão)", c.titular); save(); render(true); toast("Dados anonimizados; agregados preservados (RN-13)"); },
 "doc-novo": el => abrirModalNovoDocumento(el.dataset.c||""),
 "doc-ver": el => abrirModalVerDocumento(el.dataset.id),
 "doc-edit": el => abrirModalEditarDocumento(el.dataset.id),
 "doc-del": el => {
   const d = S.documentos.find(x=>x.id===el.dataset.id); if (!d) return;
   if (!confirm(`Excluir o documento "${d.nome}"?`)) return;
   S.documentos = S.documentos.filter(x=>x.id!==d.id);
   delete _DOC_BLOBS[d.id];
   if (typeof DB!=="undefined"&&DB.delRow) DB.delRow("documents", d.id);
   logA("Excluiu documento", d.nome);
   closeModal(); save(); render(true); toast("Documento excluído");
 },
 "export-json": () => copiar(JSON.stringify(S,null,1)),
 "limpar-exemplo": () => modal(`<h2>Começar com base vazia?</h2><p class="small muted">Remove clientes, contratos, projetos e avaliações de exemplo. Catálogo de serviços, formulários e usuários são mantidos.</p><div class="row between"><button class="btn" data-act="close">Cancelar</button><button class="btn danger" data-act="limpar-ok">Limpar exemplos</button></div>`),
 "limpar-ok": () => { ["clientes","contatos","setores","colaboradores","oportunidades","propostas","contratos","projetos","horas","agenda","ciclos","disc","cargos","salarios","treinamentos","pdis","clima","nr01","entregaveis","consentimentos","aplicacoes","ninebox","feedbacks","mentorias"].forEach(k=>S[k]=[]); S.documentos = S.documentos.filter(d=>!d.cliente); S.npsConsultor = []; S.exemplo = false; S.clienteSel = ""; logA("Limpou dados de exemplo",""); save(); closeModal(); go("painel"); },
 "reset-demo": () => modal(`<h2>Restaurar dados de exemplo?</h2><p class="small muted">Substitui todos os dados atuais pelos dados de demonstração.</p><div class="row between"><button class="btn" data-act="close">Cancelar</button><button class="btn danger" data-act="reset-ok">Restaurar</button></div>`),
 "reset-ok": () => { if (typeof EXIGE_LOGIN !== "undefined" && EXIGE_LOGIN){ closeModal(); return toast("No ambiente conectado não há dados de demonstração."); } S = seedState(); save(); closeModal(); go("painel"); }
};
function runTxt(){ const t = $("#runTxt"); if (t && RUN){ const qs = formById(RUN.f).secoes.flatMap(s=>s.perguntas); RUN.resp[qs[RUN.i].id] = t.value; S.rascunhos = S.rascunhos||{}; S.rascunhos[RUN.f+RUN.c] = RUN.resp; save(); } }

Object.assign(HANDLERS, EXTRA_HANDLERS);
document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]"); if (!el) return;
  const h = HANDLERS[el.dataset.act]; if (!h) return;
  if (el.tagName==="SELECT" || el.tagName==="INPUT" && el.type!=="button") return;
  if (el.tagName==="A" && el.dataset.act!=="close") ev.preventDefault();
  h(el, ev);
});
document.addEventListener("submit", ev => {
  ev.preventDefault(); const f = ev.target;
  if (f.id==="genForm" && FORM_CB) return FORM_CB();
  if (f.dataset.form==="interacao"){ const o = S.oportunidades.find(x=>x.id===f.dataset.id); o.interacoes.push({data:iso(HOJE),tipo:$("#intTipo").value,txt:$("#intTxt").value.trim()}); save(); abrirOp(o.id); render(true); }
});
document.addEventListener("change", ev => {
  const t = ev.target, a = t.dataset.act;
  if (t.id==="selCliente"){ S.clienteSel = t.value; clearAlertasCache(); if (typeof DB!=="undefined"&&DB.savePrefs) DB.savePrefs(null, {clienteSel:t.value}); save(); render(true); return; }
  if (t.id==="selPerfil"){
    if (typeof podeSimularPerfil==="function" && !podeSimularPerfil()){ toast("Seu perfil é definido pelo administrador da empresa."); renderTop(); return; }
    S.perfil = t.value; logA("Pré-visualizou perfil", t.value);
    if (t.value==="RH Cliente"){ if (!S.clienteSel && S.clientes[0]) S.clienteSel = S.clientes[0].id; location.hash = "portal"; }
    else if (t.value==="Respondente") location.hash = "minhas";
    else if (t.value==="Gestor") location.hash = "dashdiag";
    render(); return;
  }
  if (t.id==="fSeg"){ fCli.seg = t.value; render(true); return; }
  if (t.id==="nbSel"){ nbCiclo = t.value; render(true); return; }
  if (t.id==="cut1"||t.id==="cut2"){ nbCut = [+$("#cut1").value||2.5, +$("#cut2").value||3.75]; logA("Alterou cortes do 9 Box (nova versão)", nbCut.join(" / ")); save(); render(true); return; }
  if (t.id==="iaCli"){ IAst.c = t.value; render(true); return; }
  if (t.id==="portalCli"){ S.clienteSel = t.value; save(); render(true); return; }
  if (t.id==="propAdd" && t.value){ const id = $("#modal [data-act=prop-copiar]").dataset.id, p = S.propostas.find(x=>x.id===id); p.itens.push({serv:t.value,qtd:1,preco:(SERV(t.value)||{}).preco||0}); save(); abrirProposta(id); return; }
  if (a==="op-move"){ closeModal(); moverOp(t.dataset.id, t.value); return; }
  if (a==="tar-check"){ const p = S.projetos.find(x=>x.id===t.dataset.p), k = p.tarefas.find(x=>x.id===t.dataset.id); k.status = t.checked?"Concluída":"A fazer"; if (typeof DB!=="undefined"&&DB.upsertTask) DB.upsertTask(p, k); save(); render(true); return; }
  if (a==="proj-av"){ const p = S.projetos.find(x=>x.id===t.dataset.id); p.avanco = +t.value; if (typeof DB!=="undefined"&&DB.upsertProject) DB.upsertProject(p); save(); render(true); return; }
  if (a==="nr-st"){ S.nr01.find(x=>x.cliente===t.dataset.v).acoes[+t.dataset.i].status = t.value; save(); return; }
  if (a==="pdi-st"){ const pdi = S.pdis.find(x=>x.id===t.dataset.id); pdi.acoes[+t.dataset.i].status = t.value; if (typeof DB!=="undefined"&&DB.upsertPdi) DB.upsertPdi(pdi); save(); render(true); return; }
  if (a==="prop-item"){ const p = S.propostas.find(x=>x.id===t.dataset.p); p.itens[+t.dataset.i][t.dataset.f] = +t.value; save(); abrirProposta(p.id); return; }
  if (a==="prop-f"){ const p = S.propostas.find(x=>x.id===t.dataset.p); p[t.dataset.f] = t.value; save(); return; }
});
const _debQCli = debounce(() => { const el = $("#qCli"); const pos = el ? el.selectionStart : 0; render(true); const n = $("#qCli"); if (n){ n.focus(); n.setSelectionRange(pos,pos); } }, 180);
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.id==="qCli"){ fCli.q = t.value; _debQCli(); }
  if (t.id==="iaOut") IAst.out = t.value;
});
/* drag & drop (kanban + organograma + matriz cargo x competência) */
let dragId = null, deptDragId = null, mxDrag = null;
document.addEventListener("dragstart", e => {
  const mxc = e.target.closest && e.target.closest("[data-mx-drag]");
  if (mxc){ mxDrag = {t:mxc.dataset.mxDrag, id:mxc.dataset.id}; mxc.classList.add("dragging"); e.dataTransfer.effectAllowed = "copyMove"; try { e.dataTransfer.setData("text/plain", mxDrag.id); } catch(_){} return; }
  const dc = e.target.closest && e.target.closest("[data-dept-drag]");
  if (dc){ deptDragId = dc.dataset.deptDrag; dc.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", deptDragId); } catch(_){} return; }
  const c = e.target.closest && e.target.closest("[data-drag]"); if (!c) return; dragId = c.dataset.drag; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch(_){}
});
document.addEventListener("dragend", e => { $$(".dragging").forEach(x=>x.classList.remove("dragging")); $$(".col.drop").forEach(x=>x.classList.remove("drop")); $$(".dept-drop-over").forEach(x=>x.classList.remove("dept-drop-over")); deptDragId = null; dragId = null; mxDrag = null; });
document.addEventListener("dragover", e => {
  if (mxDrag){
    const mz = e.target.closest && e.target.closest("[data-mx-drop]");
    if (!mz) return;
    e.preventDefault();
    $$(".dept-drop-over").forEach(x=>x!==mz&&x.classList.remove("dept-drop-over"));
    mz.classList.add("dept-drop-over");
    return;
  }
  if (deptDragId){
    const dt = e.target.closest && e.target.closest("[data-dept-drop]");
    if (!dt) return;
    e.preventDefault();
    $$(".dept-drop-over").forEach(x=>x!==dt&&x.classList.remove("dept-drop-over"));
    dt.classList.add("dept-drop-over");
    return;
  }
  const col = e.target.closest && e.target.closest("[data-drop]"); if (!col || !dragId) return; e.preventDefault(); $$(".col.drop").forEach(x=>x!==col&&x.classList.remove("drop")); col.classList.add("drop");
});
document.addEventListener("drop", e => {
  if (mxDrag){
    const mz = e.target.closest && e.target.closest("[data-mx-drop]");
    const item = mxDrag; mxDrag = null;
    $$(".dept-drop-over").forEach(x=>x.classList.remove("dept-drop-over"));
    if (!mz) return;
    e.preventDefault();
    const m = ensureMatrizes().find(x=>x.id===mz.dataset.mxDrop);
    if (m){
      if (item.t==="comp" && !(m.comps||[]).includes(item.id)){ (m.comps = m.comps||[]).push(item.id); save(); render(true); toast("Competência adicionada à matriz"); }
      else if (item.t==="cargo" && !(m.cargos||[]).includes(item.id)){ (m.cargos = m.cargos||[]).push(item.id); save(); render(true); toast("Cargo adicionado à matriz"); }
      else toast("Este item já está na matriz");
    }
    return;
  }
  if (deptDragId){
    const dt = e.target.closest && e.target.closest("[data-dept-drop]");
    const id = deptDragId; deptDragId = null;
    $$(".dept-drop-over").forEach(x=>x.classList.remove("dept-drop-over"));
    if (!dt) return;
    e.preventDefault();
    moverDepartamento(id, dt.dataset.deptDrop || "");
    return;
  }
  const col = e.target.closest && e.target.closest("[data-drop]"); if (!col || !dragId) return; e.preventDefault(); const v = col.dataset.v;
  if (col.dataset.drop==="crm") moverOp(dragId, v);
  if (col.dataset.drop==="proj"){ const p = S.projetos.find(x=>x.id===dragId); if (p){ const ct = S.contratos.find(c=>c.id===p.contrato); if (ct && ct.status!=="Assinado" && v!=="Planejamento"){ toast("Contrato não assinado: projeto não pode avançar (R-C1)"); } else { p.fase = v; if (v==="Encerrado") p.avanco = 100; save(); render(true); } } }
  dragId = null;
});

/* =====================================================================
   PERFIL COMPLETO DA CONSULTORIA (#perfil-consultoria)
   ===================================================================== */
let PC_TAB = "dados";
function pcBrandFileRead(file, maxW, maxH, cb){
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      const ratio = Math.min(maxW / w, maxH / h, 1);
      w = Math.round(w * ratio); h = Math.round(h * ratio);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0, w, h);
      cb(cv.toDataURL("image/jpeg", 0.86));
    };
    img.src = rd.result;
  };
  rd.readAsDataURL(file);
}

function vPerfilConsultoria(){
  const t = S.tenant || (S.tenant = {nome:"Minha Consultoria", consultor:""});
  const brand = t.marca || {};
  const end = t.endereco || {};
  const contatos = Array.isArray(t.contatos) ? t.contatos : [];
  const cor1 = safeHex(brand.corPrimaria || "#465fff");
  const cor2 = safeHex(brand.corSecundaria || "#1d2785");
  const consultores = (S.usuarios || []).filter(u => (u.perfil||"").toLowerCase() === "consultor");
  const equipeToda = (S.usuarios || []);
  const REGIMES = ["Simples Nacional","Lucro Presumido","Lucro Real","MEI","Isento / Outro"];
  const FONTES = ["Outfit","Inter","Plus Jakarta Sans","DM Sans","Poppins","Roboto","Montserrat","Merriweather"];
  const ESTILOS = ["Corporativo moderno","Minimalista","Humanizado e acolhedor","Executivo premium","Criativo e dinâmico","Técnico e analítico"];
  const TONS = ["Consultivo e próximo","Executivo e objetivo","Inspirador e humano","Técnico e baseado em dados","Didático e acessível"];
  const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

  const bannerBg = brand.bannerUrl
    ? `background:linear-gradient(180deg,rgba(16,24,40,.15),rgba(16,24,40,.65)),url('${esc(brand.bannerUrl)}') center/cover no-repeat`
    : `background:linear-gradient(135deg,${cor1} 0%,${cor2} 100%)`;

  const logoHtml = (t.logoUrl || brand.logoUrl)
    ? `<img src="${esc(t.logoUrl || brand.logoUrl)}" alt="Logo" style="width:76px;height:76px;border-radius:16px;object-fit:cover;border:3px solid #fff;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.18)">`
    : `<div style="width:76px;height:76px;border-radius:16px;border:3px solid #fff;background:${cor1};color:#fff;display:grid;place-items:center;font-weight:800;font-size:26px;box-shadow:0 4px 14px rgba(0,0,0,.18)">${esc(ini(t.nome||"NC"))}</div>`;

  let tabBody = "";
  if (PC_TAB === "dados"){
    tabBody = `<form id="pcFormDados" class="stack">
      <div class="card"><div class="card-h"><h3>Dados cadastrais e fiscais</h3><span class="xs muted">Informações exibidas em propostas, contratos e relatórios</span></div>
        <div class="fgrid">
          <div class="field"><label for="pc_nome">Nome da consultoria *</label><input id="pc_nome" required value="${esc(t.nome||"")}"></div>
          <div class="field"><label for="pc_razao">Razão social</label><input id="pc_razao" value="${esc(t.razao||"")}" placeholder="Razão social completa"></div>
          <div class="field"><label for="pc_cnpj">CNPJ</label>
            <div class="row nowrap" style="gap:8px"><input id="pc_cnpj" value="${esc(t.cnpj||"")}" placeholder="00.000.000/0000-00" style="flex:1"><button type="button" class="btn sm" data-act="pc-busca-cnpj">${ico("search",14)} Buscar</button></div>
            <div id="pc_cnpjMsg" class="xs muted" style="margin-top:4px"></div>
          </div>
          <div class="field"><label for="pc_consultor">Consultor principal / Responsável *</label><input id="pc_consultor" required value="${esc(t.consultor||"")}"></div>
          <div class="field"><label for="pc_email">E-mail corporativo</label><input id="pc_email" type="email" value="${esc(t.email||"")}" placeholder="contato@consultoria.com.br"></div>
          <div class="field"><label for="pc_tel">Telefone / WhatsApp</label><input id="pc_tel" value="${esc(t.telefone||"")}" placeholder="(11) 99999-9999"></div>
          <div class="field"><label for="pc_site">Site</label><input id="pc_site" value="${esc(t.site||"")}" placeholder="https://www.suaconsultoria.com.br"></div>
          <div class="field"><label for="pc_redes">Redes sociais (LinkedIn / Instagram)</label><input id="pc_redes" value="${esc(t.redes||"")}" placeholder="@suaconsultoria · linkedin.com/company/..."></div>
          <div class="field"><label for="pc_seg">Segmento de atuação</label><input id="pc_seg" value="${esc(t.segmento||"")}" placeholder="Ex.: Consultoria de RH, DHO, Gestão de Pessoas"></div>
          <div class="field"><label for="pc_regime">Regime tributário</label><select id="pc_regime"><option value="">Selecione</option>${REGIMES.map(r=>`<option ${t.regime===r?"selected":""}>${esc(r)}</option>`).join("")}</select></div>
          <div class="field full"><label for="pc_cnae">CNAE principal</label><input id="pc_cnae" value="${esc(t.cnae||"")}" placeholder="Ex.: 7020-4/00 - Atividades de consultoria em gestão empresarial"></div>
          <div class="field full"><label for="pc_desc">Descrição da consultoria (missão, propósito e diferenciais)</label><textarea id="pc_desc" rows="4" placeholder="Descreva a proposta de valor, especialidades e metodologia da consultoria...">${esc(t.descricao||"")}</textarea></div>
        </div>
      </div>
      <div class="card"><div class="card-h"><h3>Endereço completo</h3><span class="xs muted">Busca automática pelo CEP</span></div>
        <div class="fgrid">
          <div class="field"><label for="pc_cep">CEP</label>
            <div class="row nowrap" style="gap:8px"><input id="pc_cep" value="${esc(end.cep||"")}" placeholder="00000-000" style="flex:1"><button type="button" class="btn sm" data-act="pc-busca-cep">${ico("search",14)} Buscar CEP</button></div>
            <div id="pc_cepMsg" class="xs muted" style="margin-top:4px"></div>
          </div>
          <div class="field"><label for="pc_log">Logradouro</label><input id="pc_log" value="${esc(end.logradouro||"")}" placeholder="Rua, Avenida..."></div>
          <div class="field"><label for="pc_num">Número</label><input id="pc_num" value="${esc(end.numero||"")}" placeholder="Nº"></div>
          <div class="field"><label for="pc_comp">Complemento</label><input id="pc_comp" value="${esc(end.complemento||"")}" placeholder="Sala, conjunto, andar..."></div>
          <div class="field"><label for="pc_bai">Bairro</label><input id="pc_bai" value="${esc(end.bairro||"")}"></div>
          <div class="field"><label for="pc_cid">Cidade</label><input id="pc_cid" value="${esc(end.cidade||"")}"></div>
          <div class="field"><label for="pc_uf">UF</label><select id="pc_uf"><option value="">UF</option>${UFS.map(u=>`<option ${end.uf===u?"selected":""}>${u}</option>`).join("")}</select></div>
        </div>
      </div>
      <div class="row between"><span class="xs muted">Todas as alterações são salvas no perfil da empresa ativa (${esc(t.nome||"")}).</span><button class="btn primary" type="submit">${ico("check",15)} Salvar dados da consultoria</button></div>
    </form>`;
  } else if (PC_TAB === "marca"){
    tabBody = `<form id="pcFormMarca" class="stack">
      <div class="card"><div class="card-h"><h3>Identidade visual e posicionamento da marca</h3><span class="xs muted">Usado em relatórios, portais e comunicações</span></div>
        <div class="fgrid">
          <div class="field"><label for="pc_logoUrl">Logo da consultoria (URL ou upload)</label>
            <input id="pc_logoUrl" value="${esc(t.logoUrl||brand.logoUrl||"")}" placeholder="https://... ou envie uma imagem abaixo">
            <div class="row" style="gap:8px;margin-top:8px"><label class="btn sm" style="cursor:pointer">${ico("up",14)} Enviar logo<input id="pc_logoFile" type="file" accept="image/*" style="display:none"></label>${(t.logoUrl||brand.logoUrl)?`<button type="button" class="btn sm ghost" data-act="pc-rm-logo">Remover logo</button>`:""}</div>
          </div>
          <div class="field"><label for="pc_bannerUrl">Banner da consultoria (URL ou upload)</label>
            <input id="pc_bannerUrl" value="${esc(brand.bannerUrl||"")}" placeholder="https://... ou envie uma imagem abaixo">
            <div class="row" style="gap:8px;margin-top:8px"><label class="btn sm" style="cursor:pointer">${ico("up",14)} Enviar banner<input id="pc_bannerFile" type="file" accept="image/*" style="display:none"></label>${brand.bannerUrl?`<button type="button" class="btn sm ghost" data-act="pc-rm-banner">Remover banner</button>`:""}</div>
          </div>
          <div class="field"><label for="pc_cor1">Cor primária da marca</label><div class="row nowrap" style="gap:8px"><input id="pc_cor1" type="color" value="${cor1}" style="width:52px;height:40px;padding:2px"><input id="pc_cor1Txt" value="${cor1}" style="flex:1"></div></div>
          <div class="field"><label for="pc_cor2">Cor secundária da marca</label><div class="row nowrap" style="gap:8px"><input id="pc_cor2" type="color" value="${cor2}" style="width:52px;height:40px;padding:2px"><input id="pc_cor2Txt" value="${cor2}" style="flex:1"></div></div>
          <div class="field"><label for="pc_fonte">Tipografia / Fonte principal</label><select id="pc_fonte"><option value="">Padrão da plataforma</option>${FONTES.map(f=>`<option ${brand.fonte===f?"selected":""}>${esc(f)}</option>`).join("")}</select></div>
          <div class="field"><label for="pc_estilo">Estilo visual</label><select id="pc_estilo"><option value="">Selecione</option>${ESTILOS.map(e=>`<option ${brand.estilo===e?"selected":""}>${esc(e)}</option>`).join("")}</select></div>
          <div class="field"><label for="pc_tom">Tom de voz</label><select id="pc_tom"><option value="">Selecione</option>${TONS.map(v=>`<option ${brand.tomVoz===v?"selected":""}>${esc(v)}</option>`).join("")}</select></div>
          <div class="field"><label for="pc_slogan">Slogan / Tagline</label><input id="pc_slogan" value="${esc(brand.slogan||"")}" placeholder="Ex.: Transformando pessoas em resultados"></div>
        </div>
      </div>
      <div class="row between"><span class="xs muted">A identidade da marca orienta também o Copiloto IA e os cabeçalhos de relatórios.</span><button class="btn primary" type="submit">${ico("check",15)} Salvar identidade da marca</button></div>
    </form>`;
  } else if (PC_TAB === "contatos"){
    tabBody = `<div class="card"><div class="card-h"><h3>Contatos da consultoria</h3><button class="btn sm primary" data-act="pc-add-contato">${ico("plus",14)} Novo contato</button></div>
      <p class="small muted" style="margin-bottom:14px">Cadastre os principais canais e responsáveis da consultoria (comercial, financeiro, atendimento, diretoria).</p>
      ${tbl(["Nome","Cargo / Área","E-mail","Telefone / WhatsApp",""], contatos.map((c,idx)=>`<tr>
        <td class="b">${esc(c.nome||"—")}</td>
        <td class="small">${esc(c.cargo||"—")}</td>
        <td class="small">${esc(c.email||"—")}</td>
        <td class="small">${esc(c.tel||"—")}</td>
        <td class="r"><button class="btn sm ghost" data-act="pc-rm-contato" data-i="${idx}" aria-label="Remover">${ico("trash",14)}</button></td>
      </tr>`), {empty:"Nenhum contato cadastrado ainda. Clique em + Novo contato para adicionar."})}
    </div>`;
  } else {
    tabBody = `<div class="card"><div class="card-h"><h3>Consultores da empresa (${consultores.length})</h3>
      <div class="row" style="gap:8px"><button class="btn sm primary" data-act="user-novo">${ico("plus",14)} Convidar consultor</button><a class="btn sm" href="#admin">${ico("users",14)} Gerenciar equipe</a></div></div>
      <p class="small muted" style="margin-bottom:14px">Usuários vinculados a esta consultoria com perfil <b>Consultor</b>. Para adicionar ou alterar perfis, utilize o botão acima ou a aba Administração.</p>
      ${tbl(["Consultor","E-mail","Clientes","Status","Último acesso"], consultores.map(u=>`<tr>
        <td class="b">${esc(u.nome||"—")}</td>
        <td class="small">${esc(u.email||"—")}</td>
        <td class="small">${esc(u.clientes||"Todos")}</td>
        <td>${u.convite?'<span class="pill p-warn">Convite pendente</span>':u.ativo!==false?'<span class="pill p-ok">Ativo</span>':'<span class="pill p-mut">Inativo</span>'}</td>
        <td class="small">${esc(u.ultimo||"—")}</td>
      </tr>`), {empty:"Nenhum usuário com perfil Consultor cadastrado nesta empresa."})}
      ${equipeToda.length > consultores.length ? `<div class="xs muted" style="margin-top:12px">Total na equipe desta consultoria: <b>${equipeToda.length}</b> usuário(s) (incluindo Dono, Analista, Professor, etc.).</div>` : ""}
    </div>`;
  }

  return head("Consultoria", "Perfil da consultoria", "Dados completos, endereço, identidade da marca, contatos e equipe de consultores da empresa de consultoria de RH logada.")
  + `<div class="card" style="padding:0;overflow:hidden;margin-bottom:18px">
      <div style="${bannerBg};height:128px;position:relative"></div>
      <div style="padding:0 22px 20px;margin-top:-38px;position:relative;display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px;justify-content:space-between">
        <div class="row" style="gap:16px;align-items:flex-end">
          ${logoHtml}
          <div style="padding-bottom:4px">
            <h2 style="margin:0;font-size:22px">${esc(t.nome||"Minha Consultoria")}</h2>
            <div class="small muted">${[t.cnpj, t.segmento, t.regime].filter(Boolean).map(esc).join(" · ") || "Complete os dados fiscais e a identidade da marca abaixo"}</div>
          </div>
        </div>
        <div class="row" style="gap:8px;padding-bottom:4px">
          ${t.email?`<span class="pill p-g">${esc(t.email)}</span>`:""}
          ${t.consultor?`<span class="pill p-acc">${ico("user",12)} ${esc(t.consultor)}</span>`:""}
        </div>
      </div>
    </div>`
  + `<div class="grid g4" style="margin-bottom:18px">
      ${kpi("Clientes vinculados", (S.clientes||[]).length, (S.clientes||[]).filter(c=>c.status==="Ativo").length+" ativo(s)", "building")}
      ${kpi("Contratos", (S.contratos||[]).length, (S.contratos||[]).filter(c=>c.status==="Assinado").length+" assinado(s)", "file", "g")}
      ${kpi("Equipe / Consultores", equipeToda.length, consultores.length+" consultor(es)", "users")}
      ${kpi("Diagnósticos e ciclos", (S.formularios||[]).length + (S.ciclos||[]).length, (S.campanhas||[]).length+" campanha(s)", "pulse")}
    </div>`
  + `<div class="tabs" style="margin-bottom:18px">${[
      ["dados","Dados e endereço"],
      ["marca","Identidade da marca"],
      ["contatos",`Contatos (${contatos.length})`],
      ["consultores",`Consultores (${consultores.length})`]
    ].map(([k,l])=>`<button class="${PC_TAB===k?"on":""}" data-act="pc-tab" data-v="${k}">${l}</button>`).join("")}</div>`
  + tabBody;
}
ROUTES["perfil-consultoria"] = vPerfilConsultoria;

function pcSalvarTenantNoBanco(){
  const t = S.tenant || {};
  save();
  if (typeof DB!=="undefined" && DB.updateTenant){
    DB.updateTenant({
      nome: t.nome,
      consultor_principal: t.consultor,
      logo_url: t.logoUrl || (t.marca && t.marca.logoUrl) || null,
      perfil_dados: t
    });
  }
  if (typeof SB!=="undefined" && SB.ctx && t.nome) SB.ctx.consultoria = t.nome;
}

Object.assign(HANDLERS, {
  "pc-tab": el => { PC_TAB = el.dataset.v || "dados"; render(true); },
  "pc-busca-cnpj": async () => {
    const inp = $("#pc_cnpj"), msg = $("#pc_cnpjMsg");
    const d = (inp ? inp.value : "").replace(/\D/g,"");
    if (d.length !== 14){ if (msg) msg.textContent = "Informe os 14 dígitos do CNPJ."; return; }
    if (msg) msg.textContent = "Consultando Receita Federal…";
    try {
      const res = typeof buscarCNPJPublico==="function" ? await buscarCNPJPublico(d) : null;
      if (!res){ if (msg) msg.textContent = "CNPJ não encontrado."; return; }
      const setV = (id, v) => { const el = $("#"+id); if (el && v) el.value = v; };
      setV("pc_razao", res.razao);
      if (!$("#pc_nome").value.trim()) setV("pc_nome", res.fantasia || res.razao);
      setV("pc_cnae", res.cnae);
      setV("pc_email", res.email);
      setV("pc_tel", res.tel);
      setV("pc_cep", res.cep);
      setV("pc_log", res.logradouro);
      setV("pc_num", res.numero);
      setV("pc_comp", res.complemento);
      setV("pc_bai", res.bairro);
      setV("pc_cid", res.cidade);
      setV("pc_uf", res.uf);
      if (msg) msg.textContent = "Dados preenchidos automaticamente!";
    } catch(e){ if (msg) msg.textContent = "Não foi possível consultar agora."; }
  },
  "pc-busca-cep": async () => {
    const inp = $("#pc_cep"), msg = $("#pc_cepMsg");
    const d = (inp ? inp.value : "").replace(/\D/g,"");
    if (d.length !== 8){ if (msg) msg.textContent = "Informe os 8 dígitos do CEP."; return; }
    if (msg) msg.textContent = "Consultando CEP…";
    try {
      const res = typeof buscarCEPPublico==="function" ? await buscarCEPPublico(d) : null;
      if (!res){ if (msg) msg.textContent = "CEP não encontrado."; return; }
      const setV = (id, v) => { const el = $("#"+id); if (el && v) el.value = v; };
      setV("pc_log", res.logradouro);
      setV("pc_bai", res.bairro);
      setV("pc_cid", res.cidade);
      setV("pc_uf", res.uf);
      if (msg) msg.textContent = "Endereço preenchido!";
    } catch(e){ if (msg) msg.textContent = "Não foi possível consultar o CEP."; }
  },
  "pc-rm-logo": () => { S.tenant.logoUrl = ""; if (S.tenant.marca) S.tenant.marca.logoUrl = ""; pcSalvarTenantNoBanco(); render(true); toast("Logo removida"); },
  "pc-rm-banner": () => { if (S.tenant.marca) S.tenant.marca.bannerUrl = ""; pcSalvarTenantNoBanco(); render(true); toast("Banner removido"); },
  "pc-add-contato": () => {
    openForm("Novo contato da consultoria", [
      {k:"nome",l:"Nome",req:1},
      {k:"cargo",l:"Cargo / Área"},
      {k:"email",l:"E-mail",t:"email"},
      {k:"tel",l:"Telefone / WhatsApp"}
    ], {}, v => {
      S.tenant.contatos = Array.isArray(S.tenant.contatos) ? S.tenant.contatos : [];
      S.tenant.contatos.push(v);
      pcSalvarTenantNoBanco();
      toast("Contato adicionado");
    }, {intro:"Cadastre um contato oficial da consultoria (comercial, financeiro, diretoria ou atendimento)."});
  },
  "pc-rm-contato": el => {
    const i = +el.dataset.i;
    if (Array.isArray(S.tenant.contatos)){ S.tenant.contatos.splice(i, 1); pcSalvarTenantNoBanco(); render(true); toast("Contato removido"); }
  }
});

document.addEventListener("submit", ev => {
  if (ev.target && ev.target.id === "pcFormDados"){
    ev.preventDefault();
    const g = id => ($("#"+id)||{}).value || "";
    Object.assign(S.tenant, {
      nome: g("pc_nome").trim() || S.tenant.nome,
      razao: g("pc_razao").trim(),
      cnpj: g("pc_cnpj").trim(),
      consultor: g("pc_consultor").trim() || S.tenant.consultor,
      email: g("pc_email").trim(),
      telefone: g("pc_tel").trim(),
      site: g("pc_site").trim(),
      redes: g("pc_redes").trim(),
      segmento: g("pc_seg").trim(),
      regime: g("pc_regime"),
      cnae: g("pc_cnae").trim(),
      descricao: g("pc_desc").trim(),
      endereco: {
        cep: g("pc_cep").trim(),
        logradouro: g("pc_log").trim(),
        numero: g("pc_num").trim(),
        complemento: g("pc_comp").trim(),
        bairro: g("pc_bai").trim(),
        cidade: g("pc_cid").trim(),
        uf: g("pc_uf")
      }
    });
    logA("Atualizou perfil da consultoria", S.tenant.nome);
    pcSalvarTenantNoBanco();
    render(true);
    toast("Perfil da consultoria salvo com sucesso!");
  }
  if (ev.target && ev.target.id === "pcFormMarca"){
    ev.preventDefault();
    const g = id => ($("#"+id)||{}).value || "";
    const logoUrl = g("pc_logoUrl").trim();
    const cor1 = safeHex(g("pc_cor1Txt").trim() || g("pc_cor1"));
    const cor2 = safeHex(g("pc_cor2Txt").trim() || g("pc_cor2"));
    S.tenant.logoUrl = logoUrl;
    S.tenant.marca = {
      logoUrl,
      bannerUrl: g("pc_bannerUrl").trim(),
      corPrimaria: cor1,
      corSecundaria: cor2,
      fonte: g("pc_fonte"),
      estilo: g("pc_estilo"),
      tomVoz: g("pc_tom"),
      slogan: g("pc_slogan").trim()
    };
    logA("Atualizou identidade da marca", S.tenant.nome);
    pcSalvarTenantNoBanco();
    render(true);
    toast("Identidade da marca salva!");
  }
});

document.addEventListener("change", ev => {
  const t = ev.target;
  if (!t) return;
  if (t.id === "pc_cor1" && $("#pc_cor1Txt")) $("#pc_cor1Txt").value = t.value;
  if (t.id === "pc_cor2" && $("#pc_cor2Txt")) $("#pc_cor2Txt").value = t.value;
  if (t.id === "pc_cor1Txt" && $("#pc_cor1") && /^#[0-9a-f]{6}$/i.test(t.value.trim())) $("#pc_cor1").value = t.value.trim();
  if (t.id === "pc_cor2Txt" && $("#pc_cor2") && /^#[0-9a-f]{6}$/i.test(t.value.trim())) $("#pc_cor2").value = t.value.trim();
  if (t.id === "pc_logoFile" && t.files && t.files[0]){
    pcBrandFileRead(t.files[0], 512, 512, url => {
      if ($("#pc_logoUrl")) $("#pc_logoUrl").value = url;
      S.tenant.logoUrl = url;
      S.tenant.marca = Object.assign({}, S.tenant.marca || {}, {logoUrl: url});
      pcSalvarTenantNoBanco(); render(true); toast("Logo carregada!");
    });
  }
  if (t.id === "pc_bannerFile" && t.files && t.files[0]){
    pcBrandFileRead(t.files[0], 1440, 480, url => {
      if ($("#pc_bannerUrl")) $("#pc_bannerUrl").value = url;
      S.tenant.marca = Object.assign({}, S.tenant.marca || {}, {bannerUrl: url});
      pcSalvarTenantNoBanco(); render(true); toast("Banner carregado!");
    });
  }
});

document.addEventListener("input", ev => {
  const t = ev.target;
  if (t && t.id === "pc_cep" && t.value.replace(/\D/g,"").length === 8){
    if (HANDLERS["pc-busca-cep"]) HANDLERS["pc-busca-cep"]();
  }
});


