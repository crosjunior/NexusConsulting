
/* =====================================================================
   NEXUSCONSULTING — Importação de diagnósticos (Markdown, Word, CSV, JSON)
   ===================================================================== */
const TIPOS_PADRAO = [
  {id:"t_nr01",nome:"NR-01 · Riscos psicossociais",metodologia:"nr01",descricao:"Inventário de fatores de risco psicossociais por grupo de exposição.",escala:{tipo:"escala5"},sistema:true},
  {id:"t_clima",nome:"Clima e eNPS",metodologia:"clima",descricao:"Pulso de clima com favorabilidade, eNPS e temas de comentários.",escala:{tipo:"escala5"},sistema:true},
  {id:"t_180",nome:"Avaliação de Desempenho 180°",metodologia:"180",descricao:"Autoavaliação e avaliação do gestor (ex.: SINAPSE, gestor 70% e auto 30%).",escala:{tipo:"escala",min:1,max:4},sistema:true},
  {id:"t_360",nome:"Avaliação 360°",metodologia:"360",descricao:"Avaliação multifonte: auto, gestor, pares e liderados.",escala:{tipo:"escala5"},sistema:true},
  {id:"t_comp",nome:"Avaliação de Competências",metodologia:"comp",descricao:"Competências por cargo com nível esperado e \"não observado\".",escala:{tipo:"escala5"},sistema:true},
  {id:"t_9box",nome:"9 Box · Potencial",metodologia:"9box",descricao:"Avaliação de potencial em comitê.",escala:{tipo:"escala5"},sistema:true},
  {id:"t_disc",nome:"DISC",metodologia:"disc",descricao:"Escolha forçada (mais/menos) com escores D, I, S e C.",escala:{tipo:"palavras"},sistema:true},
  {id:"t_td",nome:"T&D / PDI",metodologia:"td",descricao:"Levantamento de necessidades com diagnóstico de causa.",escala:{tipo:"escala5"},sistema:true},
  {id:"t_org",nome:"Diagnóstico Organizacional",metodologia:"org",descricao:"Maturidade organizacional por dimensão (Sim/Parcial/Não).",escala:{tipo:"snp"},sistema:true}
];
const tiposDiag = () => { if (!S.tiposDiag || !S.tiposDiag.length) S.tiposDiag = JSON.parse(JSON.stringify(TIPOS_PADRAO)); return S.tiposDiag; };

