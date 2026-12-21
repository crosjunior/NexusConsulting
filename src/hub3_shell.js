
/* ================= CAMADA TAILADMIN: shell, componentes e gráficos ================= */
document.documentElement.style.setProperty("--grid-shape", `url("${GRID_SVG}")`);
const isDark = () => document.documentElement.classList.contains("dark");
let SYNC = {ok:false, t:"Aguardando conexão com a base de dados"};
function setSync(ok, t){ SYNC = {ok, t: t || (ok?"Gravado na base de dados":"Aguardando conexão com a base de dados")}; const el = document.getElementById("syncBox"); if (el) el.innerHTML = syncHtml(); }
const syncHtml = () => (typeof SB!=="undefined" && SB.client) ? sbBadge() : `<span class="flex items-center gap-2"><span class="inline-block h-2 w-2 rounded-full ${SYNC.ok?"bg-success-500":"bg-gray-400"}"></span><span>${esc(SYNC.t)}</span></span>` + (typeof sbBadge==="function" ? sbBadge() : "");
function modal(html, wide){
  const m = $("#modal"); m.className = "modal"+(wide?" wide":"");
  let out = String(html||"");
  if (!/data-modal-guide|class="banner\s/i.test(out) && typeof modalGuideText === "function"){
    const h2m = out.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    if (h2m){
      const guide = modalGuideText(h2m[1]);
      const box = `<div class="banner info" data-modal-guide="1" style="margin:10px 0 14px;padding:10px 12px;font-size:12.5px"><span>${guide}</span></div>`;
      if (/<div class="row between"[^>]*>[\s\S]*?<h2[\s\S]*?<button[^>]*data-act="close"[^>]*>[\s\S]*?<\/button><\/div>/i.test(out)){
        out = out.replace(/(<div class="row between"[^>]*>[\s\S]*?<button[^>]*data-act="close"[^>]*>[\s\S]*?<\/button><\/div>)/i, `$1${box}`);
      } else {
        out = out.replace(/(<\/h2>)/i, `$1${box}`);
      }
    }
  }
  m.innerHTML = out; $("#modalBg").classList.add("show"); mountCharts(); setTimeout(()=>{ const f = m.querySelector("input,select,textarea"); f && f.focus(); }, 60);
}

/* avatares com fotos do template */
const imgFor = n => { if (!n) return null; if (/Carlos Silva/.test(n)) return IMG_OWNER; let h = 0; for (const c of String(n)) h = (h*31 + c.charCodeAt(0))|0; h = Math.abs(h); return h % 10 < 7 ? IMG_USERS[h % IMG_USERS.length] : null; };
avatar = (n, cls="", foto="") => {
  const custom = safeLogoUrl(foto || ((S&&S.colaboradores||[]).find(p=>p.nome===n&&p.foto)||{}).foto || ((S&&S.contatos||[]).find(c=>c.nome===n&&c.foto)||{}).foto || "");
  if (custom) return `<span class="av ${cls}" style="background-image:url('${esc(custom)}');background-size:cover;background-position:center;border-radius:50%" role="img" aria-label="${esc(n)}"></span>`;
  const im = imgFor(n); return im ? `<span class="av ${cls}" style="background-image:url('${im}')" role="img" aria-label="${esc(n)}"></span>` : `<span class="av ${cls}" style="background:${hashCor(n)}" aria-hidden="true">${esc(ini(n))}</span>`;
};
avatarSm = n => { const im = imgFor(n); return im ? `<span class="av" style="width:22px;height:22px;background-image:url('${im}')" aria-hidden="true"></span>` : `<span class="av" style="width:22px;height:22px;font-size:9px;background:${hashCor(n)}" aria-hidden="true">${esc(ini(n))}</span>`; };

/* KPI = EcommerceMetrics · Head = PageBreadCrumb */
TONE = {g:"ok",acc:"accent",ok:"ok",crit:"crit",warn:"warn"};
kpi = (l, v, sub, icn, tone, click) => { const t = TONE[tone]; const cls = click ? "card kpi fade-up kpi-click" : "card kpi fade-up"; const attrs = click ? ` role="button" tabindex="0" data-act="${esc(click.act)}" data-k="${esc(click.k||"")}" aria-label="${esc(l)}: abrir detalhes"` : ""; const hint = click ? `<span class="kpi-hint">${esc(click.hint||"Ver detalhes")} ${ico("arrow",13)}</span>` : ""; return `<div class="${cls}"${attrs}><div class="ic" style="${t?`color:var(--${t})`:""}">${ico(icn,24)}</div><span class="small muted">${esc(l)}</span><span class="v num">${v}</span>${sub?`<span class="xs muted" style="margin-top:6px">${sub}</span>`:""}${hint}</div>`; };
head = (eb, t, p, actions="") => `<div class="page-head"><div><nav class="crumb" aria-label="Trilha"><a href="#painel" style="color:inherit;text-decoration:none">Início</a><svg width="17" height="16" viewBox="0 0 17 16" fill="none"><path d="M6.0765 12.667L10.2432 8.50033L6.0765 4.33366" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${eb}</b></nav><h1 style="margin-top:6px">${t}</h1>${p?`<p>${p}</p>`:""}</div><div class="row">${actions}</div></div>`;

