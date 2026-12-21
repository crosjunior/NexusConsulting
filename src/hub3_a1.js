
/* ================= CORE ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const uid = p => (p||"x") + Math.random().toString(36).slice(2,8) + Date.now().toString(36).slice(-3);
const brl = n => (Number(n)||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});
const brlK = n => { n = Number(n)||0; return n>=1e6 ? "R$ "+(n/1e6).toFixed(1).replace(".",",")+" mi" : n>=1e4 ? "R$ "+Math.round(n/1e3)+" mil" : brl(n); };
const pct = n => Math.round(Number(n)||0) + "%";
const f1 = n => (Number(n)||0).toFixed(1).replace(".",",");
const fd = s => { if (!s) return "—"; const d = new Date(s.length===10 ? s+"T12:00:00" : s); return d.toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"2-digit"}); };
const fdl = s => { const d = new Date(s.length===10 ? s+"T12:00:00" : s); return d.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"}); };
const dias = s => Math.round((new Date(s+"T12:00:00") - HOJE)/864e5);
const sum = (a,f) => a.reduce((s,x)=>s+(f?f(x):x),0);
const avg = a => a.length ? sum(a)/a.length : 0;
const hashCor = s => { let h = 0; for (const c of String(s)) h = (h*31 + c.charCodeAt(0))|0; return `hsl(${Math.abs(h)%360} 55% 46%)`; };
const ini = n => String(n||"?").split(" ").filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
var avatar = (n, cls="") => `<span class="av ${cls}" style="background:${hashCor(n)}" aria-hidden="true">${esc(ini(n))}</span>`;
const IC = {
 home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.5-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.7 3.2 2.6 3.5 5.5"/>',
 building:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
 funnel:'<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
 box:'<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
 file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
 money:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
 kanban:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M5.5 7h1.5M11 7h2M17 7h1.5M11 11h2"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 form:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v3H9zM8.5 11h7M8.5 15h5"/>',
 pulse:'<path d="M3 12h4l2-6 4 12 2-6h6"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
 disc:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 grid:'<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><rect x="16" y="9.5" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/><rect x="9.5" y="16" width="5" height="5" rx="1"/><rect x="16" y="16" width="5" height="5" rx="1"/>',
 grad:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
 route:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
 heart:'<path d="M12 20s-7.5-4.6-9.2-9.4C1.6 7 4 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4 20 4 22.4 7 21.2 10.6 19.5 15.4 12 20 12 20z"/>',
 shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
 portal:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3M7 9h5M7 13h10"/>',
 cog:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>', back:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>', copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
 check:'<path d="M4 12l5 5L20 6"/>', alert:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>', bell:'<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19a2 2 0 0 0 4 0"/>',
 play:'<path d="M7 4l13 8-13 8z"/>', stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>', send:'<path d="M3 11l18-8-8 18-2-8z"/>', lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>', whats:'<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1.2-1.2 2 1-.4 1.6c-3.6.4-8-4-7.6-7.6L10.3 7l1 2z"/>',
 doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
};
const ico = (k, s=17) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]||""}</svg>`;

/* forms derivados */
const FORM_TD = {id:"f_td",nome:"Diagnóstico de Maturidade em T&D",tipo:"Maturidade",versao:2,status:"Publicado",tempo:"10 min",
  secoes:PILARES.map(p=>({nome:p.nome,dim:p.curto,perguntas:p.perguntas.map(q=>({id:q.id,t:q.t,tipo:"escala5"}))}))};
const FORMS_NATIVOS = [DIAG_ORG, FORM_TD, FORM_CLIMA];

/* ================= ESTADO ================= */
const LS = "ca_hrhub_v2";
let LEGADO = null; try { LEGADO = JSON.parse(localStorage.getItem(LS)); } catch(e) { LEGADO = null; }   // só para migrar dados antigos ao banco (uma única vez)
let S = seedState();
let remote = null, writing = false, pending = false, saveT = null;
function persistLocal(){ /* sem gravação local: a base de dados é a única fonte dos dados */ }
function save(){ S.updatedAt = Date.now(); persistLocal(); clearTimeout(saveT); saveT = setTimeout(pushRemote, 1000); }
async function pushRemote(){
  if (!remote) return; if (writing){ pending = true; return; }
  writing = true;
  try { await remote.set({json:JSON.stringify(S), updatedAt:S.updatedAt}); setSync(true); } catch(e){ setSync(false,"Falha ao salvar na nuvem"); }
  writing = false; if (pending){ pending = false; pushRemote(); }
}
function setSync(ok, t){ const d = $("#syncDot"), tx = $("#syncTxt"); if (d) d.className = "dot"+(ok?" ok":""); if (tx) tx.textContent = t || (ok?"Gravado na base de dados":"Aguardando conexão com a base de dados"); }
let AI = null;
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    window.claude.use("sample").then(s => { AI = s; }).catch(()=>{});
    const [u, db] = await Promise.all([window.claude.use("user"), window.claude.use("db")]);
    if (!u || !db) return; const id = await u.id(); if (!id) return;
    const ref = db.doc("data/users/"+id+"/hub"); const snap = await ref.get(); remote = ref;
    if (snap.exists){ const d = snap.data(); if (d && d.json && (d.updatedAt||0) > (S.updatedAt||0)){ const n = JSON.parse(d.json); if (n.v===2){ S = n; persistLocal(); render(); } } else if ((S.updatedAt||0) > (d.updatedAt||0)) pushRemote(); }
    else if (S.updatedAt) pushRemote();
    setSync(true);
  } catch(e){}
})();
function logA(acao, obj, just){ S.auditoria.unshift({data:new Date().toISOString(),user:S.tenant.consultor+" ("+S.perfil+")",acao,obj,just:just||""}); S.auditoria = S.auditoria.slice(0,300); }