/* ---------- utilidades de texto ---------- */
const limpa = s => String(s||"").replace(/\*\*|__|`/g,"").replace(/\\\|/g,"|").replace(/\s+/g," ").trim();
const linhaTabela = l => /^\s*\|.*\|\s*$/.test(l);
const sepTabela = l => /^\s*\|?\s*:?-{2,}/.test(l.replace(/\|/g,"").trim()) || /^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/.test(l);
function celulas(l){ const s = l.trim().replace(/^\|/,"").replace(/\|$/,""); const out = []; let cur = "", esc_ = false; for (const ch of s){ if (ch==="\\"){ esc_ = true; cur += ch; continue; } if (ch==="|" && !esc_){ out.push(cur); cur = ""; } else cur += ch; esc_ = false; } out.push(cur); return out.map(limpa); }
const ehNum = v => /^-?\d+([.,]\d+)?$/.test(String(v).trim());
function tipoDe(txt, padrao){
  const s = String(txt||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim();
  if (!s) return padrao;
  if (TIPOS2.some(t=>t[0]===s)) return s;
  if (/likert|1\s*a\s*5|1-5/.test(s)) return "escala5";
  if (/nps|0\s*a\s*10|0-10/.test(s)) return "nps";
  if (/1\s*a\s*10|1-10/.test(s)) return "escala10";
  if (/parcial/.test(s)) return /invert/.test(s) ? "snp_inv" : "snp";
  if (/sim.*nao|sim\/nao/.test(s)) return "simnao";
  if (/escala|nota/.test(s)) return "escala";
  if (/multipl|varias|checkbox/.test(s)) return "multipla";
  if (/unica|opcao|alternativa|radio/.test(s)) return "unica";
  if (/orden|rank/.test(s)) return "ordenacao";
  if (/combin|associ/.test(s)) return "combinar";
  if (/palavra|disc|mais.*menos/.test(s)) return "palavras";
  if (/data/.test(s)) return "data";
  if (/consent|lgpd/.test(s)) return "consent";
  if (/texto|aberta|dissert|coment/.test(s)) return "texto";
  return padrao;
}
const simNao = (v, d) => { const s = String(v??"").toLowerCase().trim(); if (!s) return d; return /^(s|sim|x|true|1|yes|y)$/.test(s); };

/* ---------- Word (.docx) → Markdown via mammoth ---------- */
function htmlParaMd(html){
  const doc = new DOMParser().parseFromString(html, "text/html"), L = [];
  const txt = el => limpa(el.textContent);
  const walk = node => {
    for (const el of node.children){
      const tg = el.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tg)) L.push("#".repeat(Math.min(+tg[1],4))+" "+txt(el), "");
      else if (tg==="table"){ const rows = [...el.querySelectorAll("tr")]; rows.forEach((tr,i)=>{ L.push("| "+[...tr.children].map(c=>txt(c).replace(/\|/g,"\\|")).join(" | ")+" |"); if (i===0) L.push("|"+[...tr.children].map(()=>"---").join("|")+"|"); }); L.push(""); }
      else if (tg==="ol"){ [...el.children].forEach((li,i)=>L.push(`${i+1}. ${txt(li)}`)); L.push(""); }
      else if (tg==="ul"){ [...el.children].forEach(li=>L.push(`- ${txt(li)}`)); L.push(""); }
      else if (tg==="p"){ const t = txt(el); if (t) L.push(t, ""); }
      else walk(el);
    }
  };
  walk(doc.body); return L.join("\n");
}

/* ---------- Markdown → modelo ---------- */
function parseMarkdown(md){
  const R = {titulo:"", diretivas:{}, escala:null, dimensoes:[], forms:[], meta:{}, avisos:[]};
  md = md.replace(/<!--[\s\S]*?-->/g, "");
  const L = md.split(/\r?\n/);
  const blocos = []; let b = {h2:"", desc:[], subs:[], raw:[]}, sub = null;
  const novoSub = h => { sub = {h3:h, desc:[], tabelas:[], listas:[], raw:[]}; b.subs.push(sub); };
  let i = 0;
  while (i < L.length){
    const l = L[i];
    const m = l.match(/^(#{1,4})\s+(.*)$/);
    if (m){
      const n = m[1].length, t = limpa(m[2]);
      if (n===1){ if (!R.titulo) R.titulo = t; else { blocos.push(b); b = {h2:t, desc:[], subs:[], raw:[]}; sub = null; } }
      else if (n===2){ blocos.push(b); b = {h2:t, desc:[], subs:[], raw:[]}; sub = null; }
      else novoSub(t);
      i++; continue;
    }
    (sub||b).raw.push(l);
    const d = l.match(/^\s*>\s*([\wÀ-ú ]+?)\s*:\s*(.+)$/);
    if (d && !b.h2){ R.diretivas[d[1].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim()] = d[2].trim(); i++; continue; }
    if (linhaTabela(l)){
      const rows = [], ini = i;
      while (i < L.length && linhaTabela(L[i])){ if (!sepTabela(L[i])) rows.push(celulas(L[i])); if (i>ini) (sub||b).raw.push(L[i]); i++; }
      const alvo = sub || b; (alvo.tabelas = alvo.tabelas || []).push(rows); continue;
    }
    const li = l.match(/^\s*(\d+[.)]|[-*•])\s+(.*)$/);
    if (li && limpa(li[2]) && !/^_+$/.test(limpa(li[2]))){ const alvo = sub || b; (alvo.listas = alvo.listas || []).push(limpa(li[2])); i++; continue; }
    const t = limpa(l);
    if (t && !/^_{3,}$/.test(t)) (sub ? sub.desc : b.desc).push(t);
    i++;
  }
  blocos.push(b);
  const todasTabelas = blocos.flatMap(x => (x.tabelas||[]).concat(x.subs.flatMap(s=>s.tabelas||[])));
  /* escala */
  for (const t of todasTabelas){ const h = (t[0]||[]).map(x=>x.toLowerCase());
    if (/^(nota|valor|pontua|pontos|n[ií]vel|escala)/.test(h[0]||"") && t.length>2 && t.slice(1).every(r=>ehNum(r[0]))){
      const vals = t.slice(1).map(r=>+String(r[0]).replace(",","."));
      R.escala = {min:Math.min(...vals), max:Math.max(...vals), ancoras:t.slice(1).sort((a,b)=>+a[0]-+b[0]).map(r=>r.slice(1).join(" — ").trim())}; break; } }
  if (!R.escala && R.diretivas.escala){ const m = R.diretivas.escala.match(/(\d+)\s*[-a]\s*(\d+)/); if (m) R.escala = {min:+m[1], max:+m[2], ancoras:(R.diretivas.rotulos||"").split("|").map(x=>x.trim()).filter(Boolean)}; }
  /* dimensões */
  for (const t of todasTabelas){ const h = (t[0]||[]).map(x=>x.toLowerCase());
    const iD = h.findIndex(x=>/^dimens/.test(x)), iDesc = h.findIndex(x=>/descri/.test(x));
    if (iD>=0 && iDesc>=0 && !h.some(x=>/auto|gestor|ids/.test(x))){ const iL = h.findIndex(x=>/letra|sigla/.test(x)); R.dimensoes = t.slice(1).map(r=>({sigla:iL>=0?r[iL]:"", nome:r[iD], desc:r[iDesc]})); break; } }
  /* formulários */
  const ehTabQ = t => { const h = (t[0]||[]).map(x=>x.toLowerCase()); return t.length>1 && /comportamento|afirma|pergunta|item|quest|indicador|crit[eé]rio|enunciado|descritor/.test(h[0]||""); };
  const ehAberta = s => /pergunt|abert|complement|coment|dissert|qualitativ/i.test(s.h3);
  const tipoPadrao = R.escala ? "escala" : "escala5";
  const qDeTabela = t => { const h = t[0].map(x=>x.toLowerCase()); const iT = h.findIndex(x=>/^tipo/.test(x)), iO = h.findIndex(x=>/op[cç]/.test(x)), iOb = h.findIndex(x=>/obrig/.test(x)), iNA = h.findIndex(x=>/^n\/?a|n[aã]o se aplica|n[aã]o observ/.test(x)), iRev = h.findIndex(x=>/revers|invert/.test(x));
    return t.slice(1).filter(r=>limpa(r[0])).map(r=>{ const tp = tipoDe(iT>=0?r[iT]:"", tipoPadrao); return {t:limpa(r[0]), tipo:tp, opcoes:iO>=0&&r[iO]?r[iO].split(/[;|]/).map(x=>x.trim()).filter(Boolean):null, obrig:simNao(iOb>=0?r[iOb]:"", true), na:simNao(iNA>=0?r[iNA]:"", null), rev:simNao(iRev>=0?r[iRev]:"", false)}; }); };
  const secaoDe = s => { const partes = s.h3.split("|").map(x=>x.trim()); const nome = partes.length>1 ? partes.slice(1).join(" | ") : s.h3;
    const perguntas = (s.tabelas||[]).filter(ehTabQ).flatMap(qDeTabela).concat(ehAberta(s) || !(s.tabelas||[]).some(ehTabQ) ? (s.listas||[]).map(t=>({t, tipo:"texto", obrig:false})) : []);
    return {nome:s.h3, dimensao:ehAberta(s)?"Perguntas abertas":nome, sigla:partes.length>1?partes[0]:"", descricao:s.desc.join(" "), perguntas}; };
  for (const bl of blocos){
    const secoes = bl.subs.map(secaoDe).filter(s=>s.perguntas.length);
    if (!secoes.length && ((bl.tabelas||[]).some(ehTabQ) || ((bl.listas||[]).length && /pergunt|quest/i.test(bl.h2)))) secoes.push({nome:bl.h2||R.titulo||"Seção 1", dimensao:bl.h2||"Geral", descricao:bl.desc.join(" "), perguntas:(bl.tabelas||[]).filter(ehTabQ).flatMap(qDeTabela).concat((bl.listas||[]).map(t=>({t,tipo:"texto",obrig:false})))});
    if (secoes.length){ const h = bl.h2.replace(/^\d+[.)]?\s*/,""); const nome = (h.includes("|") ? h.split("|").pop() : h.replace(/^formul[aá]rio( de avalia[cç][aã]o)?\s*/i,"")).trim() || R.titulo || "Formulário";
      R.forms.push({nome, h2:bl.h2, descricao:bl.desc.join(" "), secoes, perspectiva:/gestor/i.test(bl.desc.join(" ")) && /profissional|auto|colaborador/i.test(bl.desc.join(" ")), sel:true}); }
    else if (bl.h2){ const k = /apura|resultado|c[aá]lculo|classifica/i.test(bl.h2) ? "apuracao" : /metodolog|escala|dimens|instru/i.test(bl.h2) ? "metodologia" : "outros"; R.meta[k] = ((R.meta[k]||"") + "\n## " + bl.h2 + "\n" + bl.raw.concat(bl.subs.flatMap(s=>["### "+s.h3, ...s.raw])).join("\n")).trim(); }
  }
  /* seções sem forma de formulário (modelo simples: ## Seção + tabela) */
  if (!R.forms.length) R.avisos.push("Nenhuma tabela de perguntas encontrada. Use o modelo: seções com '###' e tabela 'Pergunta | Tipo'.");
  /* quando há vários formulários, sinaliza os títulos */
  const ign = blocos.reduce((n,bl)=>n+bl.subs.filter(s=>!(s.tabelas||[]).some(ehTabQ) && !(s.listas||[]).length && /form/i.test(bl.h2)).length,0);
  if (ign) R.avisos.push(`${ign} subtítulo(s) sem perguntas foram ignorados.`);
  if (R.dimensoes.length) R.forms.forEach(f=>f.secoes.forEach(s=>{ const d = R.dimensoes.find(x=>limpa(x.nome).toLowerCase()===limpa(s.dimensao).toLowerCase()); if (d && !s.descricao) s.descricao = d.desc; }));
  return R;
}

/* ---------- CSV → modelo ---------- */
function parseCSV(txt){
  const sep = (txt.split("\n")[0].match(/;/g)||[]).length >= (txt.split("\n")[0].match(/,/g)||[]).length ? ";" : txt.includes("\t") ? "\t" : ",";
  const rows = []; let row = [], cur = "", q = false;
  for (let i=0;i<txt.length;i++){ const c = txt[i];
    if (q){ if (c==='"' && txt[i+1]==='"'){ cur += '"'; i++; } else if (c==='"') q = false; else cur += c; }
    else if (c==='"') q = true; else if (c===sep){ row.push(cur); cur = ""; } else if (c==="\n"){ row.push(cur); rows.push(row); row = []; cur = ""; } else if (c!=="\r") cur += c; }
  if (cur || row.length){ row.push(cur); rows.push(row); }
  const h = (rows.shift()||[]).map(x=>x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim());
  const col = (...ks) => h.findIndex(x=>ks.some(k=>x.startsWith(k)));
  const c = {form:col("formulario"), sec:col("secao","dimensao"), dim:col("dimensao"), dsc:col("descricao"), q:col("pergunta","enunciado","item","comportamento"), tipo:col("tipo"), op:col("opcoes","opcao"), ob:col("obrigatoria"), na:col("na","n/a","nao observado"), rev:col("reverso","invertido"), min:col("escala_min","min"), max:col("escala_max","max"), rot:col("rotulos","ancoras")};
  const R = {titulo:"", diretivas:{}, escala:null, dimensoes:[], forms:[], meta:{}, avisos:[]};
  if (c.q<0){ R.avisos.push("Coluna 'pergunta' não encontrada no CSV."); return R; }
  const forms = {};
  rows.filter(r=>r.some(x=>x.trim())).forEach(r => {
    const fn = c.form>=0 && r[c.form] ? r[c.form].trim() : "Formulário"; const sn = (c.sec>=0 && r[c.sec] ? r[c.sec] : "Seção 1").trim();
    const F = forms[fn] = forms[fn] || {nome:fn, descricao:"", secoes:[], sel:true};
    let s = F.secoes.find(x=>x.nome===sn); if (!s){ s = {nome:sn, dimensao:(c.dim>=0&&r[c.dim]?r[c.dim]:sn).trim(), descricao:c.dsc>=0?(r[c.dsc]||"").trim():"", perguntas:[]}; F.secoes.push(s); }
    if (c.min>=0 && r[c.min] && c.max>=0 && r[c.max] && !R.escala) R.escala = {min:+r[c.min], max:+r[c.max], ancoras:c.rot>=0&&r[c.rot]?r[c.rot].split("|").map(x=>x.trim()):[]};
    const tp = tipoDe(c.tipo>=0?r[c.tipo]:"", R.escala?"escala":"escala5");
    if (limpa(r[c.q])) s.perguntas.push({t:limpa(r[c.q]), tipo:tp, opcoes:c.op>=0&&r[c.op]?r[c.op].split("|").map(x=>x.trim()).filter(Boolean):null, obrig:simNao(c.ob>=0?r[c.ob]:"", tp!=="texto"), na:simNao(c.na>=0?r[c.na]:"", null), rev:simNao(c.rev>=0?r[c.rev]:"", false)});
  });
  R.forms = Object.values(forms);
  return R;
}

/* ---------- JSON → modelo ---------- */
function parseJSON(txt){
  const j = JSON.parse(txt), R = {titulo:j.titulo||j.nome||"", diretivas:{tipo:j.tipo||""}, escala:null, dimensoes:j.dimensoes||[], forms:[], meta:j.metadados||{}, avisos:[]};
  if (j.escala) R.escala = {min:+j.escala.min||1, max:+j.escala.max||5, ancoras:j.escala.ancoras||j.escala.rotulos||[]};
  const mapQ = q => ({t:limpa(q.enunciado||q.texto||q.t||q.pergunta), tipo:tipoDe(q.tipo, R.escala?"escala":"escala5"), opcoes:q.opcoes||null, obrig:q.obrigatoria!==false, na:q.na??q.permite_na??null, rev:!!(q.reverso||q.item_reverso)});
  const mapS = s => ({nome:s.nome||"Seção", dimensao:s.dimensao||s.nome, descricao:s.descricao||"", perguntas:(s.perguntas||[]).map(mapQ).filter(q=>q.t)});
  const fs = j.formularios || [{nome:j.nome||j.titulo||"Formulário", descricao:j.descricao||"", secoes:j.secoes||[]}];
  R.forms = fs.map(f=>({nome:f.nome||"Formulário", descricao:f.descricao||"", secoes:(f.secoes||[]).map(mapS).filter(s=>s.perguntas.length), sel:true, perspectiva:!!f.perspectiva}));
  return R;
}

/* ---------- modelos (templates) ---------- */
const MODELO_MD = `# Nome do diagnóstico
> tipo: Avaliação de Competências
> tempo: 15 min
> anonimo: não
<!-- As linhas "> chave: valor" acima são opcionais. Tipos aceitos: os cadastrados no NexusConsulting (ex.: Avaliação de Desempenho 180°, Clima e eNPS, NR-01) ou um nome novo. -->

## 1. Metodologia
<!-- Opcional. Tabelas de dimensões e de escala são lidas automaticamente. -->

### Dimensões

| Letra | Dimensão | Descrição |
|---|---|---|
| C | Comunicação | Clareza, escuta e adequação ao público. |
| R | Resultados | Foco em metas, prioridades e entregas. |

### Escala de notas
<!-- A 1ª coluna deve ser numérica. Cada linha vira um ponto da escala, com sua âncora. -->

| Nota | Âncora comportamental |
|---|---|
| 1 | Abaixo das expectativas |
| 2 | Em desenvolvimento |
| 3 | Atende as expectativas |
| 4 | Supera as expectativas |

## 2. Formulário de avaliação | Colaboradores
<!-- Cada bloco "##" que contém tabelas de perguntas vira um instrumento. Pode haver vários (ex.: Colaboradores e Lideranças). -->
O mesmo conjunto de afirmações deverá ser respondido pelo profissional e pelo gestor direto.

### C | Comunicação
<!-- Cada "###" vira uma seção. O texto após "|" é a dimensão. -->
Clareza, escuta e adequação ao público.

| Comportamento observável | Tipo | Opções | Obrigatória | N/A |
|---|---|---|---|---|
| Comunica-se de maneira clara e objetiva. | | | sim | sim |
| Escuta antes de responder. | | | sim | sim |
<!-- Colunas Tipo, Opções, Obrigatória e N/A são opcionais. Sem "Tipo", a pergunta usa a escala acima. -->

### R | Resultados

| Comportamento observável | Nota |
|---|---|
| Cumpre prazos e compromissos. | |
| Alcança os resultados acordados. | |

### Perguntas complementares
<!-- Listas numeradas viram perguntas abertas (texto, opcionais). -->
1. Quais foram suas principais contribuições no período?
2. Que suporte precisa da empresa e da liderança?

### Perfil do respondente

| Pergunta | Tipo | Opções |
|---|---|---|
| Qual é a sua área? | Única | Operação; Administrativo; Comercial |
| De 0 a 10, quanto recomendaria a empresa? | NPS | |

## Apuração dos resultados
<!-- Blocos sem perguntas (apuração, classificação, regras) são guardados como metadados do instrumento. -->
Média por dimensão; gestor 70% e autoavaliação 30%.
`;
const MODELO_CSV = `formulario;secao;dimensao;descricao_secao;pergunta;tipo;opcoes;obrigatoria;na;reverso;escala_min;escala_max;rotulos
Colaboradores;C | Comunicação;Comunicação;Clareza e escuta;Comunica-se de maneira clara e objetiva.;escala;;sim;sim;não;1;4;Abaixo das expectativas|Em desenvolvimento|Atende|Supera
Colaboradores;C | Comunicação;Comunicação;Clareza e escuta;Escuta antes de responder.;escala;;sim;sim;não;;;
Colaboradores;R | Resultados;Resultados;Metas e entregas;Cumpre prazos e compromissos.;escala;;sim;sim;não;;;
Colaboradores;Perfil;Perfil;;Qual é a sua área?;unica;Operação|Administrativo|Comercial;sim;não;não;;;
Colaboradores;Perguntas complementares;Perguntas abertas;;Quais foram suas principais contribuições?;texto;;não;não;não;;;
`;
const MODELO_JSON = JSON.stringify({titulo:"Nome do diagnóstico", tipo:"Avaliação de Competências", escala:{min:1, max:4, ancoras:["Abaixo das expectativas","Em desenvolvimento","Atende as expectativas","Supera as expectativas"]},
  formularios:[{nome:"Colaboradores", descricao:"Respondido pelo profissional e pelo gestor direto.", perspectiva:true, secoes:[
    {nome:"C | Comunicação", dimensao:"Comunicação", descricao:"Clareza e escuta.", perguntas:[{enunciado:"Comunica-se de maneira clara e objetiva.", tipo:"escala", na:true},{enunciado:"Escuta antes de responder.", tipo:"escala", na:true}]},
    {nome:"Perguntas complementares", dimensao:"Perguntas abertas", perguntas:[{enunciado:"Quais foram suas principais contribuições?", tipo:"texto", obrigatoria:false}]}]}]}, null, 2);
const GUIA_IMPORT = [
  ["Arquivos aceitos","Markdown (.md/.txt), Word (.docx), CSV (; ou ,) e JSON. Você também pode colar o texto."],
  ["Instrumentos","Cada bloco ## que contém tabelas de perguntas vira um instrumento (ex.: Colaboradores e Lideranças)."],
  ["Seções","Cada ### vira uma seção. Em \"S | Senso de responsabilidade\", o texto após a barra é a dimensão."],
  ["Perguntas","Linhas de tabelas cuja 1ª coluna é Comportamento, Pergunta, Afirmação ou Item. Colunas opcionais: Tipo, Opções, Obrigatória, N/A e Reverso."],
  ["Escala","Uma tabela \"Nota | Âncora\" define a escala (ex.: 1 a 4) e os rótulos de cada ponto. Sem ela, vale o padrão do tipo de diagnóstico."],
  ["Perguntas abertas","Listas numeradas em seções como \"Perguntas complementares\" viram perguntas de texto opcionais."],
  ["Metadados","Blocos sem perguntas (metodologia, apuração, classificação) são guardados no instrumento para os relatórios."]
];

/* ---------- estado do assistente ---------- */
let IMP = {passo:1, arquivo:"", formato:"", texto:"", modelo:null, tipo:"", novoNome:"", novoDesc:"", na:true, perspectiva:true, anonimo:false, criados:[], erro:"", busy:false};
const impReset = () => { IMP = {passo:1, arquivo:"", formato:"", texto:"", modelo:null, tipo:"", novoNome:"", novoDesc:"", na:true, perspectiva:true, anonimo:false, criados:[], erro:"", busy:false}; };
const tipoSel = () => IMP.tipo==="novo" ? {id:"novo", nome:IMP.novoNome||"Novo tipo", metodologia:"personalizado", escala:null} : tiposDiag().find(t=>t.id===IMP.tipo);
function impAnalisar(){
  IMP.erro = "";
  try {
    const f = IMP.formato;
    IMP.modelo = f==="csv" ? parseCSV(IMP.texto) : f==="json" ? parseJSON(IMP.texto) : parseMarkdown(IMP.texto);
    if (!IMP.modelo.forms.length) IMP.erro = "Não encontramos perguntas no arquivo. Confira o modelo de importação.";
    const dt = (IMP.modelo.diretivas||{}).tipo; if (dt && !IMP.tipo){ const t = tiposDiag().find(x=>x.nome.toLowerCase()===dt.toLowerCase()); if (t) IMP.tipo = t.id; }
    if ((IMP.modelo.diretivas||{}).anonimo) IMP.anonimo = simNao(IMP.modelo.diretivas.anonimo, false);
  } catch(e){ IMP.erro = "Não foi possível ler o arquivo: "+(e.message||e); IMP.modelo = null; }
}
function escalaFinal(){
  const m = IMP.modelo, t = tipoSel() || {};
  if (m.escala) return {tipo:"escala", min:m.escala.min, max:m.escala.max, ancoras:m.escala.ancoras||[]};
  const e = t.escala || {tipo:"escala5"};
  return e.tipo==="escala" ? {tipo:"escala", min:e.min||1, max:e.max||5, ancoras:[]} : {tipo:e.tipo||"escala5"};
}
function montarInstrumento(form){
  const t = tipoSel(), esc_ = escalaFinal(), m = IMP.modelo;
  const pergunta = q => { const tipo = q.tipo==="escala" && esc_.tipo!=="escala" ? esc_.tipo : q.tipo;
    const o = {id:uid("q"), t:q.t, tipo, obrig:q.obrig!==false && tipo!=="texto" ? true : !!q.obrig};
    if (tipo==="escala"){ o.min = esc_.min; o.max = esc_.max; if ((esc_.ancoras||[]).length){ o.ancoras = esc_.ancoras.slice(); o.rotMin = esc_.ancoras[0].split(":")[0].split(" — ")[0]; o.rotMax = esc_.ancoras[esc_.ancoras.length-1].split(":")[0].split(" — ")[0]; } }
    if (q.opcoes) o.opcoes = q.opcoes; if (COM_OPCOES.includes(tipo) && !o.opcoes) o.opcoes = ["Opção 1","Opção 2"];
    if (pontua(o)) o.na = q.na==null ? IMP.na : !!q.na; if (q.rev) o.rev = true; return o; };
  const secoes = form.secoes.map(s=>({id:uid("sec"), nome:s.nome, dim:s.dimensao, descricao:s.descricao, peso:1, perguntas:s.perguntas.map(pergunta)}));
  if (IMP.perspectiva && (form.perspectiva || ["180","360"].includes(t.metodologia))){
    secoes.unshift({id:uid("sec"), nome:"Identificação", dim:"Perspectiva", peso:0, perguntas:[{id:uid("q"), t:"Quem está respondendo esta avaliação?", tipo:"unica", obrig:true, opcoes:t.metodologia==="360"?["Autoavaliação","Gestor direto","Par","Liderado"]:["Autoavaliação","Gestor direto"]}]});
  }
  const titulo = m.titulo || IMP.arquivo.replace(/\.[^.]+$/,"") || (t.id==="novo" ? IMP.novoNome : t.nome) || "Diagnóstico importado";
  const nome = form.nomeFinal || (m.forms.length>1 ? `${titulo} — ${form.nome}` : titulo);
  return prepInst({id:uid("f_"), nome, tipo:t.nome, tipoId:t.id, metodologia:t.metodologia, versao:1, status:"Rascunho", tempo:(m.diretivas||{}).tempo||"15 min", anon:IMP.anonimo,
    descricao:form.descricao||"", meta:{dimensoes:m.dimensoes, escala:esc_, ...m.meta, origem:IMP.arquivo||"texto colado"}, secoes, regras:[], testes:[], versoes:[], importado:{arquivo:IMP.arquivo, formato:IMP.formato, data:iso(HOJE)}});
}
function payloadDe(f){
  const t = tipoSel();
  return {nome:f.nome, metodologia:t.metodologia, tipo_nome:t.nome, ...(t.id==="novo" ? {novo_tipo:{nome:IMP.novoNome, descricao:IMP.novoDesc}} : t.db ? {tipo_id:t.id} : {novo_tipo:{nome:t.nome, descricao:t.descricao}}),
    anonimo:!!f.anon, tempo:f.tempo, descricao:f.descricao, arquivo:IMP.arquivo||"texto colado", formato:IMP.formato, escala:f.meta.escala, avisos:IMP.modelo.avisos, metadados:f.meta,
    secoes:f.secoes.map(s=>({nome:s.nome, dimensao:s.dim, descricao:s.descricao, peso:s.peso, perguntas:s.perguntas.map(q=>({enunciado:q.t, tipo:q.tipo, opcoes:q.tipo==="escala"?(q.ancoras||[]):(q.opcoes||[]), escala_min:q.min??null, escala_max:q.max??null, rotulo_min:q.rotMin||null, rotulo_max:q.rotMax||null, obrigatoria:!!q.obrig, permite_na:!!q.na, item_reverso:!!q.rev}))}))};
}
async function impConfirmar(){
  const forms = IMP.modelo.forms.filter(f=>f.sel);
  if (!forms.length){ toast("Selecione ao menos um formulário"); return; }
  if (IMP.tipo==="novo" && !IMP.novoNome.trim()){ toast("Dê um nome ao novo tipo de diagnóstico"); return; }
  if (!can("editar")){ toast("Seu perfil não pode criar diagnósticos"); return; }
  IMP.busy = true; render(true);
  IMP.criados = [];
  if (IMP.tipo==="novo"){ const nt = {id:uid("lt_"), nome:IMP.novoNome.trim(), metodologia:"personalizado", descricao:IMP.novoDesc, escala:escalaFinal(), sistema:false}; tiposDiag().push(nt); }
  for (const form of forms){
    const f = montarInstrumento(form); S.formularios.push(f);
    const reg = {id:uid("imp"), fid:f.id, nome:f.nome, arquivo:IMP.arquivo||"texto colado", formato:IMP.formato, tipo:tipoSel().nome, secoes:f.secoes.length, perguntas:qsDe(f).length, data:new Date().toISOString(), db:false};
    if (SB.ok){ try { const r = await sbImportar(payloadDe(f)); f.dbId = r.instrument_id; reg.db = true; reg.dbId = r.instrument_id; } catch(e){ f.dbPend = true; f.dbPayload = payloadDe(f); reg.erro = e.message||String(e); } }
    else { f.dbPend = true; f.dbPayload = payloadDe(f); }
    (S.importacoes = S.importacoes||[]).unshift(reg); IMP.criados.push(reg);
    logX("Importou diagnóstico","Instrumento",`${f.nome} · ${reg.secoes} seções · ${reg.perguntas} perguntas`,"",reg.db?"gravado no Supabase":"pendente de gravação na base");
  }
  if (SB.ok) await sbLoadTipos();
  if (IMP.tipo==="novo" && SB.ok){ const t = tiposDiag().find(x=>x.nome===IMP.novoNome.trim()&&x.db); if (t) IMP.tipo = t.id; }
  IMP.busy = false; IMP.passo = 4; save(); render(true);
}

/* ---------- tela ---------- */
function vImportar(){
  const passos = ["Arquivo","Tipo de diagnóstico","Revisão","Concluído"];
  const barra = `<div class="row" style="gap:8px;margin-bottom:20px;flex-wrap:wrap">${passos.map((p,i)=>`<div class="row nowrap" style="gap:8px"><span class="grid h-8 w-8 place-items-center rounded-full text-sm font-semibold" style="background:${IMP.passo>i+1?"var(--ok)":IMP.passo===i+1?"#465fff":"var(--surface-2)"};color:${IMP.passo>=i+1?"#fff":"var(--muted)"}">${IMP.passo>i+1?"✓":i+1}</span><span class="small ${IMP.passo===i+1?"b":"muted"}">${p}</span>${i<3?'<span class="muted" style="margin:0 4px">›</span>':""}</div>`).join("")}</div>`;
  const dbAviso = SB.ok ? `<span class="pill p-ok">${ico("check",12)} Gravando no Supabase · ${esc(SB.ctx.consultoria)}</span>` : `<button class="pill p-warn" data-act="sb-conta" style="cursor:pointer">${ico("alert",12)} Sem conexão com a base — entrar no Supabase</button>`;
  let corpo = "";
  if (IMP.passo===1) corpo = `<div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-8"><div class="card">
     <label class="dropzone" for="impFile" id="impDrop">${ico("doc",30)}<b>Arraste o arquivo aqui ou clique para escolher</b><span class="xs muted">Markdown (.md), Word (.docx), CSV ou JSON · até 5 MB</span>${IMP.arquivo?`<span class="pill p-acc">${esc(IMP.arquivo)}</span>`:""}</label>
     <input type="file" id="impFile" accept=".md,.markdown,.txt,.docx,.csv,.json" style="display:none">
     <div class="field" style="margin-top:16px"><label for="impTxt">ou cole o conteúdo (Markdown, CSV ou JSON)</label><textarea id="impTxt" style="min-height:180px;font-family:ui-monospace,Menlo,monospace;font-size:12px" placeholder="# Nome do diagnóstico&#10;&#10;## Formulário&#10;&#10;### Seção | Dimensão&#10;| Pergunta | Tipo |&#10;|---|---|&#10;| ... | Likert |">${esc(IMP.formato!=="docx"?IMP.texto:"")}</textarea></div>
     ${IMP.erro?`<div class="small" style="color:var(--crit);margin-top:8px">${ico("alert",14)} ${esc(IMP.erro)}</div>`:""}
     <div class="row between" style="margin-top:14px"><span class="xs muted">${IMP.texto?`${IMP.texto.length.toLocaleString("pt-BR")} caracteres carregados (${esc((IMP.formato||"md").toUpperCase())})`:"Nenhum conteúdo carregado"}</span><button class="btn primary" data-act="imp-avancar" ${IMP.texto?"":"disabled"}>Continuar ${ico("arrow")}</button></div></div></div>
    <div class="col-span-12 xl:col-span-4"><div class="card"><div class="card-h"><h3>Modelos de importação</h3></div><p class="xs muted" style="margin-bottom:12px">Baixe um modelo, preencha e importe. O Markdown aceita o mesmo formato do documento SINAPSE.</p>
     <div class="stack" style="gap:8px"><button class="btn" data-act="imp-modelo" data-v="md">${ico("doc")} Modelo Markdown (.md)</button><button class="btn" data-act="imp-modelo" data-v="csv">${ico("doc")} Modelo planilha (.csv)</button><button class="btn" data-act="imp-modelo" data-v="json">${ico("doc")} Modelo JSON</button><button class="btn ghost" data-act="imp-exemplo">${ico("play")} Carregar exemplo SINAPSE</button></div>
     <div style="margin-top:16px">${GUIA_IMPORT.map(([k,v])=>`<div style="padding:8px 0;border-top:1px solid var(--line)"><b class="xs">${k}</b><div class="xs muted">${v}</div></div>`).join("")}</div></div></div></div>`;
  else if (IMP.passo===2) { const T = tiposDiag();
    corpo = `<div class="card"><div class="card-h"><div><h3>Qual é o tipo deste diagnóstico?</h3><p class="xs muted">O tipo define a metodologia, a escala padrão e os relatórios. Escolha um cadastro existente ou crie um tipo novo.</p></div>${dbAviso}</div>
     <div class="grid g3">${T.map(t=>`<button class="opt tipo-card ${IMP.tipo===t.id?"on":""}" data-act="imp-tipo" data-v="${esc(t.id)}" style="flex-direction:column;align-items:flex-start;gap:6px;min-height:118px"><span class="row between" style="width:100%"><b>${esc(t.nome)}</b>${t.sistema?'<span class="tag">Cadastro</span>':'<span class="pill p-v">Personalizado</span>'}</span><span class="xs muted" style="font-weight:400">${esc(t.descricao||"")}</span>${t.escala&&t.escala.tipo?`<span class="xs" style="color:var(--accent)">Escala padrão: ${esc(t.escala.tipo==="escala"?`${t.escala.min||1} a ${t.escala.max||5}`:tipoNome(t.escala.tipo))}</span>`:""}</button>`).join("")}
      <button class="opt tipo-card ${IMP.tipo==="novo"?"on":""}" data-act="imp-tipo" data-v="novo" style="flex-direction:column;align-items:flex-start;gap:6px;min-height:118px;border-style:dashed"><b>${ico("plus")} Diagnóstico novo</b><span class="xs muted" style="font-weight:400">Cria um novo tipo no cadastro e usa a escala do arquivo.</span></button></div>
     ${IMP.tipo==="novo"?`<div class="fgrid" style="margin-top:16px"><div class="field"><label for="impNovoNome">Nome do novo tipo *</label><input id="impNovoNome" value="${esc(IMP.novoNome)}" placeholder="Ex.: Avaliação de Competências Técnicas"></div><div class="field"><label for="impNovoDesc">Descrição</label><input id="impNovoDesc" value="${esc(IMP.novoDesc)}" placeholder="Para que serve este diagnóstico"></div></div>`:""}
     <div class="row between" style="margin-top:16px"><button class="btn" data-act="imp-voltar">${ico("back")} Voltar</button><button class="btn primary" data-act="imp-avancar" ${IMP.tipo&&(IMP.tipo!=="novo"||IMP.novoNome.trim())?"":"disabled"}>Revisar importação ${ico("arrow")}</button></div></div>`; }
  else if (IMP.passo===3) { const m = IMP.modelo, t = tipoSel(), e = escalaFinal(), sel = m.forms.filter(f=>f.sel);
    corpo = `<div class="grid g4" style="margin-bottom:20px">${kpi("Formulários",m.forms.length,`${sel.length} selecionado(s)`,"form")}${kpi("Seções",sum(sel,f=>f.secoes.length),"viram dimensões","grid","acc")}${kpi("Perguntas",sum(sel,f=>sum(f.secoes,s=>s.perguntas.length)),"incluindo abertas","check","ok")}${kpi("Escala",e.tipo==="escala"?`${e.min} a ${e.max}`:esc(tipoNome(e.tipo)),m.escala?"lida do arquivo":"padrão do tipo","chart")}</div>
     ${m.avisos.length?`<div class="card flat small" style="margin-bottom:16px;border-color:var(--warn)">${m.avisos.map(a=>`<div>${ico("alert",13)} ${esc(a)}</div>`).join("")}</div>`:""}
     <div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-8">${m.forms.map((f,fi)=>`<div class="card" style="margin-bottom:16px;opacity:${f.sel?1:.55}">
       <div class="row between" style="gap:10px"><label class="row nowrap" style="gap:10px;flex:1;min-width:0"><input type="checkbox" data-impform="${fi}" ${f.sel?"checked":""}><input class="inl" data-impnome="${fi}" value="${esc(f.nomeFinal || (m.forms.length>1?`${m.titulo||"Diagnóstico"} — ${f.nome}`:(m.titulo||f.nome)))}" style="font-weight:600;font-size:16px"></label><span class="pill p-acc">${f.secoes.length} seções · ${sum(f.secoes,s=>s.perguntas.length)} perguntas</span></div>
       ${f.descricao?`<p class="xs muted" style="margin:6px 0 0 30px">${esc(f.descricao)}</p>`:""}
       <div style="margin-top:12px">${f.secoes.map(s=>`<details class="impsec"><summary><b class="small">${esc(s.nome)}</b><span class="xs muted"> · ${esc(s.dimensao)} · ${s.perguntas.length} pergunta(s)</span></summary>${s.descricao?`<div class="xs muted" style="margin:4px 0 6px">${esc(s.descricao)}</div>`:""}<ol class="small" style="margin:6px 0 4px 20px">${s.perguntas.map(q=>`<li>${esc(q.t)} <span class="xs" style="color:var(--accent)">${esc(q.tipo==="escala"&&e.tipo!=="escala"?tipoNome(e.tipo):tipoNome(q.tipo))}${q.opcoes?" · "+esc(q.opcoes.join(" / ")):""}</span></li>`).join("")}</ol></details>`).join("")}</div></div>`).join("")}</div>
      <div class="col-span-12 xl:col-span-4"><div class="card" style="position:sticky;top:96px"><h3 style="margin-bottom:10px">Configuração</h3>
       <div class="stack small" style="gap:10px"><div><span class="xs muted">Tipo</span><div class="b">${esc(t.nome)} ${IMP.tipo==="novo"?'<span class="pill p-v">novo</span>':""}</div></div>
        <div><span class="xs muted">Escala</span><div class="b">${e.tipo==="escala"?`${e.min} a ${e.max}`:esc(tipoNome(e.tipo))}</div>${(e.ancoras||[]).length?`<ol class="xs muted" style="margin:4px 0 0 18px">${e.ancoras.map(a=>`<li>${esc(a)}</li>`).join("")}</ol>`:""}</div>
        ${m.dimensoes.length?`<div><span class="xs muted">Dimensões reconhecidas</span><div class="xs">${m.dimensoes.map(d=>esc((d.sigla?d.sigla+" · ":"")+d.nome)).join("<br>")}</div></div>`:""}
        ${Object.keys(m.meta).length?`<div><span class="xs muted">Metadados guardados</span><div class="xs">${Object.keys(m.meta).map(k=>({apuracao:"Apuração e classificação",metodologia:"Metodologia",outros:"Outros textos"}[k]||k)).join(", ")}</div></div>`:""}
        <label class="row nowrap" style="gap:8px"><input type="checkbox" data-impopt="na" ${IMP.na?"checked":""}> Permitir N/A (não observado)</label>
        <label class="row nowrap" style="gap:8px"><input type="checkbox" data-impopt="perspectiva" ${IMP.perspectiva?"checked":""}> Incluir pergunta de perspectiva (auto/gestor)</label>
        <label class="row nowrap" style="gap:8px"><input type="checkbox" data-impopt="anonimo" ${IMP.anonimo?"checked":""}> Instrumento anônimo (k≥${S.politicas.k})</label>
        <div class="xs muted">Os instrumentos entram como <b>rascunho</b> v1. Revise no Builder, crie regras e testes e depois publique.</div>
        ${dbAviso}</div>
       <div class="row between" style="margin-top:16px"><button class="btn" data-act="imp-voltar">${ico("back")} Voltar</button><button class="btn green" data-act="imp-confirmar" ${IMP.busy?"disabled":""}>${IMP.busy?"Importando…":ico("check")+" Importar "+sel.length}</button></div></div></div></div>`; }
  else corpo = `<div class="card" style="text-align:center;padding:32px"><span class="grid h-16 w-16 place-items-center rounded-full bg-success-50 text-success-600" style="margin:0 auto 14px">${ico("check",30)}</span><h2>Importação concluída</h2><p class="small muted" style="margin-top:6px">${IMP.criados.length} instrumento(s) criado(s) como rascunho.</p>
     <div style="max-width:640px;margin:18px auto 0;text-align:left">${IMP.criados.map(r=>`<div class="row nowrap" style="gap:12px;padding:12px 0;border-top:1px solid var(--line)"><div style="flex:1;min-width:0"><div class="small b">${esc(r.nome)}</div><div class="xs muted">${r.secoes} seções · ${r.perguntas} perguntas · ${esc(r.tipo)}</div>${r.erro?`<div class="xs" style="color:var(--crit)">Base: ${esc(r.erro)}</div>`:""}</div><span class="pill ${r.db?"p-ok":"p-warn"}">${r.db?"Gravado no Supabase":"Pendente na base"}</span><a class="btn sm primary" href="#form-${r.fid}">Abrir no Builder</a></div>`).join("")}</div>
     ${IMP.criados.some(r=>!r.db)?`<p class="xs muted" style="margin-top:12px">Itens pendentes são gravados automaticamente quando você entrar no Supabase.</p>`:""}
     <div class="row" style="justify-content:center;margin-top:18px;gap:10px"><button class="btn" data-act="imp-novo">${ico("plus")} Importar outro</button><a class="btn" href="#biblioteca">Ir para a biblioteca</a></div></div>`;
  return head("Diagnósticos","Importar diagnóstico","Traga instrumentos prontos (como o SINAPSE 180°) a partir de Markdown, Word, CSV ou JSON. Na importação você escolhe o tipo de diagnóstico do cadastro ou cria um novo.",
    `<a class="btn" href="#biblioteca">${ico("back")} Novo Diagnóstico</a>`) + barra + corpo
  + ((S.importacoes||[]).length && IMP.passo===1 ? `<div class="card" style="margin-top:20px"><div class="card-h"><h3>Importações recentes</h3></div>${tbl(["Data","Instrumento","Arquivo","Tipo",">Perguntas","Base"], S.importacoes.slice(0,8).map(x=>`<tr class="click" data-act="go" data-r="form-${x.fid}"><td class="xs num">${new Date(x.data).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td class="b small">${esc(x.nome)}</td><td class="xs">${esc(x.arquivo)}</td><td class="xs">${esc(x.tipo)}</td><td class="r num">${x.perguntas}</td><td><span class="pill ${x.db?"p-ok":"p-warn"}">${x.db?"Supabase":"Pendente"}</span></td></tr>`))}</div>` : "");
}