/* ================= APEXCHARTS ================= */
let APXQ = [], APXC = [], apxN = 0;
const cssv = c => { if (typeof c!=="string") return c; const m = c.match(/^var\((--[\w-]+)\)$/); if (!m) return c; return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || "#465fff"; };
const baseOpts = () => ({chart:{fontFamily:"Outfit, sans-serif",toolbar:{show:false},foreColor:isDark()?"#98a2b3":"#667085",animations:{enabled:true,speed:700,animateGradually:{enabled:true,delay:90}},background:"transparent"},grid:{borderColor:isDark()?"#1d2939":"#f2f4f7",strokeDashArray:0,yaxis:{lines:{show:true}},xaxis:{lines:{show:false}}},dataLabels:{enabled:false},tooltip:{theme:isDark()?"dark":"light"},legend:{fontFamily:"Outfit"}});
function apx(opts, h){ const id = "apx"+(++apxN); APXQ.push([id, opts]); return `<div id="${id}" class="apx" style="min-height:${h||200}px"></div>`; }
function mountCharts(){
  APXC = APXC.filter(c => { if (c.el && c.el.isConnected) return true; try { c.destroy(); } catch(e){} return false; });
  const q = APXQ; APXQ = [];
  if (!window.ApexCharts) return;
  setTimeout(() => q.forEach(([id,o]) => { const el = document.getElementById(id); if (!el) return; el.style.minHeight = ""; if (!el.clientWidth) return; try { const c = new ApexCharts(el, o); c.render(); c.el = el; APXC.push(c); } catch(e){ console.error(e); } }), 90);
}
const merge = (a,b) => { const o = {...a}; for (const k in b) o[k] = (b[k] && typeof b[k]==="object" && !Array.isArray(b[k]) && a[k] && typeof a[k]==="object") ? merge(a[k], b[k]) : b[k]; return o; };
function chartBars(items, o={}){
  if (!window.ApexCharts) return svg_chartBars(items, o);
  const h = Math.max(120, items.length*40+30);
  return apx(merge(baseOpts(), {chart:{type:"bar",height:h},series:[{name:o.name||"Valor",data:items.map(i=>+(+i.v).toFixed(2))}],colors:items.map(i=>cssv(i.c||"#465fff")),
    plotOptions:{bar:{horizontal:true,distributed:true,borderRadius:5,borderRadiusApplication:"end",barHeight:"58%"}},legend:{show:false},
    dataLabels:{enabled:true,formatter:v=>o.fmt?o.fmt(v):v,style:{fontSize:"11px",fontWeight:600,colors:["#fff"]}},
    xaxis:{categories:items.map(i=>i.l),max:o.max,labels:{formatter:v=>o.fmt&&typeof v==="number"?o.fmt(v):v}},yaxis:{labels:{maxWidth:150}},tooltip:{y:{formatter:v=>o.fmt?o.fmt(v):v}}}), h);
}
function chartCols(items, o={}){
  if (!window.ApexCharts) return svg_chartCols(items, o);
  const h = o.h ? o.h+40 : 240;
  return apx(merge(baseOpts(), {chart:{type:"bar",height:h},series:[{name:o.name||"Valor",data:items.map(i=>i.v)}],colors:items.map(i=>i.dim?"#9cb9ff":cssv(i.c||"#465fff")),
    plotOptions:{bar:{horizontal:false,distributed:true,columnWidth:"39%",borderRadius:5,borderRadiusApplication:"end"}},legend:{show:false},stroke:{show:true,width:4,colors:["transparent"]},
    xaxis:{categories:items.map(i=>i.l),axisBorder:{show:false},axisTicks:{show:false}},yaxis:{labels:{formatter:v=>o.fmt?o.fmt(Math.round(v)):Math.round(v)}},fill:{opacity:1},tooltip:{y:{formatter:v=>o.fmt?o.fmt(v):v}}}), h);
}
function chartDonut(segs, o={}){
  if (!window.ApexCharts) return svg_chartDonut(segs, o);
  return apx(merge(baseOpts(), {chart:{type:"donut",height:o.size?o.size+120:260},series:segs.map(s=>+s.v||0),labels:segs.map(s=>s.l),colors:segs.map(s=>cssv(s.c)),stroke:{width:0},
    legend:{show:true,position:"bottom",fontSize:"13px"},plotOptions:{pie:{donut:{size:"72%",labels:{show:true,value:{fontSize:"22px",fontWeight:600,formatter:v=>o.fmt?o.fmt(+v):v},total:{show:true,label:o.sub||"Total",fontSize:"12px",formatter:()=>String(o.center??sum(segs,s=>+s.v||0))}}}}},
    tooltip:{y:{formatter:v=>o.fmt?o.fmt(v):v}}}), 260);
}
function chartRadar(labels, series, o={}){
  if (!window.ApexCharts) return svg_chartRadar(labels, series, o);
  const max = o.max||5, h = o.h||340;
  const radarPlot = {polygons:{strokeColors:isDark()?"#1d2939":"#e4e7ec",connectorColors:isDark()?"#1d2939":"#e4e7ec",fill:{colors:["transparent"]}}};
  if (o.size) radarPlot.size = o.size;
  return apx(merge(baseOpts(), {chart:{type:"radar",height:h,dropShadow:{enabled:false}},series:series.map(s=>({name:s.name||"Atual",data:s.vals.map(v=>+(+v).toFixed(2))})),labels,
    colors:series.map(s=>cssv(s.c)),stroke:{width:2.5,dashArray:series.map(s=>s.dash?5:0)},fill:{opacity:series.map(s=>s.dash?0:.22)},markers:{size:series.map(s=>s.dash?0:4.5),strokeWidth:0},
    yaxis:{min:0,max,tickAmount:max===5?5:4,labels:{formatter:v=>Math.round(v)}},xaxis:{labels:{style:{fontSize:o.fontSize||"12px",fontWeight:600,colors:labels.map(()=>isDark()?"#cbd5e1":"#344054")}}},legend:{show:series.length>1,position:"bottom"},
    plotOptions:{radar:radarPlot}}), h);
}
function chartLine(pts, o={}){
  if (!window.ApexCharts) return svg_chartLine(pts, o);
  const h = (o.h||180)+30, c = cssv(o.c||"#465fff");
  return apx(merge(baseOpts(), {chart:{type:"area",height:h},series:[{name:o.name||"Valor",data:pts.map(p=>+(+p.v).toFixed(1))}],colors:[c],stroke:{curve:"smooth",width:2},
    fill:{type:"gradient",gradient:{opacityFrom:.55,opacityTo:0}},markers:{size:4,strokeColors:"#fff",strokeWidth:2,hover:{size:6}},
    dataLabels:{enabled:!!o.labels,offsetY:-6,formatter:v=>o.fmt?o.fmt(v):v,style:{fontSize:"11px",fontWeight:600},background:{enabled:false}},
    xaxis:{categories:pts.map(p=>p.l),axisBorder:{show:false},axisTicks:{show:false}},yaxis:{min:o.min,max:o.max,labels:{formatter:v=>Math.round(v)}}}), h);
}
function gauge(v, o={}){
  if (!window.ApexCharts) return svg_gauge(v, o);
  const col = cssv(o.c || (v<40?"#f04438":v<65?"#f79009":v<85?"#465fff":"#12b76a"));
  const w = o.w || 200;
  return `<div style="width:100%;max-width:${Math.max(w,180)+40}px;margin:auto"><div style="max-height:${Math.round(w*0.72)}px;overflow:hidden">${apx(merge(baseOpts(), {chart:{type:"radialBar",height:w*1.35,sparkline:{enabled:true}},series:[Math.max(0,Math.min(100,+v||0))],colors:[col],
    plotOptions:{radialBar:{startAngle:-90,endAngle:90,hollow:{size:"76%"},track:{background:isDark()?"#1d2939":"#e4e7ec",strokeWidth:"100%",margin:5},dataLabels:{name:{show:false},value:{fontSize:Math.round(w/7)+"px",fontWeight:"600",offsetY:-Math.round(w/9),color:isDark()?"#fff":"#1d2939",formatter:()=>String(o.label??Math.round(v)+"%")}}}},
    fill:{type:"solid"},stroke:{lineCap:"round"},labels:["Progresso"]}), w*0.7)}</div>${o.sub?`<div class="xs muted" style="text-align:center;margin-top:-4px">${esc(o.sub)}</div>`:""}</div>`;
}

/* ================= SIDEBAR (AppSidebar) ================= */
const MENU = [
 ["Menu",[
  {n:"Painel",i:"home",sub:[["painel","Visão geral"],["analytics","Indicadores"]]},
  {n:"Comercial",i:"building",sub:[["clientes","Clientes"],["crm","CRM e Funil"],["catalogo","Serviços"]]},
  {n:"Contratos",i:"file",sub:[["contratos","Contratos"],["financeiro","Financeiro"]]},
  {n:"Projetos",i:"kanban",sub:[["projetos","Projetos"],["agenda","Agenda e Horas"]]},
  {n:"Diagnósticos",i:"pulse",sub:[["formularios","Formulários"],["diagnosticos","Diagnósticos"],["nr01","NR-01 e Clima"]]},
  {n:"Pessoas",i:"users",sub:[["avaliacoes","Avaliação 180/360"],["ninebox","9 Box"],["disc","DISC"],["competencias","Competências e Cargos"],["td","T&D e PDI"]]}
 ]],
 ["Outros",[
  {n:"Copiloto IA",i:"spark",r:"ia",badge:"IA"},
  {n:"Portal do Cliente",i:"portal",r:"portal"},
  {n:"Admin e LGPD",i:"shield",r:"admin"}
 ]]
];
let openSub = null, sbMobile = false, sbCollapsed = false, openDD = null, appMenu = false, searchQ = "";
const ALIAS = {cliente:"clientes",contrato:"contratos",projeto:"projetos",servico:"catalogo",form:"formularios",aplicar:"formularios",diag:"diagnosticos",ciclo:"avaliacoes",aval:"avaliacoes"};
function curRoute(r){ const clean = String(r||"").split("?")[0]; if (ALIAS[clean]) return ALIAS[clean]; if (typeof ROUTES!=="undefined" && ROUTES[clean]) return clean; const b = clean.split("-")[0]; return ALIAS[b] || b; }
const LOGO = (full) => `<a href="#painel" class="flex items-center gap-2.5" style="text-decoration:none">
  <span class="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 shadow-theme-xs"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M17 7.5A6.5 6.5 0 1 0 17 16.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="18.6" cy="5.4" r="2.2" fill="#32d583"/></svg></span>
  ${full?`<span class="sb-text text-[19px] leading-none font-semibold text-gray-900 dark:text-white">Nexus<span class="text-brand-500">Consulting</span><span class="mt-1 block text-[11px] font-normal text-gray-500 dark:text-gray-400">Plataforma de consultoria de RH</span></span>`:""}</a>`;