const safeHex = (c, fb="#465fff") => /^#[0-9a-f]{3,8}$/i.test(String(c||"").trim()) ? String(c).trim() : fb;
const safeHttpUrl = u => /^https?:\/\//i.test(String(u||"").trim()) ? String(u).trim() : "";
function debounce(fn, ms=180){ let t; return (...a)=>{ clearTimeout(t); t = setTimeout(()=>fn(...a), ms); }; }
function consultoresOpts(){
  const set = new Set();
  if (S && S.tenant && S.tenant.consultor) set.add(S.tenant.consultor);
  (S && S.usuarios || []).filter(u => !u.convite && u.ativo !== false && ["Dono","Consultor","Analista","dono","consultor","analista"].includes(u.perfil)).forEach(u => { if (u.nome) set.add(u.nome); });
  const arr = [...set].filter(Boolean);
  return arr.length ? arr : ["Consultor principal"];
}
const CLI = id => S.clientes.find(c=>c.id===id);
const cliNome = id => (CLI(id)||{}).fantasia || "—";
const PES = id => S.colaboradores.find(p=>p.id===id);
const pesNome = id => (PES(id)||{}).nome || "—";
const SERV = id => S.servicos.find(s=>s.id===id);
const servNome = id => (SERV(id)||{}).nome || id;
const SETOR = id => S.setores.find(s=>s.id===id);
const CLIENT_SCOPED_ROUTES = new Set(["avaliacoes","aprovacoes","gestao-acessos","ninebox","disc","competencias","td","trilhas","portal"]);
function fcAtivo(){
  if (!S || !S.clienteSel) return "";
  if (!CLI(S.clienteSel)) return "";
  if (typeof rota === "function"){
    const r = String(rota() || "").split("?")[0];
    if (CLIENT_SCOPED_ROUTES.has(r) || /^(cliente-|ciclo-|aval-|trilha-)/.test(r)) return S.clienteSel;
    if (typeof document !== "undefined" && document.getElementById("selCliente")) return S.clienteSel;
    return "";
  }
  return S.clienteSel;
}
const fc = arr => { const cid = fcAtivo(); return cid ? (arr||[]).filter(x => x.cliente === cid) : (arr||[]); };
const fcCargos = arr => { const cid = fcAtivo(); return cid ? (arr||[]).filter(g => !g.cliente || g.global || g.cliente === cid) : (arr||[]); };
const NIVEIS_CARGO = ["Executivo", "Estratégico", "Tático", "Operacional"];
const SEGMENTOS_15 = [
  "Agronegócio","Alimentação e Bebidas","Comércio e Varejo","Construção Civil e Imobiliário",
  "Educação","Energia e Saneamento","Financeiro e Seguros","Indústria e Manufatura",
  "Logística e Transportes","Marketing, Mídia e Comunicação","Saúde e Farmacêutico",
  "Serviços Corporativos e Consultoria","Tecnologia da Informação e SaaS","Telecomunicações",
  "Turismo, Hotelaria e Eventos"
];
const CARGOS_20_PADRAO = [
  "Analista Administrativo","Analista Comercial","Analista de Marketing","Analista de Recursos Humanos",
  "Analista Financeiro","Assistente Administrativo","Auxiliar de Operações","Coordenador",
  "Desenvolvedor de Software","Diretor","Especialista","Estagiário",
  "Gerente","Gestor","Líder de Equipe","Operador de Produção / Logística",
  "Recepcionista","Supervisor","Técnico de Segurança do Trabalho","Vendedor / Executivo de Contas"
];
function isCargoGestor(c){
  return /\b(gestor|gestora|gerente|coordenador|coordenadora|supervisor|supervisora|diretor|diretora|líder|lider|head)\b/i.test(String(c||""));
}
function ensureCargosPadrao(cid){
  if (!S || !Array.isArray(S.cargos)) return [];
  const targetCid = cid || S.clienteSel || (S.clientes[0] && S.clientes[0].id) || "";
  const existing = S.cargos.filter(g => !targetCid || !g.cliente || g.cliente === targetCid);
  const names = new Set(existing.map(g => String(g.nome||"").trim().toLowerCase()));
  let added = false;
  CARGOS_20_PADRAO.forEach(nome => {
    if (!names.has(nome.toLowerCase())){
      const nivel = /diretor|ceo|presidente|cfo|cto|coo/i.test(nome) ? "Executivo"
        : /gerente|gestor|head/i.test(nome) ? "Estratégico"
        : /coordenador|supervisor|líder|especialista/i.test(nome) ? "Tático"
        : "Operacional";
      S.cargos.push({id:uid("cg"), cliente:targetCid, nome, nivel, cbo:"", faixaMin:0, faixaMid:0, faixaMax:0, desc:"", comps:{}});
      added = true;
    }
  });
  if (added && typeof save === "function") save();
  const list = S.cargos.filter(g => !targetCid || !g.cliente || g.cliente === targetCid);
  const seen = new Set();
  return list.filter(g => { const k = String(g.nome||"").trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }).sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
}
function fmtCNPJ(v){
  const d = String(v||"").replace(/\D/g,"").slice(0,14);
  return d.replace(/^(\d{2})(\d)/,"$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/,"$1.$2.$3").replace(/\.(\d{3})(\d)/,".$1/$2").replace(/(\d{4})(\d)/,"$1-$2");
}
function fmtCEP(v){
  const d = String(v||"").replace(/\D/g,"").slice(0,8);
  return d.replace(/^(\d{5})(\d)/,"$1-$2");
}
function fmtTelBR(v){
  const d = String(v||"").replace(/\D/g,"").slice(0,11);
  if (!d) return "";
  if (d.length <= 2) return "(" + d;
  if (d.length <= 6) return "(" + d.slice(0,2) + ") " + d.slice(2);
  if (d.length <= 10) return "(" + d.slice(0,2) + ") " + d.slice(2,6) + "-" + d.slice(6);
  return "(" + d.slice(0,2) + ") " + d.slice(2,7) + "-" + d.slice(7);
}
function maskBRL(v){
  const d = String(v||"").replace(/\D/g,"");
  if (!d) return "";
  const n = (parseInt(d,10) / 100).toFixed(2);
  const [intP, decP] = n.split(".");
  return intP.replace(/\B(?=(\d{3})+(?!\d))/g,".") + "," + decP;
}
function numToBRLMask(n){
  if (n === "" || n == null || isNaN(Number(n))) return "";
  const parts = Number(n).toFixed(2).split(".");
  return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,".") + "," + parts[1];
}
function parseBRLMask(v){
  const s = String(v||"").trim().replace(/\./g,"").replace(",",".");
  const n = parseFloat(s);
  return isNaN(n) ? "" : n;
}
function maskHMS(v){
  const d = String(v||"").replace(/\D/g,"").slice(0,7);
  if (!d) return "";
  if (d.length <= 2) return d;
  if (d.length <= 4) return d.slice(0,2) + ":" + d.slice(2);
  if (d.length <= 6) return d.slice(0,2) + ":" + d.slice(2,4) + ":" + d.slice(4);
  return d.slice(0,3) + ":" + d.slice(3,5) + ":" + d.slice(5);
}
function hoursToHMS(h){
  if (h === "" || h == null || isNaN(Number(h))) return "";
  const totalSec = Math.max(0, Math.round(Number(h) * 3600));
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return String(hh).padStart(2,"0") + ":" + String(mm).padStart(2,"0") + ":" + String(ss).padStart(2,"0");
}
function hmsToHours(v){
  const s = String(v||"").trim();
  if (!s) return "";
  const m = s.match(/^(\d{1,4}):(\d{1,2})(?::(\d{1,2}))?$/);
  if (!m) return NaN;
  const hh = parseInt(m[1],10), mm = parseInt(m[2],10), ss = parseInt(m[3]||"0",10);
  if (mm >= 60 || ss >= 60) return NaN;
  return Math.round((hh + mm/60 + ss/3600) * 10000) / 10000;
}
function isValidEmail(v){
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||"").trim());
}
function safeLogoUrl(u){
  const s = String(u||"").trim();
  if (!s) return "";
  if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
  return typeof safeHttpUrl === "function" ? safeHttpUrl(s) : (/^https?:\/\//i.test(s) ? s : "");
}
const monoCli = (c, sz="") => {
  const lu = c && safeLogoUrl(c.logoUrl);
  if (lu) return `<img src="${esc(lu)}" alt="${esc(c.fantasia||"Logo")}" class="mono" style="object-fit:cover;background:#fff;${sz}">`;
  return `<span class="mono" style="background:${safeHex(c&&c.cor, hashCor(c&&c.fantasia||""))};${sz}">${esc(ini(c&&c.fantasia||""))}</span>`;
};

/* ================= UI ================= */
function toast(m, tipo){
  const t = $("#toast"); if (!t) return;
  t.textContent = m;
  t.classList.remove("toast-ok","toast-warn","toast-err");
  if (tipo==="ok") t.classList.add("toast-ok");
  else if (tipo==="warn") t.classList.add("toast-warn");
  else if (tipo==="err") t.classList.add("toast-err");
  t.classList.add("show");
  clearTimeout(t._t);
  t._t = setTimeout(()=>t.classList.remove("show","toast-ok","toast-warn","toast-err"), tipo==="ok" ? 4500 : 2600);
}
function modal(html, wide){ const m = $("#modal"); m.className = "modal"+(wide?" wide":""); m.innerHTML = html; $("#modalBg").classList.add("show"); setTimeout(()=>{ const f = m.querySelector("input,select,textarea"); f && f.focus(); }, 50); }
function closeModal(){ $("#modalBg").classList.remove("show"); }
$("#modalBg").addEventListener("mousedown", e => { if (e.target.id==="modalBg") closeModal(); });
document.addEventListener("keydown", e => { if (e.key==="Escape") closeModal(); });
async function copiar(txt){ try { await navigator.clipboard.writeText(txt); toast("Copiado"); } catch(e){ modal(`<h3>Copie o conteúdo</h3><textarea style="min-height:300px">${esc(txt)}</textarea><div class="row"><button class="btn" data-act="close">Fechar</button></div>`, true); } }
async function sha256(txt){ try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""); } catch(e){ let h=0; for(const c of txt) h=(h*31+c.charCodeAt(0))|0; return "fallback-"+Math.abs(h).toString(16); } }