/* ---------- leitura de arquivo ---------- */
async function impLerArquivo(file){
  if (!file) return;
  if (file.size > 5*1024*1024){ IMP.erro = "Arquivo acima de 5 MB."; render(true); return; }
  IMP.arquivo = file.name; IMP.erro = "";
  const ext = (file.name.split(".").pop()||"").toLowerCase();
  try {
    if (ext==="docx"){
      if (!window.mammoth){ IMP.erro = "Leitor de Word indisponível neste ambiente. Salve como .md ou cole o texto."; render(true); return; }
      const r = await window.mammoth.convertToHtml({arrayBuffer: await file.arrayBuffer()});
      IMP.texto = htmlParaMd(r.value); IMP.formato = "docx";
    } else { IMP.texto = await file.text(); IMP.formato = ext==="csv" ? "csv" : ext==="json" ? "json" : "md"; }
  } catch(e){ IMP.erro = "Falha ao ler o arquivo: "+(e.message||e); }
  render(true);
}
document.addEventListener("change", ev => {
  const t = ev.target, d = t.dataset || {};
  if (t.id==="impFile"){ impLerArquivo(t.files[0]); return; }
  if (d.impform!=null){ IMP.modelo.forms[+d.impform].sel = t.checked; render(true); return; }
  if (d.impopt){ IMP[d.impopt] = t.checked; render(true); return; }
  if (d.impnome!=null){ IMP.modelo.forms[+d.impnome].nomeFinal = t.value.trim(); return; }
});
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.id==="impTxt"){ IMP.texto = t.value; const v = t.value.trim(); IMP.formato = v.startsWith("{") ? "json" : /^[^\n]*;[^\n]*;/.test(v) && !v.startsWith("#") ? "csv" : "md"; IMP.arquivo = ""; const b = $('[data-act="imp-avancar"]'); if (b) b.disabled = !v; const s = t.closest(".card").querySelector(".row.between .xs"); if (s) s.textContent = v ? `${v.length.toLocaleString("pt-BR")} caracteres (${IMP.formato.toUpperCase()})` : "Nenhum conteúdo carregado"; }
  if (t.id==="impNovoNome"){ IMP.novoNome = t.value; const b = $('[data-act="imp-avancar"]'); if (b) b.disabled = !t.value.trim(); }
  if (t.id==="impNovoDesc") IMP.novoDesc = t.value;
});
["dragover","dragleave","drop"].forEach(evn => document.addEventListener(evn, e => {
  const z = e.target.closest && e.target.closest("#impDrop"); if (!z) return; e.preventDefault();
  z.classList.toggle("over", evn==="dragover");
  if (evn==="drop" && e.dataTransfer.files[0]) impLerArquivo(e.dataTransfer.files[0]);
}));
Object.assign(HANDLERS, {
  "imp-abrir": () => { impReset(); go("importar"); },
  "imp-avancar": () => { if (IMP.passo===1){ impAnalisar(); if (IMP.erro){ render(true); return; } IMP.passo = 2; } else if (IMP.passo===2){ IMP.passo = 3; } render(true); },
  "imp-voltar": () => { IMP.passo = Math.max(1, IMP.passo-1); render(true); },
  "imp-tipo": el => { IMP.tipo = el.dataset.v; const t = tipoSel(); if (t && t.metodologia) IMP.perspectiva = ["180","360"].includes(t.metodologia) || IMP.modelo.forms.some(f=>f.perspectiva); render(true); },
  "imp-confirmar": () => impConfirmar(),
  "imp-novo": () => { impReset(); render(true); },
  "imp-exemplo": () => { IMP.texto = EXEMPLO_SINAPSE; IMP.formato = "md"; IMP.arquivo = "sinapse-avaliacao-180.md"; IMP.erro = ""; render(true); },
  "imp-modelo": el => { const v = el.dataset.v; const [nome, txt, mime] = v==="csv" ? ["modelo-importacao-diagnostico.csv","﻿"+MODELO_CSV,"text/csv;charset=utf-8"] : v==="json" ? ["modelo-importacao-diagnostico.json",MODELO_JSON,"application/json"] : ["modelo-importacao-diagnostico.md",MODELO_MD,"text/markdown;charset=utf-8"];
    const ok = can("exportar") ? baixar(nome, txt, mime) : false;
    if (!ok) modal(`<div class="row between"><h2>${esc(nome)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><textarea style="min-height:360px;font-family:ui-monospace,Menlo,monospace;font-size:12px">${esc(txt)}</textarea><div class="row between" style="margin-top:10px"><button class="btn" data-act="close">Fechar</button><button class="btn primary" data-act="copy-txt" data-v="${esc(txt)}">${ico("copy")} Copiar</button></div>`, true); }
});
ROUTES.importar = vImportar;
ALIAS.importar = "importar";