function renderNav(r){
  const sb = $("#sidebar"); const cur = curRoute(r);
  if (S.perfil==="Respondente"){ sb.innerHTML = `<div class="flex py-8">${LOGO(true)}</div><nav><h2 class="mb-4 text-xs leading-5 text-gray-400 uppercase sb-text">Respondente</h2><ul class="flex flex-col gap-1"><li><a href="#minhas" class="group menu-item menu-item-active" style="text-decoration:none"><span class="menu-item-icon-active">${ico("form",22)}</span><span class="sb-text">Minhas pesquisas</span></a></li></ul></nav>`; applySidebar(); return; }
  if (S.perfil==="Profissional"){ const rP = r.split("?")[0]; sb.innerHTML = `<div class="flex py-8">${LOGO(true)}</div><nav><h2 class="mb-4 text-xs leading-5 text-gray-400 uppercase sb-text">Meu Acesso</h2><ul class="flex flex-col gap-1">${[["prof-home","home","Início"],["prof-auto","form","Minha Autoavaliação"],["prof-pdi","target","Meu PDI"],["prof-resultados","chart","Meus Resultados"]].map(([k,ic,lb])=>`<li><a href="#${k}" class="group menu-item ${rP===k?"menu-item-active":"menu-item-inactive"}" style="text-decoration:none"><span class="${rP===k?"menu-item-icon-active":"menu-item-icon-inactive"}">${ico(ic,22)}</span><span class="sb-text">${lb}</span></a></li>`).join("")}</ul></nav>`; applySidebar(); return; }
  if (S.perfil==="RH Cliente"){ sb.innerHTML = `<div class="flex py-8">${LOGO(true)}</div><nav><h2 class="mb-4 text-xs leading-5 text-gray-400 uppercase sb-text">Portal</h2><ul class="flex flex-col gap-1"><li><a href="#portal" class="group menu-item menu-item-active" style="text-decoration:none"><span class="menu-item-icon-active">${ico("portal",22)}</span><span class="sb-text">Portal do Cliente</span></a></li></ul></nav>`; applySidebar(); return; }
  if (openSub===null){ menuVisivel().forEach(([g,items])=>items.forEach(it=>{ if (it.sub && it.sub.some(s=>s[0]===cur)) openSub = it.n; })); }
  const nCrit = alertas().filter(a=>a.t==="crit").length;
  sb.innerHTML = `<div class="flex py-8 sb-logo">${LOGO(true)}</div>
  <div class="no-scrollbar flex flex-1 flex-col overflow-y-auto duration-300 ease-linear"><nav class="mb-6"><div class="flex flex-col gap-4">
  ${menuVisivel().map(([g,items]) => `<div><h2 class="mb-4 flex text-xs leading-5 text-gray-400 uppercase"><span class="sb-text">${g}</span></h2><ul class="flex flex-col gap-1">
   ${items.map(it => { if (it.sub){ const act = it.sub.some(s=>s[0]===cur), open = openSub===it.n;
     return `<li><button class="group menu-item ${act||open?"menu-item-active":"menu-item-inactive"}" data-act="sb-toggle" data-v="${esc(it.n)}" aria-expanded="${open}"><span class="${act||open?"menu-item-icon-active":"menu-item-icon-inactive"}">${ico(it.i,22)}</span><span class="sb-text">${it.n}</span>${navBadge(it.n)?`<span class="sb-badge ml-auto rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">${navBadge(it.n)}</span>`:""}<svg class="sb-chev ${navBadge(it.n)?"ml-1":"ml-auto"} h-5 w-5 transition-transform duration-200 ${open?"rotate-180 text-brand-500":""}" viewBox="0 0 20 20" fill="none"><path d="M4.79175 7.396L10.0001 12.6043L15.2084 7.396" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
       <div class="sb-sub" style="max-height:${open?it.sub.length*48+12:0}px"><ul class="mt-2 ml-9 space-y-1">${it.sub.map(([k,l])=>`<li><a href="#${k}" class="menu-dropdown-item ${cur===k?"menu-dropdown-item-active":"menu-dropdown-item-inactive"}" style="text-decoration:none">${l}</a></li>`).join("")}</ul></div></li>`; }
     const act = cur===it.r; return `<li><a href="#${it.r}" class="group menu-item ${act?"menu-item-active":"menu-item-inactive"}" style="text-decoration:none"><span class="${act?"menu-item-icon-active":"menu-item-icon-inactive"}">${ico(it.i,22)}</span><span class="sb-text">${it.n}</span>${it.badge?`<span class="sb-badge ml-auto menu-dropdown-badge bg-success-50 dark:bg-success-500/15">${it.badge}</span>`:""}</a></li>`; }).join("")}
  </ul></div>`).join("")}</div></nav>
  <div class="sb-widget pb-10"><div class="mx-auto w-full max-w-60 rounded-2xl bg-gray-50 px-4 py-5 text-center dark:bg-white/[0.03]">
   <h3 class="mb-2 font-semibold text-gray-900 dark:text-white" style="font-size:16px">Relatório da carteira</h3>
   <p class="mb-4 text-theme-sm text-gray-500 dark:text-gray-400">Gere a devolutiva executiva dos clientes com o Copiloto de IA.</p>
   <a href="#ia" class="flex items-center justify-center rounded-lg bg-brand-500 p-3 text-theme-sm font-medium text-white hover:bg-brand-600" style="text-decoration:none">Abrir Copiloto</a></div></div></div>`;
  applySidebar();
}
function applySidebar(){
  const sb = $("#sidebar"), ct = $("#content"), bd = $("#backdrop");
  sb.classList.toggle("-translate-x-full", !sbMobile); sb.classList.toggle("translate-x-0", sbMobile);
  bd.classList.toggle("hidden", !sbMobile);
  document.body.classList.toggle("sb-collapsed", sbCollapsed);
  sb.classList.toggle("xl:w-[90px]", sbCollapsed); sb.classList.toggle("xl:hover:w-[290px]", sbCollapsed);
  ct.classList.toggle("xl:ml-[290px]", !sbCollapsed); ct.classList.toggle("xl:ml-[90px]", sbCollapsed);
  const lg = sb.querySelector(".sb-logo"); if (lg) lg.classList.toggle("xl:justify-center", sbCollapsed);
}