/* formulário genérico em modal */
const MODAL_GUIDES = [
  [/^novo cargo|^editar cargo/i, "<b>Orientação:</b> Defina o nome, a abrangência (<b>Global</b> para todos os clientes ou exclusiva de um cliente), o nível (<b>Executivo, Estratégico, Tático ou Operacional</b>) e as faixas salariais usadas no compa-ratio."],
  [/^nova matriz|^editar matriz/i, "<b>Orientação:</b> Nomeie a matriz, escolha a abrangência (Global ou cliente) e a disposição dos eixos (X/Y). Depois arraste competências e cargos para dentro dela."],
  [/^registrar sal[aá]rio|^editar sal[aá]rio/i, "<b>Orientação:</b> Vincule o colaborador ao cargo e informe o salário mensal bruto e a vigência. O sistema calcula o compa-ratio e a posição na faixa automaticamente."],
  [/^nova compet[eê]ncia/i, "<b>Orientação:</b> Cadastre uma competência na biblioteca com tipo, definição clara e indicadores observáveis (um por linha) para uso na matriz e nos PDIs."],
  [/^novo cliente|^editar cliente/i, "<b>Orientação:</b> Preencha os dados cadastrais da empresa (CNPJ e CEP preenchem automaticamente), segmento, porte e contatos principais."],
  [/^novo contato|^editar contato/i, "<b>Orientação:</b> Registre os dados da pessoa de contato no cliente para facilitar acompanhamentos comerciais e operacionais."],
  [/^novo colaborador|^editar colaborador/i, "<b>Orientação:</b> Cadastre ou atualize os dados do colaborador, departamento, cargo, gestor direto e vínculo para incluí-lo em ciclos, trilhas e salários."],
  [/^novo departamento|^editar departamento/i, "<b>Orientação:</b> Estruture departamentos e subdepartamentos do organograma, definindo responsável, objetivo e atividades principais."],
  [/^novo contrato|^editar contrato/i, "<b>Orientação:</b> Defina cliente, serviços contratados, valor, vigência e condições comerciais que liberam projetos e ciclos."],
  [/^novo aditivo/i, "<b>Orientação:</b> Registre alterações de escopo, prazo ou valor vinculadas a este contrato."],
  [/^nova parcela/i, "<b>Orientação:</b> Informe valor e vencimento da parcela financeira vinculada ao contrato."],
  [/^nova oportunidade|^editar oportunidade/i, "<b>Orientação:</b> Registre o negócio no funil comercial com etapa, valor estimado, probabilidade e serviços de interesse."],
  [/^motivo de perda/i, "<b>Orientação:</b> Registre o motivo pelo qual a oportunidade não avançou para gerar histórico e aprendizado comercial."],
  [/^novo servi[çc]o|^editar servi[çc]o/i, "<b>Orientação:</b> Configure o serviço do catálogo, modelo de precificação, valor base e escopo padrão para propostas."],
  [/^novo passo/i, "<b>Orientação:</b> Adicione uma etapa padrão ao fluxo de entrega deste serviço."],
  [/^novo projeto|^editar projeto/i, "<b>Orientação:</b> Vincule o projeto ao cliente e contrato, defina responsável, fase e datas de entrega."],
  [/^nova tarefa/i, "<b>Orientação:</b> Crie uma tarefa com responsável e prazo dentro do projeto selecionado."],
  [/^registrar ata/i, "<b>Orientação:</b> Documente decisões, participantes e próximos passos da reunião vinculada ao projeto."],
  [/^novo entreg[aá]vel|^solicitar ajuste/i, "<b>Orientação:</b> Registre o entregável do projeto ou solicite ajustes com descrição clara para o responsável."],
  [/^lan[çc]ar horas/i, "<b>Orientação:</b> Aponte as horas trabalhadas (HH:mm:ss) no projeto para controle de esforço e rentabilidade."],
  [/^novo compromisso/i, "<b>Orientação:</b> Agende reuniões, entregas ou marcos na agenda da consultoria."],
  [/^novo ciclo/i, "<b>Orientação:</b> Configure o ciclo de avaliação com cliente, modelo (90°/180°/360°), prazo e pesos das perspectivas somando 100%."],
  [/^calibrar/i, "<b>Orientação:</b> Ajuste a nota final em comitê com justificativa obrigatória. As notas originais permanecem preservadas."],
  [/^comit[êe] de talentos/i, "<b>Orientação:</b> Mova o colaborador no 9 Box registrando a justificativa em ata do comitê."],
  [/^aplicar disc/i, "<b>Orientação:</b> Selecione o colaborador para iniciar o questionário comportamental DISC (uso complementar, não decisório único)."],
  [/^registrar avalia[çc][aã]o/i, "<b>Orientação:</b> Lance as notas de 1 a 5 por dimensão SINAPSE (perspectiva do Gestor ou Autoavaliação) e o potencial."],
  [/^novo treinamento|^turma/i, "<b>Orientação:</b> Cadastre a turma de T&D com carga horária, modalidade, custo e indicadores de eficácia Kirkpatrick (níveis 1 a 4)."],
  [/^novo pdi|^pdi/i, "<b>Orientação:</b> Estruture o Plano de Desenvolvimento Individual no modelo 70/20/10 com objetivo, ações, responsável e prazo."],
  [/^registro de 1:1/i, "<b>Orientação:</b> Registre tópicos, combinados e percepção de humor da conversa individual (1:1)."],
  [/^nova mentoria/i, "<b>Orientação:</b> Cadastre o processo de mentoria com mentor, mentorado, objetivo e carga de sessões."],
  [/^novo invent[aá]rio nr-01|^registrar risco|^a[çc][aã]o para o risco/i, "<b>Orientação:</b> Documente o levantamento de riscos psicossociais (NR-01 / PGR), nível de risco e plano de prevenção."],
  [/^convidar usu[aá]rio|^novo usu[aá]rio|^editar usu[aá]rio/i, "<b>Orientação:</b> Defina o perfil de acesso, clientes permitidos e requisitos de segurança do usuário."],
  [/^novo documento|^editar documento/i, "<b>Orientação:</b> Envie arquivos (até 10 MB) ou vincule links externos (Google Drive/OneDrive) organizados por cliente e categoria."],
  [/^nova trilha|^editar trilha|^adicionar etapa|^inscrever profissionais|^concluir etapa/i, "<b>Orientação:</b> Organize a trilha de desenvolvimento, suas etapas, participantes inscritos e evidências de conclusão."],
  [/^nova campanha|^editar campanha/i, "<b>Orientação:</b> Configure a campanha de diagnóstico/pesquisa com público-alvo, período e instrumento."],
  [/^nova a[çc][aã]o|^evid[êe]ncia para concluir/i, "<b>Orientação:</b> Defina ou conclua a ação do plano de melhoria informando responsável, prazo e evidência."],
  [/^novo controle|^editar controle|^anexar evid[êe]ncia/i, "<b>Orientação:</b> Gerencie controles de conformidade e suas respectivas evidências documentais."],
  [/^meta de receita/i, "<b>Orientação:</b> Defina a meta financeira do trimestre para acompanhamento no painel executivo."],
  [/^perfil da consultoria/i, "<b>Orientação:</b> Atualize os dados da sua consultoria exibidos em relatórios e cabeçalhos."],
  [/^importar colaboradores/i, "<b>Orientação:</b> Carregue uma planilha CSV seguindo o modelo indicado para cadastrar colaboradores em lote."],
  [/^compartilhar diagn[óo]stico/i, "<b>Orientação:</b> Copie o link público ou QR Code para coletar respostas externas no diagnóstico."],
  [/^entrar no nexusconsulting|^criar conta/i, "<b>Orientação:</b> Informe suas credenciais para acessar sua conta ou criar um novo workspace."]
];
function modalGuideText(title){
  const t = String(title||"").replace(/<[^>]*>/g,"").trim();
  const hit = MODAL_GUIDES.find(([re]) => re.test(t));
  return hit ? hit[1] : "<b>Orientação:</b> Preencha os campos abaixo com as informações solicitadas e confirme para salvar.";
}
let FORM_CB = null;
function openForm(title, fields, vals, onSave, opts={}){
  vals = vals || {};
  const f = fields.map(x => {
    const id = "ff_"+x.k, v = vals[x.k] ?? x.d ?? "";
    let inp;
    if (x.t==="select") inp = `<select id="${id}" ${x.req?"required":""}>${x.blank===false?"":'<option value="">Selecione</option>'}${x.o.map(o=>{ const [ov,ol] = Array.isArray(o)?o:[o,o]; return `<option value="${esc(ov)}" ${String(ov)===String(v)?"selected":""}>${esc(ol)}</option>`; }).join("")}</select>`;
    else if (x.t==="textarea") inp = `<textarea id="${id}" ${x.req?"required":""} placeholder="${esc(x.ph||"")}">${esc(v)}</textarea>`;
    else if (x.t==="multi") inp = `<div class="checks" id="${id}">${x.o.map(o=>{ const [ov,ol] = Array.isArray(o)?o:[o,o]; return `<label><input type="checkbox" value="${esc(ov)}" ${(v||[]).includes(ov)?"checked":""}><span>${esc(ol)}</span></label>`; }).join("")}</div>`;
    else if (x.t==="multi_combo"){
      const selArr = Array.isArray(v) ? v.slice() : [];
      inp = `<div class="mcombo" id="${id}" data-mc-k="${esc(x.k)}">
        <div style="position:relative">
          <input type="text" class="mc-q" placeholder="${esc(x.ph||"Buscar e selecionar...")}" autocomplete="off">
          <div class="mc-dd" style="display:none;position:absolute;left:0;right:0;top:100%;z-index:40;max-height:210px;overflow:auto;background:var(--surface,#fff);border:1px solid var(--line,#d0d5dd);border-radius:10px;box-shadow:0 12px 24px rgba(16,24,40,.14);margin-top:4px"></div>
        </div>
        <div class="mc-list stack" style="gap:6px;margin-top:8px"></div>
        <input type="hidden" class="mc-val" value="${esc(JSON.stringify(selArr))}">
      </div>`;
    }
    else if (x.t==="combo"){
      inp = `<div class="scombo" id="${id}" data-sc-k="${esc(x.k)}" style="position:relative">
        <input type="text" class="sc-q" value="${esc(v)}" placeholder="${esc(x.ph||"Buscar ou selecionar...")}" autocomplete="off" ${x.req?"required":""}>
        <div class="sc-dd" style="display:none;position:absolute;left:0;right:0;top:100%;z-index:40;max-height:200px;overflow:auto;background:var(--surface,#fff);border:1px solid var(--line,#d0d5dd);border-radius:10px;box-shadow:0 12px 24px rgba(16,24,40,.14);margin-top:4px"></div>
      </div>`;
    }
    else if (x.t==="avatar_photo"){
      const pv = safeLogoUrl(v||"");
      inp = `<div class="avp-box" id="${id}">
        <div class="row nowrap" style="gap:14px;align-items:center;flex-wrap:wrap">
          <div class="avp-prev" style="width:72px;height:72px;border-radius:50%;overflow:hidden;border:2px solid var(--line,#e4e7ec);background:var(--surface-2,#f2f4f7);display:grid;place-items:center;flex:none">
            ${pv?`<img src="${esc(pv)}" alt="Foto" style="width:100%;height:100%;object-fit:cover">`:`<span class="xs muted">1:1</span>`}
          </div>
          <div class="stack" style="gap:6px;flex:1;min-width:220px">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <label class="btn sm" style="cursor:pointer;margin:0">Enviar foto (upload)<input type="file" class="avp-file" accept="image/*" style="display:none"></label>
              <button type="button" class="btn sm ghost avp-rm" style="${pv?"":"display:none"}">Remover foto</button>
            </div>
            <input type="url" class="avp-url" value="${esc(/^https?:\/\//i.test(String(v||""))?v:"")}" placeholder="Ou cole o link (URL) da foto...">
            <span class="xs muted avp-info">Foto redonda 1:1 · máx. 1080×1080px · máx. 5 MB (ajusta e recorta automaticamente).</span>
          </div>
        </div>
        <div class="avp-crop-wrap card flat" style="display:none;margin-top:10px;padding:12px">
          <div class="row between" style="margin-bottom:8px"><b class="small">Ajustar corte redondo (1:1)</b><span class="xs muted">Arraste a foto e ajuste o zoom</span></div>
          <div class="row" style="gap:14px;align-items:center;flex-wrap:wrap">
            <div style="position:relative;width:200px;height:200px;border-radius:50%;overflow:hidden;border:2px solid var(--accent,#465fff);cursor:grab;background:#101828;flex:none">
              <canvas class="avp-cv" width="200" height="200" style="display:block;width:200px;height:200px"></canvas>
            </div>
            <div class="stack" style="gap:8px;flex:1;min-width:180px">
              <label class="xs muted">Zoom: <input type="range" class="avp-zoom" min="1" max="3" step="0.05" value="1" style="width:100%"></label>
              <div class="row" style="gap:6px">
                <button type="button" class="btn sm primary avp-apply">Aplicar corte redondo</button>
                <button type="button" class="btn sm ghost avp-cancel">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
        <input type="hidden" class="avp-val" value="${esc(v||"")}">
      </div>`;
    }
    else if (x.t==="check") inp = `<label class="row small b"><input type="checkbox" id="${id}" ${v?"checked":""}> ${esc(x.cl||"Sim")}</label>`;
    else if (x.t==="brl") inp = `<input type="text" inputmode="numeric" data-mask="brl" id="${id}" value="${esc(v!==""&&v!=null?numToBRLMask(v):"")}" ${x.req?"required":""} placeholder="${esc(x.ph||"0,00")}">`;
    else if (x.t==="hms") inp = `<input type="text" inputmode="numeric" data-mask="hms" id="${id}" value="${esc(v!==""&&v!=null?hoursToHMS(v):"")}" ${x.req?"required":""} placeholder="${esc(x.ph||"00:00:00")}">`;
    else if (x.t==="telbr") inp = `<input type="text" inputmode="numeric" data-mask="telbr" id="${id}" value="${esc(fmtTelBR(v||""))}" ${x.req?"required":""} placeholder="${esc(x.ph||"(00) 00000-0000")}">`;
    else inp = `<input type="${x.t||"text"}" id="${id}" value="${esc(v)}" ${x.req?"required":""} placeholder="${esc(x.ph||"")}" ${x.t==="number"?'step="any"':""}>`;
    return `<div class="field ${x.full||x.t==="textarea"||x.t==="multi"||x.t==="multi_combo"||x.t==="avatar_photo"?"full":""}"><label for="${id}">${esc(x.l)}${x.req?" *":""}</label>${inp}${x.help?`<span class="xs muted">${esc(x.help)}</span>`:""}</div>`;
  }).join("");
  FORM_CB = () => {
    const out = {};
    for (const x of fields){
      const el = $("#ff_"+x.k);
      if (x.t==="multi") out[x.k] = [...el.querySelectorAll("input:checked")].map(i=>i.value);
      else if (x.t==="multi_combo"){ try { out[x.k] = JSON.parse(el.querySelector(".mc-val").value||"[]"); } catch(e){ out[x.k] = []; } }
      else if (x.t==="combo") out[x.k] = (el.querySelector(".sc-q").value||"").trim();
      else if (x.t==="avatar_photo") out[x.k] = (el.querySelector(".avp-val").value||"").trim();
      else if (x.t==="check") out[x.k] = el.checked;
      else if (x.t==="number") out[x.k] = el.value===""?"":Number(el.value);
      else if (x.t==="brl") out[x.k] = el.value.trim()===""?"":parseBRLMask(el.value);
      else if (x.t==="hms"){
        if (el.value.trim()===""){ out[x.k] = ""; }
        else {
          const hrs = hmsToHours(el.value);
          if (isNaN(hrs)){ toast("Formato inválido em "+x.l+" (use HH:mm:ss)"); el.focus && el.focus(); return; }
          out[x.k] = hrs;
        }
      }
      else out[x.k] = el.value.trim();
      if (x.t==="email" && out[x.k] && !isValidEmail(out[x.k])){ toast("E-mail inválido em "+x.l); el.focus && el.focus(); return; }
      if (x.req && (out[x.k]===""||out[x.k]==null||(Array.isArray(out[x.k])&&!out[x.k].length))){ toast("Preencha: "+x.l); el.focus && el.focus(); return; }
    }
    const r = onSave(out); if (r === false) return;
    if (r !== "keep_modal") closeModal();
    save(); render(true);
  };
  const guide = opts.intro || modalGuideText(title);
  modal(`<div class="row between"><h2>${esc(title)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><div class="banner info" data-modal-guide="1" style="margin:10px 0 14px;padding:10px 12px;font-size:12.5px"><span>${guide}</span></div>
  <form id="genForm" class="stack"><div class="fgrid">${f}</div><div class="row between">${opts.del?`<button type="button" class="btn danger sm" data-act="${opts.del}" data-id="${esc(vals.id||"")}">${ico("trash")} Excluir</button>`:"<span></span>"}<div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">${esc(opts.ok||"Salvar")}</button></div></div></form>`, opts.wide);
  document.querySelectorAll("#genForm [data-mask='brl']").forEach(el=>el.addEventListener("input",()=>{ el.value = maskBRL(el.value); }));
  document.querySelectorAll("#genForm [data-mask='hms']").forEach(el=>el.addEventListener("input",()=>{ el.value = maskHMS(el.value); }));
  document.querySelectorAll("#genForm [data-mask='telbr']").forEach(el=>el.addEventListener("input",()=>{ el.value = fmtTelBR(el.value); }));

  /* Wire multi_combo (combobox com busca + lista abaixo com remoção) */
  fields.filter(x=>x.t==="multi_combo").forEach(x => {
    const box = $("#ff_"+x.k); if (!box) return;
    const optsList = (x.o||[]).map(o => Array.isArray(o) ? [String(o[0]), String(o[1])] : [String(o), String(o)]);
    const qIn = box.querySelector(".mc-q"), dd = box.querySelector(".mc-dd"), listEl = box.querySelector(".mc-list"), valEl = box.querySelector(".mc-val");
    let sel = []; try { sel = JSON.parse(valEl.value||"[]"); } catch(e){ sel = []; }
    const labelOf = id => (optsList.find(o=>o[0]===id)||[id,id])[1];
    const renderSel = () => {
      valEl.value = JSON.stringify(sel);
      listEl.innerHTML = sel.length ? sel.map(id => `<div class="row between card flat" style="padding:7px 10px"><span class="small b">${esc(labelOf(id))}</span><button type="button" class="btn sm ghost mc-rm" data-v="${esc(id)}" title="Remover">✕ Remover</button></div>`).join("") : `<div class="xs muted">Nenhum item selecionado ainda. Busque acima e clique para adicionar.</div>`;
      listEl.querySelectorAll(".mc-rm").forEach(btn => btn.addEventListener("click", () => { sel = sel.filter(s=>s!==btn.dataset.v); renderSel(); renderDD(); }));
    };
    const renderDD = () => {
      const q = qIn.value.trim().toLowerCase();
      const avail = optsList.filter(([ov,ol]) => !sel.includes(ov) && (!q || ol.toLowerCase().includes(q)));
      dd.innerHTML = avail.length ? avail.map(([ov,ol]) => `<button type="button" class="mc-opt" data-v="${esc(ov)}" style="display:block;width:100%;text-align:left;padding:8px 12px;border:0;background:transparent;cursor:pointer;font-size:13px;color:var(--ink,#101828)">${esc(ol)}</button>`).join("") : `<div class="xs muted" style="padding:10px 12px">Nenhum serviço encontrado.</div>`;
      dd.querySelectorAll(".mc-opt").forEach(btn => btn.addEventListener("mousedown", ev => { ev.preventDefault(); const v = btn.dataset.v; if (!sel.includes(v)){ sel.push(v); renderSel(); } qIn.value = ""; renderDD(); }));
    };
    qIn.addEventListener("focus", () => { renderDD(); dd.style.display = "block"; });
    qIn.addEventListener("input", () => { renderDD(); dd.style.display = "block"; });
    qIn.addEventListener("blur", () => setTimeout(()=>{ dd.style.display = "none"; }, 160));
    renderSel();
  });

  /* Wire combo (combobox simples com busca) */
  fields.filter(x=>x.t==="combo").forEach(x => {
    const box = $("#ff_"+x.k); if (!box) return;
    const optsList = (x.o||[]).map(o => Array.isArray(o) ? [String(o[0]), String(o[1])] : [String(o), String(o)]);
    const qIn = box.querySelector(".sc-q"), dd = box.querySelector(".sc-dd");
    const renderDD = () => {
      const q = qIn.value.trim().toLowerCase();
      const avail = optsList.filter(([ov,ol]) => !q || ol.toLowerCase().includes(q));
      dd.innerHTML = avail.length ? avail.map(([ov,ol]) => `<button type="button" class="sc-opt" data-v="${esc(ov)}" style="display:block;width:100%;text-align:left;padding:8px 12px;border:0;background:transparent;cursor:pointer;font-size:13px;color:var(--ink,#101828)">${esc(ol)}</button>`).join("") : `<div class="xs muted" style="padding:10px 12px">${esc(x.emptyTxt||"Nenhuma opção encontrada.")}</div>`;
      dd.querySelectorAll(".sc-opt").forEach(btn => btn.addEventListener("mousedown", ev => { ev.preventDefault(); qIn.value = btn.dataset.v; dd.style.display = "none"; }));
    };
    qIn.addEventListener("focus", () => { renderDD(); dd.style.display = "block"; });
    qIn.addEventListener("input", () => { renderDD(); dd.style.display = "block"; });
    qIn.addEventListener("blur", () => setTimeout(()=>{ dd.style.display = "none"; }, 160));
  });

  /* Wire avatar_photo (upload/link, 1:1 redondo, máx 1080x1080, máx 5MB, corte redondo e compressão) */
  fields.filter(x=>x.t==="avatar_photo").forEach(x => {
    const box = $("#ff_"+x.k); if (!box) return;
    const prev = box.querySelector(".avp-prev"), fileIn = box.querySelector(".avp-file"), urlIn = box.querySelector(".avp-url"),
          rmBtn = box.querySelector(".avp-rm"), valEl = box.querySelector(".avp-val"), infoEl = box.querySelector(".avp-info"),
          cropWrap = box.querySelector(".avp-crop-wrap"), cv = box.querySelector(".avp-cv"), zoomIn = box.querySelector(".avp-zoom"),
          applyBtn = box.querySelector(".avp-apply"), cancelBtn = box.querySelector(".avp-cancel");
    const MAX_DIM = 1080, MAX_BYTES = 5 * 1024 * 1024;
    let cropImg = null, cropZoom = 1, cropX = 0, cropY = 0, dragging = false, lx = 0, ly = 0;

    const setPhoto = (src, msg) => {
      valEl.value = src || "";
      prev.innerHTML = src ? `<img src="${esc(src)}" alt="Foto" style="width:100%;height:100%;object-fit:cover">` : `<span class="xs muted">1:1</span>`;
      rmBtn.style.display = src ? "" : "none";
      if (msg) infoEl.textContent = msg;
    };
    const exportCanvas = (img, sx, sy, sSize, outDim) => {
      const dim = Math.min(MAX_DIM, Math.max(200, Math.round(outDim)));
      const c = document.createElement("canvas"); c.width = dim; c.height = dim;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, dim, dim);
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, dim, dim);
      let q = 0.9, dataUrl = c.toDataURL("image/jpeg", q);
      while (dataUrl.length * 0.75 > MAX_BYTES && q > 0.35){ q -= 0.1; dataUrl = c.toDataURL("image/jpeg", q); }
      return dataUrl;
    };
    const drawCrop = () => {
      if (!cropImg) return;
      const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
      ctx.clearRect(0, 0, W, H);
      const baseScale = Math.max(W / cropImg.width, H / cropImg.height);
      const sc = baseScale * cropZoom;
      const dw = cropImg.width * sc, dh = cropImg.height * sc;
      const maxOx = Math.max(0, (dw - W) / 2), maxOy = Math.max(0, (dh - H) / 2);
      cropX = Math.max(-maxOx, Math.min(maxOx, cropX));
      cropY = Math.max(-maxOy, Math.min(maxOy, cropY));
      ctx.drawImage(cropImg, (W - dw) / 2 + cropX, (H - dh) / 2 + cropY, dw, dh);
    };
    cv.addEventListener("mousedown", e => { dragging = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener("mousemove", e => { if (!dragging) return; cropX += e.clientX - lx; cropY += e.clientY - ly; lx = e.clientX; ly = e.clientY; drawCrop(); });
    window.addEventListener("mouseup", () => { dragging = false; });
    zoomIn.addEventListener("input", () => { cropZoom = parseFloat(zoomIn.value)||1; drawCrop(); });
    cancelBtn.addEventListener("click", () => { cropWrap.style.display = "none"; cropImg = null; });
    applyBtn.addEventListener("click", () => {
      if (!cropImg) return;
      const W = cv.width, H = cv.height;
      const baseScale = Math.max(W / cropImg.width, H / cropImg.height);
      const sc = baseScale * cropZoom;
      const dw = cropImg.width * sc, dh = cropImg.height * sc;
      const imgLeft = (W - dw) / 2 + cropX, imgTop = (H - dh) / 2 + cropY;
      const sx = Math.max(0, -imgLeft / sc), sy = Math.max(0, -imgTop / sc), sSize = Math.min(cropImg.width - sx, cropImg.height - sy, W / sc);
      const dataUrl = exportCanvas(cropImg, sx, sy, sSize, Math.min(MAX_DIM, sSize));
      setPhoto(dataUrl, "Foto recortada (1:1, máx. 1080×1080px).");
      urlIn.value = "";
      cropWrap.style.display = "none"; cropImg = null;
      toast("Corte redondo aplicado");
    });
    fileIn.addEventListener("change", () => {
      const f = fileIn.files && fileIn.files[0]; if (!f) return;
      const oversized = f.size > MAX_BYTES;
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const needsCrop = img.width > MAX_DIM || img.height > MAX_DIM || img.width !== img.height;
          if (needsCrop){
            cropImg = img; cropZoom = 1; cropX = 0; cropY = 0; zoomIn.value = "1";
            cropWrap.style.display = "block";
            drawCrop();
            if (oversized) toast("Imagem maior que 5 MB: será reduzida automaticamente ao aplicar o corte.");
          } else if (oversized){
            const dataUrl = exportCanvas(img, 0, 0, img.width, Math.min(MAX_DIM, img.width));
            setPhoto(dataUrl, "Imagem maior que 5 MB reduzida automaticamente (1:1).");
            urlIn.value = "";
            toast("Imagem reduzida automaticamente para menos de 5 MB");
          } else {
            setPhoto(String(rd.result||""), `Foto carregada (${img.width}×${img.height}px).`);
            urlIn.value = "";
          }
        };
        img.src = String(rd.result||"");
      };
      rd.readAsDataURL(f);
    });
    urlIn.addEventListener("change", () => {
      const u = safeLogoUrl(urlIn.value.trim());
      if (urlIn.value.trim() && !u){ toast("Link de imagem inválido (use https://...)"); return; }
      setPhoto(u, u ? "Foto vinculada via link (exibida em formato redondo 1:1)." : "Foto redonda 1:1 · máx. 1080×1080px · máx. 5 MB.");
    });
    rmBtn.addEventListener("click", () => { urlIn.value = ""; fileIn.value = ""; cropWrap.style.display = "none"; setPhoto("", "Foto removida."); });
  });
}