/* ================= HEADER (AppHeader + dropdowns) ================= */
function searchResults(q){
  q = q.toLowerCase(); if (q.length<2) return [];
  const R = [];
  S.clientes.forEach(c => { if ((c.fantasia+c.razao+c.cnpj).toLowerCase().includes(q)) R.push(["Cliente",c.fantasia,"cliente-"+c.id,"building"]); });
  S.colaboradores.forEach(p => { if (p.nome.toLowerCase().includes(q)) R.push(["Pessoa",p.nome+" · "+cliNome(p.cliente),"cliente-"+p.cliente,"users"]); });
  S.contratos.forEach(c => { if ((c.numero+cliNome(c.cliente)).toLowerCase().includes(q)) R.push(["Contrato",c.numero+" · "+cliNome(c.cliente),"contrato-"+c.id,"file"]); });
  S.projetos.forEach(p => { if (p.nome.toLowerCase().includes(q)) R.push(["Projeto",p.nome,"projeto-"+p.id,"kanban"]); });
  S.servicos.forEach(s => { if (s.nome.toLowerCase().includes(q)) R.push(["Serviço",s.nome,"servico-"+s.id,"box"]); });
  return R.slice(0,8);
}
function renderSearchDD(){
  const box = $("#hubSearchDD"); if (!box) return;
  const R = searchResults(searchQ);
  box.innerHTML = R.length && openDD==="search"
    ? `<div class="absolute top-12 left-0 z-50 w-full rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark">${R.map(x=>`<a href="#${x[2]}" data-act="search-go" class="flex items-center gap-3 rounded-lg px-3 py-2 text-theme-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5" style="text-decoration:none"><span class="text-gray-400">${ico(x[3],18)}</span><span class="truncate">${esc(x[1])}</span><span class="ml-auto rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-500 dark:bg-white/5">${esc(x[0])}</span></a>`).join("")}</div>`
    : "";
}
function consultoriaBrandHtml(pEf){
  const t = (S && S.tenant) || {};
  const brand = t.marca || {};
  const nome = t.nome || (typeof SB!=="undefined" && SB.ctx && SB.ctx.consultoria) || "Consultoria";
  const rawLogo = t.logoUrl || brand.logoUrl || "";
  const logo = typeof safeLogoUrl==="function" ? safeLogoUrl(rawLogo) : "";
  const cor = safeHex(brand.corPrimaria || "#465fff");
  const logoBox = logo
    ? `<span class="flex h-10 w-10 flex-none items-center justify-center overflow-hidden border border-gray-200 bg-white shadow-theme-xs dark:border-gray-700" style="border-radius:10px"><img src="${esc(logo)}" alt="${esc(nome)}" style="width:100%;height:100%;object-fit:cover;display:block"></span>`
    : `<span class="grid h-10 w-10 flex-none place-items-center text-sm font-bold text-white shadow-theme-xs" style="border-radius:10px;background:${cor}">${esc(ini(nome)||"NC")}</span>`;
  const inner = `${logoBox}<span class="flex min-w-0 flex-col leading-tight"><span class="truncate text-sm font-semibold text-gray-900 dark:text-white" style="max-width:210px">${esc(nome)}</span>${t.segmento?`<span class="hidden truncate text-[11px] font-normal text-gray-500 sm:block dark:text-gray-400" style="max-width:210px">${esc(t.segmento)}</span>`:""}</span>`;
  const canEdit = !["Respondente","Profissional","RH Cliente"].includes(pEf);
  if (canEdit) return `<a href="#perfil-consultoria" id="topConsultoriaBrand" title="${esc(nome)}" class="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 transition-colors hover:bg-gray-100/80 xl:mr-1 xl:border-r xl:border-gray-200 xl:pr-4 dark:hover:bg-white/5 dark:xl:border-gray-800" style="text-decoration:none">${inner}</a>`;
  return `<div id="topConsultoriaBrand" class="flex min-w-0 items-center gap-2.5 py-1 pr-2 xl:mr-1 xl:border-r xl:border-gray-200 xl:pr-4 dark:xl:border-gray-800">${inner}</div>`;
}
function renderTop(){
  const t = $("#topbar"), A = alertas(), crit = A.filter(a=>a.t==="crit").length, R = searchResults(searchQ);
  const iconBtn = "relative flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white";
  const selCls = "h-11 rounded-lg border border-gray-200 bg-transparent py-2 pr-9 pl-3 text-sm text-gray-800 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900 dark:text-white/90";
  const pEf = typeof perfilEfetivo==="function" ? perfilEfetivo() : S.perfil;
  const canSim = typeof podeSimularPerfil==="function" ? podeSimularPerfil() : true;
  const showSearch = pEf !== "Respondente" && pEf !== "RH Cliente";
  const userNome = (S.tenant && S.tenant.consultor) || "Usuário";
  const userIni = ini(userNome) || "NX";
  t.innerHTML = `<div class="flex grow flex-col items-center justify-between xl:flex-row xl:px-6">
   <div class="flex w-full items-center justify-between gap-2 border-b border-gray-200 px-3 py-3 sm:gap-4 xl:w-auto xl:justify-normal xl:border-b-0 xl:px-0 xl:py-4 dark:border-gray-800">
    <button class="z-[99999] flex h-10 w-10 items-center justify-center rounded-lg border-gray-200 text-gray-500 lg:h-11 lg:w-11 xl:border dark:border-gray-800 dark:text-gray-400 ${sbMobile?"bg-gray-100 dark:bg-white/[0.03]":""}" data-act="sb-menu" aria-label="Abrir ou recolher o menu">
     ${sbMobile?`<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M6.21967 7.28131C5.92678 6.98841 5.92678 6.51354 6.21967 6.22065C6.51256 5.92775 6.98744 5.92775 7.28033 6.22065L11.999 10.9393L16.7176 6.22078C17.0105 5.92789 17.4854 5.92788 17.7782 6.22078C18.0711 6.51367 18.0711 6.98855 17.7782 7.28144L13.0597 12L17.7782 16.7186C18.0711 17.0115 18.0711 17.4863 17.7782 17.7792C17.4854 18.0721 17.0105 18.0721 16.7176 17.7792L11.999 13.0607L7.28033 17.7794C6.98744 18.0722 6.51256 18.0722 6.21967 17.7794C5.92678 17.4865 5.92678 17.0116 6.21967 16.7187L10.9384 12L6.21967 7.28131Z" fill="currentColor"/></svg>`
      :`<svg width="16" height="12" viewBox="0 0 16 12" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M0.583252 1C0.583252 0.585788 0.919038 0.25 1.33325 0.25H14.6666C15.0808 0.25 15.4166 0.585786 15.4166 1C15.4166 1.41421 15.0808 1.75 14.6666 1.75L1.33325 1.75C0.919038 1.75 0.583252 1.41422 0.583252 1ZM0.583252 11C0.583252 10.5858 0.919038 10.25 1.33325 10.25L14.6666 10.25C15.0808 10.25 15.4166 10.5858 15.4166 11C15.4166 11.4142 15.0808 11.75 14.6666 11.75L1.33325 11.75C0.919038 11.75 0.583252 11.4142 0.583252 11ZM1.33325 5.25C0.919038 5.25 0.583252 5.58579 0.583252 6C0.583252 6.41421 0.919038 6.75 1.33325 6.75L7.99992 6.75C8.41413 6.75 8.74992 6.41421 8.74992 6C8.74992 5.58579 8.41413 5.25 7.99992 5.25L1.33325 5.25Z" fill="currentColor"/></svg>`}</button>
    ${consultoriaBrandHtml(pEf)}
    <button class="z-[99999] flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 xl:hidden dark:text-gray-400 dark:hover:bg-gray-800" data-act="app-menu" aria-label="Mais opções">${ico("more",24)}</button>
    ${showSearch ? `<div class="relative hidden xl:block" data-dd="search">
     <span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gray-500 dark:text-gray-400">${ico("search",20)}</span>
     <input id="hubSearch" type="text" value="${esc(searchQ)}" autocomplete="off" placeholder="Buscar clientes, pessoas, contratos, projetos…" aria-label="Buscar na plataforma" class="h-11 w-full rounded-lg border border-gray-200 bg-transparent py-2.5 pr-14 pl-12 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden xl:w-[320px] 2xl:w-[390px] dark:border-gray-800 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-white/30" style="height:44px;box-shadow:none">
     <span class="absolute top-1/2 right-2.5 inline-flex -translate-y-1/2 items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 px-[7px] py-[4.5px] text-xs tracking-[-0.2px] text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">⌘ K</span>
     <div id="hubSearchDD">${R.length && openDD==="search" ? `<div class="absolute top-12 left-0 z-50 w-full rounded-2xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark">${R.map(x=>`<a href="#${x[2]}" data-act="search-go" class="flex items-center gap-3 rounded-lg px-3 py-2 text-theme-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5" style="text-decoration:none"><span class="text-gray-400">${ico(x[3],18)}</span><span class="truncate">${esc(x[1])}</span><span class="ml-auto rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-500 dark:bg-white/5">${esc(x[0])}</span></a>`).join("")}</div>` : ""}</div>
    </div>` : ""}
   </div>
   <div class="${appMenu?"flex":"hidden"} w-full flex-wrap items-center justify-between gap-3 px-5 py-4 shadow-theme-md xl:flex xl:flex-1 xl:flex-nowrap xl:justify-end xl:px-0 xl:shadow-none">
    <div class="flex flex-wrap items-center gap-2 2xsm:gap-3">
     <button class="${iconBtn}" data-act="theme" aria-label="Alternar tema claro/escuro">
      <svg class="hidden dark:block" width="20" height="20" viewBox="0 0 20 20" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M9.99998 1.5415C10.4142 1.5415 10.75 1.87729 10.75 2.2915V3.5415C10.75 3.95572 10.4142 4.2915 9.99998 4.2915C9.58577 4.2915 9.24998 3.95572 9.24998 3.5415V2.2915C9.24998 1.87729 9.58577 1.5415 9.99998 1.5415ZM10.0009 6.79327C8.22978 6.79327 6.79402 8.22904 6.79402 10.0001C6.79402 11.7712 8.22978 13.207 10.0009 13.207C11.772 13.207 13.2078 11.7712 13.2078 10.0001C13.2078 8.22904 11.772 6.79327 10.0009 6.79327ZM5.29402 10.0001C5.29402 7.40061 7.40135 5.29327 10.0009 5.29327C12.6004 5.29327 14.7078 7.40061 14.7078 10.0001C14.7078 12.5997 12.6004 14.707 10.0009 14.707C7.40135 14.707 5.29402 12.5997 5.29402 10.0001ZM15.9813 5.08035C16.2742 4.78746 16.2742 4.31258 15.9813 4.01969C15.6884 3.7268 15.2135 3.7268 14.9207 4.01969L14.0368 4.90357C13.7439 5.19647 13.7439 5.67134 14.0368 5.96423C14.3297 6.25713 14.8045 6.25713 15.0974 5.96423L15.9813 5.08035ZM18.4577 10.0001C18.4577 10.4143 18.1219 10.7501 17.7077 10.7501H16.4577C16.0435 10.7501 15.7077 10.4143 15.7077 10.0001C15.7077 9.58592 16.0435 9.25013 16.4577 9.25013H17.7077C18.1219 9.25013 18.4577 9.58592 18.4577 10.0001ZM14.9207 15.9806C15.2135 16.2735 15.6884 16.2735 15.9813 15.9806C16.2742 15.6877 16.2742 15.2128 15.9813 14.9199L15.0974 14.036C14.8045 13.7431 14.3297 13.7431 14.0368 14.036C13.7439 14.3289 13.7439 14.8038 14.0368 15.0967L14.9207 15.9806ZM9.99998 15.7088C10.4142 15.7088 10.75 16.0445 10.75 16.4588V17.7088C10.75 18.123 10.4142 18.4588 9.99998 18.4588C9.58577 18.4588 9.24998 18.123 9.24998 17.7088V16.4588C9.24998 16.0445 9.58577 15.7088 9.99998 15.7088ZM5.96356 15.0972C6.25646 14.8043 6.25646 14.3295 5.96356 14.0366C5.67067 13.7437 5.1958 13.7437 4.9029 14.0366L4.01902 14.9204C3.72613 15.2133 3.72613 15.6882 4.01902 15.9811C4.31191 16.274 4.78679 16.274 5.07968 15.9811L5.96356 15.0972ZM4.29224 10.0001C4.29224 10.4143 3.95645 10.7501 3.54224 10.7501H2.29224C1.87802 10.7501 1.54224 10.4143 1.54224 10.0001C1.54224 9.58592 1.87802 9.25013 2.29224 9.25013H3.54224C3.95645 9.25013 4.29224 9.58592 4.29224 10.0001ZM4.9029 5.9637C5.1958 6.25659 5.67067 6.25659 5.96356 5.9637C6.25646 5.6708 6.25646 5.19593 5.96356 4.90303L5.07968 4.01915C4.78679 3.72626 4.31191 3.72626 4.01902 4.01915C3.72613 4.31204 3.72613 4.78692 4.01902 5.07981L4.9029 5.9637Z" fill="currentColor"/></svg>
      <svg class="dark:hidden" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M17.4547 11.97L18.1799 12.1611C18.265 11.8383 18.1265 11.4982 17.8401 11.3266C17.5538 11.1551 17.1885 11.1934 16.944 11.4207L17.4547 11.97ZM8.0306 2.5459L8.57989 3.05657C8.80718 2.81209 8.84554 2.44682 8.67398 2.16046C8.50243 1.8741 8.16227 1.73559 7.83948 1.82066L8.0306 2.5459ZM12.9154 13.0035C9.64678 13.0035 6.99707 10.3538 6.99707 7.08524H5.49707C5.49707 11.1823 8.81835 14.5035 12.9154 14.5035V13.0035ZM16.944 11.4207C15.8869 12.4035 14.4721 13.0035 12.9154 13.0035V14.5035C14.8657 14.5035 16.6418 13.7499 17.9654 12.5193L16.944 11.4207ZM16.7295 11.7789C15.9437 14.7607 13.2277 16.9586 10.0003 16.9586V18.4586C13.9257 18.4586 17.2249 15.7853 18.1799 12.1611L16.7295 11.7789ZM10.0003 16.9586C6.15734 16.9586 3.04199 13.8433 3.04199 10.0003H1.54199C1.54199 14.6717 5.32892 18.4586 10.0003 18.4586V16.9586ZM3.04199 10.0003C3.04199 6.77289 5.23988 4.05695 8.22173 3.27114L7.83948 1.82066C4.21532 2.77574 1.54199 6.07486 1.54199 10.0003H3.04199ZM6.99707 7.08524C6.99707 5.52854 7.5971 4.11366 8.57989 3.05657L7.48132 2.03522C6.25073 3.35885 5.49707 5.13487 5.49707 7.08524H6.99707Z" fill="currentColor"/></svg></button>
     <div class="relative" data-dd="notif">
      <button class="${iconBtn}" data-act="dd" data-v="notif" aria-label="Notificações">${crit?`<span class="absolute top-0.5 right-0 z-10 flex h-2 w-2 rounded-full bg-orange-400"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75"></span></span>`:""}${ico("bell",20)}</button>
      ${openDD==="notif"?`<div class="absolute right-0 mt-[17px] flex max-h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg sm:w-[361px] dark:border-gray-800 dark:bg-gray-dark" style="z-index:100">
       <div class="mb-3 flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-700"><h5 class="text-lg font-semibold text-gray-800 dark:text-gray-200">Notificações</h5><span class="rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">${A.length}</span></div>
       <ul class="custom-scrollbar flex h-auto flex-col overflow-y-auto">${A.slice(0,12).map(a=>`<li><a href="#${a.r}" data-act="dd-close" class="flex gap-3 rounded-lg border-b border-gray-100 p-3 px-4 hover:bg-gray-100 dark:border-gray-800 dark:hover:bg-white/5" style="text-decoration:none"><span class="relative grid h-10 w-10 flex-none place-items-center rounded-full ${a.t==="crit"?"bg-error-50 text-error-600 dark:bg-error-500/15":a.t==="warn"?"bg-warning-50 text-warning-600 dark:bg-warning-500/15":"bg-brand-50 text-brand-500 dark:bg-brand-500/15"}">${ico(a.i,18)}<span class="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-[1.5px] border-white dark:border-gray-900 ${a.t==="crit"?"bg-error-500":a.t==="warn"?"bg-warning-500":"bg-success-500"}"></span></span><span class="block"><span class="mb-1.5 block text-theme-sm text-gray-500 dark:text-gray-400"><span class="font-medium text-gray-800 dark:text-white/90">${esc(a.m)}</span></span><span class="flex items-center gap-2 text-theme-xs text-gray-500 dark:text-gray-400"><span>${a.t==="crit"?"Crítico":a.t==="warn"?"Atenção":"Informativo"}</span><span class="h-1 w-1 rounded-full bg-gray-400"></span><span>hoje</span></span></span></a></li>`).join("")||'<li class="p-4 text-theme-sm text-gray-500">Nenhuma notificação.</li>'}</ul>
       <a href="#painel" data-act="dd-close" class="mt-3 block rounded-lg border border-gray-300 bg-white px-4 py-2 text-center text-sm font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700" style="text-decoration:none">Ver todos os alertas</a></div>`:""}
     </div>
    </div>
    <div class="relative" data-dd="user">
     <button class="flex items-center text-gray-700 dark:text-gray-400" data-act="dd" data-v="user" aria-label="Menu do usuário"><span class="mr-3 grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white" style="background:${safeHex(hashCor(userNome))}">${esc(userIni)}</span><span class="mr-1 hidden text-theme-sm font-medium sm:block">${esc(userNome.split(" ")[0])}</span><svg class="transition-transform duration-200 ${openDD==="user"?"rotate-180":""}" width="18" height="20" viewBox="0 0 18 20" fill="none"><path d="M4.3125 8.65625L9 13.3437L13.6875 8.65625" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
     ${openDD==="user"?`<div class="absolute right-0 mt-[17px] flex w-[290px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark" style="z-index:100">
      <div><span class="block text-theme-sm font-medium text-gray-700 dark:text-gray-400">${esc(userNome)}</span><span class="mt-0.5 block text-theme-xs text-gray-500 dark:text-gray-400">${esc((typeof SB!=="undefined"&&SB.session&&SB.session.user&&SB.session.user.email)||"modo demonstração")} · ${esc(pEf)}</span>
       <span class="mt-1 inline-flex items-center gap-1.5 rounded-md bg-brand-50 px-2 py-0.5 text-theme-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">${ico("building",12)} ${esc((S.tenant&&S.tenant.nome)||"Consultoria")}</span></div>
      ${canSim ? `<div class="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2.5 dark:border-gray-800 dark:bg-white/[0.03]">
        <label for="selPerfil" class="mb-1 block text-theme-xs font-medium text-gray-500 dark:text-gray-400">Simular perfil de usuário</label>
        <select id="selPerfil" class="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-theme-xs font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" aria-label="Pré-visualizar perfil">${PERFIS_UI.map(p=>`<option ${S.perfil===p?"selected":""}>${esc(p)}</option>`).join("")}</select>
      </div>` : ""}
      ${(typeof ehAdminGlobal==="function" && ehAdminGlobal()) ? `<div class="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2.5 dark:border-gray-800 dark:bg-white/[0.03]">
        <label for="userTenantSel" class="mb-1 block text-theme-xs font-medium text-gray-500 dark:text-gray-400">Empresa ativa (visão multi-tenant)</label>
        ${(SB.empresas && SB.empresas.length) ? `<select id="userTenantSel" class="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-theme-xs font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90">${SB.empresas.map(e=>`<option value="${esc(e.id)}" ${SB.ctx&&SB.ctx.tenant_id===e.id?"selected":""}>${esc(e.nome)} (${e.clientes||0} cli.)</option>`).join("")}</select>` : `<button type="button" data-act="adm-empresas" class="btn sm" style="width:100%;justify-content:center">${ico("users",14)} Selecionar empresa…</button>`}
      </div>` : ""}
      <ul class="flex flex-col gap-1 border-b border-gray-200 pt-3 pb-3 dark:border-gray-800">
       ${[...(typeof ehAdminGlobal==="function"&&ehAdminGlobal()?[["adm-empresas","users","Trocar empresa (admin global)"],["sb-conta","lock","Banco de dados (Supabase)"]]:[]),["user-edit","building","Perfil da consultoria"],["go-admin","cog","Configurações da conta"],["ajuda","spark","Guia passo a passo e ajuda"]].map(([a,i,l])=>`<li><button data-act="${a}" class="group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-theme-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"><span class="text-gray-500 group-hover:text-gray-700 dark:text-gray-400">${ico(i,22)}</span>${l}</button></li>`).join("")}
      </ul>
      <button data-act="sair" class="group mt-3 flex items-center gap-3 rounded-lg px-3 py-2 text-theme-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"><span class="text-gray-500">${ico("back",22)}</span>Sair</button></div>`:""}
    </div>
   </div></div>`;
}

/* ================= PAINEL (layout Ecommerce do TailAdmin) ================= */
let statTab = "mensal";
function serieMensal(){
  const M = []; for (let i=-11;i<=0;i++){ const d = new Date(HOJE); d.setDate(1); d.setMonth(d.getMonth()+i); const k = iso(d).slice(0,7);
    const rec = sum(S.contratos.flatMap(c=>c.parcelas||[]).filter(p=>(p.data||"").slice(0,7)===k),p=>p.valor);
    const cus = sum(S.horas.filter(h=>(h.data||"").slice(0,7)===k),h=>h.horas)*130;
    M.push({l:d.toLocaleDateString("pt-BR",{month:"short"}).replace(".",""), y:d.getFullYear(), q:Math.floor(d.getMonth()/3)+1, rec, cus}); }
  return M;
}
function vPainel(){
  const ativos = S.clientes.filter(c=>c.status==="Ativo"), pl = pipeline(), A = alertas();
  const risco = S.projetos.filter(p=>p.risco==="Alto"||(p.fase!=="Encerrado"&&dias(p.prazo)<0)).length;
  const venc90 = S.contratos.filter(c=>c.status==="Assinado"&&dias(c.fim)>=0&&dias(c.fim)<=90).length;
  const M = serieMensal(), last6 = M.slice(-6);
  const q = Math.floor(HOJE.getMonth()/3)+1, qMeses = M.filter(m=>m.y===HOJE.getFullYear()&&m.q===q);
  const meta = S.metaTrimestre || 75000, realQ = sum(qMeses,m=>m.rec), pctMeta = Math.min(100, realQ/meta*100);
  const mesAtual = M[M.length-1].rec, mesAnt = M[M.length-2].rec, varMes = mesAnt ? (mesAtual-mesAnt)/mesAnt*100 : 0;
  const badge = (v) => `<span class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ${v>=0?"bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500":"bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500"}">${v>=0?"↑":"↓"} ${Math.abs(v).toFixed(1).replace(".",",")}%</span>`;
  const metric = (icn,l,v,b) => `<div class="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 dark:border-gray-800 dark:bg-white/[0.03] fade-up kpi"><div class="ic">${ico(icn,24)}</div><div class="mt-0 flex items-end justify-between gap-2"><div><span class="text-sm text-gray-500 dark:text-gray-400">${esc(l)}</span><h4 class="mt-2 text-title-sm font-bold text-gray-800 dark:text-white/90" style="font-size:28px;line-height:36px">${v}</h4></div>${b}</div></div>`;
  let ser = M; if (statTab==="trimestral"){ const g = {}; M.forEach(m=>{ const k = m.q+"T/"+String(m.y).slice(2); g[k] = g[k]||{l:k,rec:0,cus:0}; g[k].rec += m.rec; g[k].cus += m.cus; }); ser = Object.values(g); } else if (statTab==="anual"){ const g = {}; M.forEach(m=>{ g[m.y] = g[m.y]||{l:String(m.y),rec:0,cus:0}; g[m.y].rec += m.rec; g[m.y].cus += m.cus; }); ser = Object.values(g); }
  const statChart = window.ApexCharts ? apx(merge(baseOpts(),{chart:{type:"area",height:310},legend:{show:true,position:"top",horizontalAlign:"left"},colors:["#465FFF","#9CB9FF"],stroke:{curve:"straight",width:[2,2]},fill:{type:"gradient",gradient:{opacityFrom:.55,opacityTo:0}},markers:{size:0,strokeColors:"#fff",strokeWidth:2,hover:{size:6}},series:[{name:"Receita faturada",data:ser.map(s=>Math.round(s.rec))},{name:"Custo de horas",data:ser.map(s=>Math.round(s.cus))}],xaxis:{categories:ser.map(s=>s.l),axisBorder:{show:false},axisTicks:{show:false}},yaxis:{labels:{formatter:v=>brlK(v)}},tooltip:{y:{formatter:v=>brl(v)}}}),310) : "";
  const salesChart = chartCols(last6.map((m,i)=>({l:m.l,v:Math.round(m.rec/1000)})),{h:200,fmt:v=>v+" mil",name:"Faturamento (R$ mil)"});
  const cts = S.contratos.slice().sort((a,b)=>(b.inicio||"").localeCompare(a.inicio||"")).slice(0,6);
  const hoje = S.agenda.filter(a=>a.data===iso(HOJE)).sort((a,b)=>(a.hora||"").localeCompare(b.hora||""));
  const nome = ((S.tenant&&S.tenant.consultor)||"Consultor").split(" ")[0];
  const guiaBanner = typeof nxOnboardingHtml === "function" ? nxOnboardingHtml() : "";
  return `<div class="page-head"><div><nav class="crumb"><span>Início</span><svg width="17" height="16" viewBox="0 0 17 16" fill="none"><path d="M6.0765 12.667L10.2432 8.50033L6.0765 4.33366" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Visão geral</b></nav><h1 style="margin-top:6px">Olá, ${esc(nome)}</h1><p>${ativos.length} cliente(s) ativo(s), ${S.projetos.filter(p=>p.fase!=="Encerrado").length} projeto(s) em andamento e ${A.filter(a=>a.t==="crit").length} ponto(s) crítico(s) hoje.</p></div><div class="row"><a class="btn primary" href="#assistente-diag">${ico("pulse")} Criar diagnóstico</a><a class="btn" href="#relatorios">${ico("doc")} Relatórios</a><button class="btn" data-act="novo-rapido">${ico("plus")} Novo</button></div></div>
  ${guiaBanner}
  <div class="grid grid-cols-12 gap-4 md:gap-6">
   <div class="col-span-12 space-y-6 xl:col-span-7">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">
     ${metric("building","Clientes ativos",`<span data-count="${ativos.length}">${ativos.length}</span>`,`<span class="inline-flex rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-medium text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">${S.clientes.filter(c=>c.status==="Prospect").length} prospects</span>`)}
     ${metric("money","Receita recorrente (MRR)",brlK(mrr()),badge(varMes))}
     ${metric("funnel","Pipeline ponderado",brlK(pl.pond),`<span class="inline-flex rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-medium text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">${pl.n} oport.</span>`)}
     ${metric("alert","Projetos em risco",`<span data-count="${risco}">${risco}</span>`,`<span class="inline-flex rounded-full px-2.5 py-0.5 text-sm font-medium ${venc90?"bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400":"bg-success-50 text-success-600"}">${venc90} a vencer</span>`)}
    </div>
    <div class="overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 pt-5 sm:px-6 sm:pt-6 dark:border-gray-800 dark:bg-white/[0.03] fade-up">
     <div class="flex items-center justify-between"><h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">Faturamento mensal</h3><a href="#financeiro" class="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300" aria-label="Abrir financeiro">${ico("more",24)}</a></div>
     <div class="custom-scrollbar max-w-full overflow-x-auto"><div class="-ml-4 min-w-[560px] pl-2 xl:min-w-full">${salesChart}</div></div></div>
   </div>
   <div class="col-span-12 xl:col-span-5">
    <div class="h-full rounded-2xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-white/[0.03] fade-up">
     <div class="rounded-2xl bg-white px-5 pt-5 pb-8 shadow-theme-xs sm:px-6 sm:pt-6 sm:pb-11 dark:bg-gray-900">
      <div class="flex justify-between"><div><h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">Meta de receita do trimestre</h3><p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">Meta definida para o ${q}º trimestre</p></div><button data-act="meta-edit" class="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300" aria-label="Editar meta">${ico("edit",20)}</button></div>
      <div class="relative">${gauge(pctMeta,{label:pct(pctMeta),w:300,c:"#465fff"})}<span class="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-success-50 px-3 py-1 text-xs font-medium text-success-600 dark:bg-success-500/15 dark:text-success-500">${varMes>=0?"+":""}${Math.round(varMes)}% no mês</span></div>
      <p class="mx-auto mt-6 w-full max-w-[380px] text-center text-sm text-gray-500 sm:text-base dark:text-gray-400">Você faturou ${brl(mesAtual)} neste mês, ${varMes>0?"acima do":varMes<0?"abaixo do":"igual ao"} mês anterior. ${pctMeta>=100?"Meta batida!":"Faltam "+brl(Math.max(0,meta-realQ))+" para a meta."}</p>
     </div>
     <div class="flex items-center justify-center gap-5 px-6 py-4 sm:gap-8 sm:py-5">
      ${[["Meta",brlK(meta),""],["Faturado",brlK(realQ),realQ>=meta?"up":"dn"],["Este mês",brlK(mesAtual),varMes>=0?"up":"dn"]].map(([l,v,t],i)=>`${i?'<div class="h-7 w-px bg-gray-200 dark:bg-gray-800"></div>':""}<div><p class="mb-1 text-center text-theme-xs text-gray-500 sm:text-sm dark:text-gray-400">${l}</p><p class="flex items-center justify-center gap-1 text-base font-semibold text-gray-800 sm:text-lg dark:text-white/90">${v}${t?`<span class="${t==="up"?"text-success-600":"text-error-600"}">${t==="up"?"↑":"↓"}</span>`:""}</p></div>`).join("")}
     </div></div>
   </div>
   <div class="col-span-12">
    <div class="rounded-2xl border border-gray-200 bg-white px-5 pt-5 pb-5 sm:px-6 sm:pt-6 dark:border-gray-800 dark:bg-white/[0.03] fade-up">
     <div class="mb-6 flex flex-col gap-5 sm:flex-row sm:justify-between"><div><h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">Receita × custo de horas</h3><p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">Parcelas faturadas e custo estimado das horas apontadas</p></div>
      <div class="tabs" style="margin:0">${[["mensal","Mensal"],["trimestral","Trimestral"],["anual","Anual"]].map(([k,l])=>`<button class="${statTab===k?"on":""}" data-act="stat-tab" data-v="${k}">${l}</button>`).join("")}</div></div>
     <div class="custom-scrollbar max-w-full overflow-x-auto"><div class="min-w-[900px] xl:min-w-full">${statChart}</div></div></div>
   </div>
   <div class="col-span-12 xl:col-span-5">
    <div class="h-full rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03] fade-up">
     <div class="flex justify-between"><div><h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">Saúde da carteira</h3><p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">Contratos, inadimplência, prazos, NPS e engajamento</p></div><a href="#clientes" class="text-gray-400 hover:text-gray-700" aria-label="Ver clientes">${ico("more",24)}</a></div>
     <div class="mt-6 space-y-5">${S.clientes.map(c=>{ const h = saudeCliente(c); return `<a href="#cliente-${c.id}" class="flex items-center justify-between gap-3" style="text-decoration:none"><div class="flex min-w-0 items-center gap-3">${monoCli(c,"width:40px;height:40px;font-size:14px;border-radius:50%")}<div class="min-w-0"><p class="truncate text-theme-sm font-semibold text-gray-800 dark:text-white/90">${esc(c.fantasia)}</p><span class="block text-theme-xs text-gray-500 dark:text-gray-400">${esc(c.segmento||"—")} · ${c.colab||0} colab.</span></div></div><div class="flex w-full max-w-[150px] items-center gap-3"><div class="bar flex-1" style="height:8px"><i style="width:${h.s}%;background:${h.cor}"></i></div><p class="w-9 text-right text-theme-sm font-medium text-gray-800 dark:text-white/90">${h.s}</p></div></a>`; }).join("")||'<div class="small muted">Nenhum cliente cadastrado ainda. <button class="btn sm primary" style="margin-top:10px" data-act="cli-novo">Cadastrar primeiro cliente</button></div>'}</div></div>
   </div>
   <div class="col-span-12 xl:col-span-7">
    <div class="h-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-4 pt-4 pb-3 sm:px-6 dark:border-gray-800 dark:bg-white/[0.03] fade-up">
     <div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">Contratos recentes</h3><div class="flex items-center gap-3"><a class="btn sm" href="#financeiro">${ico("money")} Financeiro</a><a class="btn sm" href="#contratos">Ver todos</a></div></div>
     <div class="max-w-full overflow-x-auto"><table class="min-w-full"><thead class="border-y border-gray-100 dark:border-gray-800"><tr>${["Cliente","Serviços","Valor","Status"].map(h=>`<th class="py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400">${h}</th>`).join("")}</tr></thead>
     <tbody class="divide-y divide-gray-100 dark:divide-gray-800">${cts.map(c=>{ const cl = CLI(c.cliente)||{fantasia:"—"}; return `<tr class="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02]" data-act="go" data-r="contrato-${c.id}"><td class="py-3"><div class="flex items-center gap-3">${monoCli(cl,"width:48px;height:48px;border-radius:8px")}<div><p class="text-theme-sm font-medium text-gray-800 dark:text-white/90">${esc(cl.fantasia)}</p><span class="text-theme-xs text-gray-500 dark:text-gray-400">${esc(c.numero)} · ${esc(c.tipo)}</span></div></div></td><td class="py-3 text-theme-sm text-gray-500 dark:text-gray-400">${(c.servicos||[]).map(s=>esc((SERV(s)||{}).codigo||"")).filter(Boolean).join(", ")||"—"}</td><td class="py-3 text-theme-sm text-gray-500 dark:text-gray-400">${brl(c.valor)}</td><td class="py-3"><span class="pill ${c.status==="Assinado"?(dias(c.fim)<=30?"p-warn":"p-ok"):c.status==="Em assinatura"?"p-warn":"p-mut"}">${c.status==="Assinado"&&dias(c.fim)<=30?"Vence em "+dias(c.fim)+"d":esc(c.status)}</span></td></tr>`; }).join("")||'<tr><td colspan="4" class="py-6 text-center text-theme-sm text-gray-500">Nenhum contrato registrado ainda.</td></tr>'}</tbody></table></div></div>
   </div>
   <div class="col-span-12 xl:col-span-7"><div class="card fade-up h-full"><div class="card-h"><h3>Alertas e pendências</h3><span class="pill p-crit">${A.filter(a=>a.t==="crit").length} críticos</span></div>
     ${A.slice(0,7).map(a=>`<div class="alert"><span class="ai" style="background:var(--${a.t==="acc"?"accent":a.t}-soft);color:var(--${a.t==="acc"?"accent":a.t})">${ico(a.i)}</span><div style="flex:1;min-width:0"><div class="small" style="font-weight:500;color:var(--ink)">${esc(a.m)}</div><div class="row" style="margin-top:4px"><a class="xs" href="#${a.r}">Abrir</a>${a.act==="renovar"?`<button class="btn sm ghost" data-act="renovar" data-id="${a.id}" style="padding:2px 8px">Gerar renovação</button>`:""}</div></div></div>`).join("")||'<p class="muted small">Nenhum alerta pendente.</p>'}</div></div>
   <div class="col-span-12 xl:col-span-5"><div class="card fade-up h-full"><div class="card-h"><h3>Agenda de hoje</h3><a class="small" href="#agenda">Ver agenda</a></div>
     ${hoje.map(a=>`<div class="flex items-center gap-3 border-t border-gray-100 py-3 first:border-0 dark:border-gray-800"><div class="grid h-12 w-12 flex-none place-items-center rounded-xl bg-brand-50 text-sm font-semibold text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">${esc(a.hora)}</div><div class="min-w-0 flex-1"><p class="text-theme-sm font-medium text-gray-800 dark:text-white/90">${esc(a.titulo)}</p><p class="text-theme-xs text-gray-500 dark:text-gray-400">${esc(cliNome(a.cliente))} · ${esc(a.local)}</p></div><span class="pill p-mut">${esc(a.tipo)}</span></div>`).join("") || '<p class="muted small">Sem compromissos hoje.</p>'}</div></div>
  </div>`;
}

/* ================= AÇÕES DO SHELL ================= */
function rerenderShell(){ renderNav(rota()); renderTop(); }
const EXTRA_HANDLERS = {
 "sb-toggle": el => { const v = el.dataset.v; openSub = openSub===v ? "" : v; renderNav(rota()); },
 "sb-menu": () => { if (window.innerWidth >= 1280){ sbCollapsed = !sbCollapsed; if (typeof DB!=="undefined"&&DB.savePrefs) DB.savePrefs({sb:sbCollapsed?1:0}); applySidebar(); } else { sbMobile = !sbMobile; applySidebar(); renderTop(); } },
 "app-menu": () => { appMenu = !appMenu; renderTop(); },
 theme: () => { const d = !isDark(); document.documentElement.classList.toggle("dark", d);  if (typeof DB!=="undefined"&&DB.savePrefs) DB.savePrefs(null, {theme:d?"dark":"light"}); render(true); },
 dd: el => { openDD = openDD===el.dataset.v ? null : el.dataset.v; renderTop(); },
 "dd-close": () => { openDD = null; renderTop(); },
 "search-go": () => { openDD = null; searchQ = ""; renderTop(); },
 "stat-tab": el => { statTab = el.dataset.v; render(true); },
 "meta-edit": () => openForm("Meta de receita do trimestre",[{k:"m",l:"Meta (R$)",t:"number",req:1}],{m:S.metaTrimestre||75000},v=>{ S.metaTrimestre = +v.m; if (typeof DB!=="undefined"&&DB.updateTenant) DB.updateTenant({meta_trimestre:+v.m}); }),
 "user-edit": () => { openDD = null; renderTop(); go("perfil-consultoria"); },
 "go-admin": () => { openDD = null; go("admin"); }, "go-ia": () => { openDD = null; go("ia"); },
 sair: () => { openDD = null; renderTop(); toast("Sessão encerrada (demonstração)"); }
};
document.addEventListener("click", e => {
  if (openDD && !e.target.closest("[data-dd]")){ openDD = null; if (e.target.id!=="hubSearch") renderTop(); }
  if (sbMobile && e.target.closest("#backdrop")){ sbMobile = false; applySidebar(); renderTop(); }
  if (sbMobile && e.target.closest("#sidebar a[href]")){ sbMobile = false; applySidebar(); }
}, true);
const _debSearch = debounce(() => { openDD = searchQ.trim() ? "search" : null; renderSearchDD(); }, 160);
document.addEventListener("input", e => { if (e.target.id==="hubSearch"){ searchQ = e.target.value; _debSearch(); } });
document.addEventListener("keydown", e => { if ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==="k"){ e.preventDefault(); const s = $("#hubSearch"); if (s) s.focus(); } if (e.key==="Escape" && openDD){ openDD = null; renderTop(); } });
window.addEventListener("hashchange", () => { openSub = null; });