/* ================= GRÁFICOS ================= */
function svg_chartBars(items, o={}){ // items [{l,v,c}]
  const W = o.w||560, bh = o.bh||26, gap = 10, lw = o.lw||130, H = items.length*(bh+gap);
  const max = o.max || Math.max(1,...items.map(i=>i.v));
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.aria||"Gráfico de barras")}">${items.map((it,i)=>{ const y=i*(bh+gap), w=Math.max(2,(W-lw-70)*it.v/max);
    return `<text x="0" y="${y+bh/2}" dominant-baseline="middle" font-size="12" font-weight="700" fill="var(--ink)">${esc(it.l)}</text><rect x="${lw}" y="${y}" width="${W-lw-70}" height="${bh}" rx="7" fill="var(--surface-2)"/><rect x="${lw}" y="${y}" width="${w}" height="${bh}" rx="7" fill="${it.c||"var(--accent)"}"><animate attributeName="width" from="0" to="${w}" dur=".6s" fill="freeze"/></rect><text x="${W-62}" y="${y+bh/2}" dominant-baseline="middle" font-size="12" font-weight="800" fill="var(--ink)" class="num">${esc(o.fmt?o.fmt(it.v):it.v)}</text>`; }).join("")}</svg>`;
}
function svg_chartCols(items, o={}){ // vertical columns [{l,v,v2}]
  const W = o.w||560, H = o.h||200, pb = 26, pt = 18, n = items.length, bw = Math.min(40,(W-20)/n*.55);
  const max = Math.max(1,...items.map(i=>Math.max(i.v,i.v2||0)));
  const x = i => 10 + (W-20)*(i+.5)/n, y = v => pt + (H-pt-pb)*(1-v/max);
  let g = [0,.5,1].map(k=>`<line x1="0" x2="${W}" y1="${y(max*k)}" y2="${y(max*k)}" stroke="var(--line)" stroke-dasharray="${k?"3 4":""}"/>`).join("");
  items.forEach((it,i)=>{ const h = H-pb-y(it.v);
    g += `<rect x="${x(i)-bw/2}" y="${y(it.v)}" width="${bw}" height="${h}" rx="5" fill="${it.c||"var(--accent)"}" opacity="${it.dim?.45:1}"><animate attributeName="height" from="0" to="${h}" dur=".6s" fill="freeze"/><animate attributeName="y" from="${H-pb}" to="${y(it.v)}" dur=".6s" fill="freeze"/></rect>`;
    if (it.v2!=null) g += `<circle cx="${x(i)}" cy="${y(it.v2)}" r="4" fill="var(--accent-2)"/>`;
    g += `<text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(it.l)}</text>`;
    if (o.labels!==false && it.v) g += `<text x="${x(i)}" y="${y(it.v)-5}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--ink)" class="num">${esc(o.fmt?o.fmt(it.v):it.v)}</text>`; });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.aria||"Gráfico de colunas")}">${g}</svg>`;
}
function svg_chartDonut(segs, o={}){ // [{l,v,c}]
  const R = 52, C = 2*Math.PI*R, tot = sum(segs,s=>s.v)||1; let off = 0;
  const arcs = segs.map(s => { const len = C*s.v/tot; const a = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${s.c}" stroke-width="18" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><animate attributeName="stroke-dasharray" from="0 ${C}" to="${len} ${C-len}" dur=".7s" fill="freeze"/></circle>`; off += len; return a; }).join("");
  return `<div class="row nowrap" style="gap:16px"><svg viewBox="0 0 140 140" width="${o.size||130}" role="img" aria-label="${esc(o.aria||"Gráfico de rosca")}"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--surface-2)" stroke-width="18"/>${arcs}<text x="70" y="66" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)" font-family="Sora">${esc(o.center??tot)}</text><text x="70" y="86" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(o.sub||"")}</text></svg>
  <div class="stack" style="gap:5px">${segs.map(s=>`<div class="row small nowrap"><span class="sem" style="background:${s.c};color:${s.c}"></span><span>${esc(s.l)}</span><b class="num" style="margin-left:auto;padding-left:10px">${esc(o.fmt?o.fmt(s.v):s.v)}</b></div>`).join("")}</div></div>`;
}
function svg_chartRadar(labels, series, o={}){ // series [{vals:[0-max],c,dash,name}]
  const size = o.size||320, c = size/2, R = size/2-56, n = labels.length, max = o.max||5;
  const pt = (i,v) => { const a = Math.PI*2*i/n - Math.PI/2; return [c+Math.cos(a)*R*v/max, c+Math.sin(a)*R*v/max]; };
  let g = "";
  for (let k=1;k<=4;k++) g += `<polygon points="${labels.map((_,i)=>pt(i,max*k/4).join(",")).join(" ")}" fill="none" stroke="var(--line)"/>`;
  labels.forEach((l,i)=>{ const [x,y]=pt(i,max); g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--line)"/>`; const [lx,ly]=pt(i,max*1.24); const an=Math.abs(lx-c)<8?"middle":lx<c?"end":"start"; g += `<text x="${lx}" y="${ly}" text-anchor="${an}" dominant-baseline="middle" font-size="11" font-weight="700" fill="var(--ink)">${esc(l)}</text>`; });
  series.forEach(s => { g += `<polygon points="${s.vals.map((v,i)=>pt(i,v).join(",")).join(" ")}" fill="${s.dash?"none":s.c}" fill-opacity=".15" stroke="${s.c}" stroke-width="2.2" ${s.dash?'stroke-dasharray="5 4"':""} stroke-linejoin="round"/>`; if (!s.dash) s.vals.forEach((v,i)=>{ const [x,y]=pt(i,v); g += `<circle cx="${x}" cy="${y}" r="3.5" fill="${s.c}"/>`; }); });
  const leg = series.length>1 ? `<div class="row small" style="justify-content:center">${series.map(s=>`<span class="row nowrap"><span class="sem" style="background:${s.c};color:${s.c}"></span>${esc(s.name)}</span>`).join("")}</div>` : "";
  return `<svg viewBox="-70 -4 ${size+140} ${size+8}" width="100%" style="max-width:${size+150}px;display:block;margin:auto" role="img" aria-label="${esc(o.aria||"Radar")}">${g}</svg>${leg}`;
}
function svg_chartLine(pts, o={}){ // [{l,v}]
  const W = o.w||560, H = o.h||180, pl = 34, pr = 12, pt = 16, pb = 26;
  const min = o.min ?? Math.min(0,...pts.map(p=>p.v)), max = o.max ?? Math.max(1,...pts.map(p=>p.v));
  const x = i => pts.length===1?(W+pl)/2:pl+i*(W-pl-pr)/(pts.length-1), y = v => pt+(H-pt-pb)*(1-(v-min)/(max-min||1));
  let g = [min,(min+max)/2,max].map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${pl-6}" y="${y(v)}" text-anchor="end" dominant-baseline="middle" font-size="10" fill="var(--muted)">${Math.round(v)}</text>`).join("");
  const P = pts.map((p,i)=>[x(i),y(p.v)]);
  if (P.length>1) g += `<path d="M${P[0][0]},${y(min)} L${P.map(p=>p.join(",")).join(" L")} L${P[P.length-1][0]},${y(min)}Z" fill="${o.c||"var(--accent)"}" opacity=".1"/><polyline points="${P.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${o.c||"var(--accent)"}" stroke-width="2.4" stroke-linejoin="round"/>`;
  pts.forEach((p,i)=>{ g += `<circle cx="${P[i][0]}" cy="${P[i][1]}" r="${i===pts.length-1?5.5:3.5}" fill="${i===pts.length-1?(o.c||"var(--accent)"):"var(--surface)"}" stroke="${o.c||"var(--accent)"}" stroke-width="2"/><text x="${P[i][0]}" y="${H-8}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${esc(p.l)}</text>`; if (o.labels) g += `<text x="${P[i][0]}" y="${P[i][1]-10}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--ink)">${esc(o.fmt?o.fmt(p.v):p.v)}</text>`; });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.aria||"Gráfico de linha")}">${g}</svg>`;
}
function svg_gauge(v, o={}){ // 0-100 semicircle
  const r = 60, C = Math.PI*r, len = C*Math.max(0,Math.min(100,v))/100, col = o.c || (v<40?"var(--crit)":v<65?"var(--warn)":v<85?"var(--accent)":"var(--ok)");
  return `<svg viewBox="0 0 150 90" width="${o.w||150}" role="img" aria-label="${esc(o.aria||"Indicador")}"><path d="M15 80 A60 60 0 0 1 135 80" fill="none" stroke="var(--surface-2)" stroke-width="14" stroke-linecap="round"/><path d="M15 80 A60 60 0 0 1 135 80" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${len} ${C}"><animate attributeName="stroke-dasharray" from="0 ${C}" to="${len} ${C}" dur=".8s" fill="freeze"/></path><text x="75" y="72" text-anchor="middle" font-size="24" font-weight="800" fill="var(--ink)" font-family="Sora">${esc(o.label??Math.round(v))}</text><text x="75" y="88" text-anchor="middle" font-size="9.5" fill="var(--muted)">${esc(o.sub||"")}</text></svg>`;
}
var TONE = {g:"accent-2",acc:"accent"};
var kpi = (l, v, sub, icn, tone) => { const t = TONE[tone]||tone; return `<div class="card kpi"><span class="ic" style="${t?`background:var(--${t}-soft);color:var(--${t})`:""}">${ico(icn)}</span><span class="small muted b">${esc(l)}</span><span class="v num">${v}</span>${sub?`<span class="xs muted">${sub}</span>`:""}</div>`; };
const tbl = (head, rows, o={}) => `<div class="tbl-wrap"><table class="tbl"><thead><tr>${head.map(h=>`<th class="${h.startsWith(">")?"r":""}">${esc(h.replace(/^>/,""))}</th>`).join("")}</tr></thead><tbody>${rows.join("") || `<tr><td colspan="${head.length}" class="muted small" style="text-align:center;padding:22px">${o.empty||"Nenhum registro."}</td></tr>`}</tbody></table></div>`;
var head = (eb, t, p, actions="") => `<div class="page-head"><div><div class="eyebrow">${eb}</div><h1>${t}</h1>${p?`<p>${p}</p>`:""}</div><div class="row">${actions}</div></div>`;
var tabsBar = (cur, list, act) => `<div class="tabs" role="tablist">${list.map(([k,l])=>`<button role="tab" class="${cur===k?"on":""}" data-act="${act}" data-v="${k}">${l}</button>`).join("")}</div>`;

/* ================= INDICADORES DERIVADOS ================= */
const contratoVigente = c => c.status==="Assinado" && dias(c.fim) >= 0;
function mrr(lista){ return sum((lista||S.contratos).filter(c=>c.tipo==="Recorrente"&&contratoVigente(c)), c=>c.mensal); }
function pipeline(){ const ab = S.oportunidades.filter(o=>!["Ganho","Perdido"].includes(o.etapa)); return {total:sum(ab,o=>o.valor), pond:sum(ab,o=>o.valor*o.prob/100), n:ab.length}; }
function conversao(){ const g = S.oportunidades.filter(o=>o.etapa==="Ganho").length, p = S.oportunidades.filter(o=>o.etapa==="Perdido").length; return g+p ? g/(g+p)*100 : 0; }
function custoHorasCliente(cid){ const pjs = S.projetos.filter(p=>p.cliente===cid).map(p=>p.id); return sum(S.horas.filter(h=>pjs.includes(h.projeto)), h=>h.horas)*130; }
function receitaCliente(cid){ return sum(S.contratos.filter(c=>c.cliente===cid&&c.status!=="Rascunho"), c=>sum(c.parcelas.filter(p=>p.status==="Pago"),p=>p.valor)); }
function engajCiclo(cy){ let esp = 0, rec = 0; cy.participantes.forEach(pid => { const a = cy.av[pid]; esp += 2; rec += (a.gestor?1:0)+(a.auto?1:0); }); return {esp, rec, pct: esp?rec/esp*100:0}; }
function idsPessoa(cy, pid){
  const a = cy.av[pid]; if (!a || !a.gestor) return null;
  const wG = cy.pesos.gestor/100, wA = cy.pesos.auto/100;
  const por = {}; let difs = [];
  SINAPSE.forEach(d => { const g = a.gestor[d.id], au = a.auto ? a.auto[d.id] : null; por[d.id] = au!=null ? g*wG + au*wA : g; if (au!=null) difs.push(Math.abs(au-g)); });
  const ids = avg(Object.values(por)); const icp = difs.length ? 100*(1-avg(difs)/4) : null;
  const final = a.calib ? a.calib.nota : ids;
  return {por, ids, final, icp, calib:a.calib, classe:classeIDS(final)};
}
function saudeCliente(c){
  let s = 60; const cts = S.contratos.filter(x=>x.cliente===c.id);
  if (cts.some(contratoVigente)) s += 15; else if (c.status==="Ativo") s -= 20;
  const atras = sum(cts, x=>x.parcelas.filter(p=>p.status==="Atrasado").length); s -= atras*12;
  const tAtr = sum(S.projetos.filter(p=>p.cliente===c.id), p=>p.tarefas.filter(t=>t.status!=="Concluída"&&dias(t.venc)<0).length); s -= tAtr*6;
  if (c.nps!=null) s += (c.nps-7)*5;
  const cy = S.ciclos.find(x=>x.cliente===c.id); if (cy) s += (engajCiclo(cy).pct-70)/3;
  if (cts.some(x=>contratoVigente(x)&&dias(x.fim)<=30)) s -= 8;
  s = Math.max(0,Math.min(100,Math.round(s)));
  return {s, cor: s>=70?"var(--ok)":s>=50?"var(--warn)":"var(--crit)", txt: s>=70?"Saudável":s>=50?"Atenção":"Risco"};
}
let _alCache = null, _alTs = 0, _alKey = "";
function clearAlertasCache(){ _alCache = null; _alTs = 0; }
function alertas(){
  const cidAtivo = fcAtivo();
  const key = (cidAtivo||"") + "|" + (S.updatedAt||0);
  const now = Date.now();
  if (_alCache && _alKey === key && now - _alTs < 400) return _alCache;
  const A = [];
  (S.contratos||[]).forEach(c => { if (c.status!=="Assinado") return; const d = dias(c.fim);
    if (d < 0) A.push({t:"crit",i:"file",cid:c.cliente,m:`Contrato ${c.numero} (${cliNome(c.cliente)}) venceu há ${-d} dias`,r:"contrato-"+c.id});
    else if (d<=90) A.push({t:d<=30?"crit":d<=60?"warn":"acc",i:"file",cid:c.cliente,m:`Contrato ${c.numero} (${cliNome(c.cliente)}) vence em ${d} dias`,r:"contrato-"+c.id,act:"renovar",id:c.id});
    if (c.horasPrev && c.horasUsadas/c.horasPrev>=.8) A.push({t:"warn",i:"clock",cid:c.cliente,m:`${c.numero}: ${pct(c.horasUsadas/c.horasPrev*100)} das horas previstas consumidas`,r:"contrato-"+c.id});
    (c.parcelas||[]).filter(p=>p.status==="Atrasado").forEach(p=>A.push({t:"crit",i:"money",cid:c.cliente,m:`Parcela de ${brl(p.valor)} em atraso — ${cliNome(c.cliente)}`,r:"financeiro"})); });
  (S.ciclos||[]).forEach(cy => { const e = engajCiclo(cy); if (cy.status!=="Encerrado" && e.pct<85) A.push({t:dias(cy.prazo)<=7?"warn":"acc",i:"star",cid:cy.cliente,m:`${cy.nome}: engajamento ${pct(e.pct)} (prazo ${fd(cy.prazo)})`,r:"ciclo-"+cy.id}); });
  (S.projetos||[]).forEach(p => { const at = (p.tarefas||[]).filter(t=>t.status!=="Concluída"&&dias(t.venc)<0).length; if (at) A.push({t:"warn",i:"kanban",cid:p.cliente,m:`${p.nome}: ${at} tarefa(s) atrasada(s)`,r:"projeto-"+p.id}); if (p.fase!=="Encerrado"&&dias(p.prazo)<0) A.push({t:"crit",i:"kanban",cid:p.cliente,m:`${p.nome}: prazo vencido`,r:"projeto-"+p.id}); });
  (S.entregaveis||[]).filter(e=>e.status==="Aguardando aprovação").forEach(e=>A.push({t:"acc",i:"doc",cid:e.cliente,m:`Entregável aguardando aprovação: ${e.nome} (${cliNome(e.cliente)})`,r:"projeto-"+e.projeto}));
  (S.treinamentos||[]).filter(t=>t.obrig&&t.validade&&dias(t.validade)<=45).forEach(t=>A.push({t:"warn",i:"grad",cid:t.cliente,m:`Treinamento obrigatório vence em ${dias(t.validade)} dias: ${t.tema}`,r:"td"}));
  (S.pdis||[]).filter(p=>dias(p.revisao)<0).slice(0,3).forEach(p=>A.push({t:"acc",i:"route",cid:p.cliente,m:`PDI de ${pesNome(p.colab)} com revisão trimestral vencida`,r:"pdi"}));
  const ord = {crit:0,warn:1,acc:2};
  _alCache = A.filter(a => !cidAtivo || !a.cid || a.cid === cidAtivo).sort((a,b)=>ord[a.t]-ord[b.t]);
  _alTs = now; _alKey = key;
  return _alCache;
}

/* ================= NAV + TOPBAR ================= */
const NAV = [
 ["Visão geral",[["painel","Painel","home"],["analytics","Indicadores","chart"]]],
 ["Comercial",[["clientes","Clientes","building"],["crm","CRM e Funil","funnel"],["catalogo","Serviços","box"],["contratos","Contratos","file"],["financeiro","Financeiro","money"]]],
 ["Entrega",[["projetos","Projetos","kanban"],["agenda","Agenda e Horas","cal"]]],
 ["Diagnósticos",[["formularios","Formulários","form"],["diagnosticos","Diagnósticos","pulse"],["nr01","NR-01 e Clima","heart"]]],
 ["Pessoas",[["avaliacoes","Avaliação 180/360","star"],["ninebox","9 Box","grid"],["disc","DISC","disc"],["competencias","Competências e Cargos","target"],["td","T&D e PDI","grad"]]],
 ["Plataforma",[["ia","Copiloto IA","spark"],["portal","Portal do Cliente","portal"],["admin","Admin e LGPD","shield"]]]
];
const MOBILE = ["painel","clientes","crm","avaliacoes"];
function renderNav(r){
  const base = r.split("-")[0];
  const alias = {cliente:"clientes",contrato:"contratos",projeto:"projetos",servico:"catalogo",form:"formularios",aplicar:"formularios",diag:"diagnosticos",ciclo:"avaliacoes",aval:"avaliacoes",mais:"mais"};
  const cur = alias[base] || base;
  if (S.perfil==="RH Cliente"){ $("#nav").innerHTML = `<div class="nav-label">Portal</div><a href="#portal" class="on">${ico("portal")}<span>Portal do Cliente</span></a>`; return; }
  const nAl = alertas().filter(a=>a.t==="crit").length;
  $("#nav").innerHTML = NAV.map(([g,items]) => `<div class="nav-label">${g}</div>` + items.map(([k,l,i]) => `<a href="#${k}" class="${cur===k?"on":""} ${MOBILE.includes(k)?"":"nm"}">${ico(i)}<span>${l}</span>${k==="painel"&&nAl?`<span class="pill p-crit num">${nAl}</span>`:""}</a>`).join("")).join("")
    + `<a href="#mais" class="${cur==="mais"?"on":""}" style="display:none" id="navMais">${ico("more")}<span>Mais</span></a>`;
  if (window.innerWidth<=860) $("#navMais").style.display = "flex";
}
function renderTop(){
  const t = $("#topbar");
  t.innerHTML = `<div class="ctx"><select id="selCliente" aria-label="Filtrar por cliente" ${S.perfil==="RH Cliente"?"":""}><option value="">Todos os clientes</option>${S.clientes.map(c=>`<option value="${c.id}" ${S.clienteSel===c.id?"selected":""}>${esc(c.fantasia)}</option>`).join("")}</select>
   <select id="selPerfil" aria-label="Perfil de acesso">${["Dono","Consultor","Analista","RH Cliente"].map(p=>`<option ${S.perfil===p?"selected":""}>${p}</option>`).join("")}</select>
   ${S.exemplo?'<span class="pill p-warn">Dados de exemplo</span>':""}</div>
   <div class="row"><button class="btn sm" data-act="novo-rapido">${ico("plus")} Novo</button>${S.perfil!=="RH Cliente"?`<a class="btn sm primary" href="#ia">${ico("spark")} Copiloto</a>`:""}</div>`;
}
