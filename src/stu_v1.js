
/* =====================================================================
   ESTÚDIO — Biblioteca, Builder, Regras, Testes, Simulador, Versões
   ===================================================================== */
const STU = {q:null, edit:true, tabT:"casos", cmpA:null, cmpB:null, simQ:"", simV:"", libF:"todas"};
function instSel(){
  let f = S.formularios.find(x=>x.id===S.stuSel);
  if (!f){ f = S.formularios.find(x=>x.id==="f_clima26") || S.formularios[0]; if (f) S.stuSel = f.id; }
  return f ? prepInst(f) : null;
}
const stPill = f => `<span class="pill ${isPub(f)?"p-ok":isArq(f)?"p-mut":"p-warn"}">${isPub(f)?"Publicada":isArq(f)?"Arquivada":"Rascunho"} · v${f.versao}</span>`;
function studioBar(f, cur){
  const tabs = [["form-"+f.id,"Builder","form"],["regras","Regras","route"],["testes","Testes","check"],["simulador","Simulador","play"],["versoes","Versões","copy"]];
  return `<div class="card" style="padding:14px 16px;margin-bottom:20px"><div class="row between" style="gap:12px">
   <div class="row nowrap" style="gap:10px;min-width:0;flex:1"><span class="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">${ico("form",20)}</span>
    <select id="stuSel" aria-label="Instrumento em edição" style="max-width:420px;height:40px;min-width:0;flex:1">${S.formularios.map(x=>`<option value="${x.id}" ${x.id===f.id?"selected":""}>${esc(x.nome)} · v${x.versao}</option>`).join("")}</select>${stPill(f)}</div>
   <div class="tabs" style="margin:0">${tabs.map(([r,l,i])=>`<a href="#${r}" class="${cur===l?"on":""}"><span class="row nowrap" style="gap:6px">${ico(i,15)}${l}</span></a>`).join("")}</div></div></div>`;
}
const lockBanner = f => nativoF(f) ? `<div class="banner" style="margin-bottom:16px">${ico("lock")} Modelo nativo da plataforma (somente leitura). <button class="btn sm" data-act="form-clonar" data-id="${f.id}">${ico("copy")} Duplicar como personalizado</button></div>`
  : isPub(f)||isArq(f) ? `<div class="card flat row between" style="margin-bottom:16px;background:var(--ok-soft);border-color:transparent"><span class="small row nowrap" style="color:var(--ok)">${ico("lock")} Versão ${isPub(f)?"publicada":"arquivada"} é imutável (RN-09). Para alterar, derive uma nova versão.</span>${can("editar")?`<button class="btn sm primary" data-act="ver-derivar" data-id="${f.id}">${ico("plus")} Derivar nova versão</button>`:""}</div>`
  : !can("editar") ? `<div class="card flat small muted" style="margin-bottom:16px">${ico("lock")} O perfil ${esc(S.perfil)} pode visualizar, mas não editar instrumentos.</div>` : "";
const bloqueado = f => nativoF(f) || isPub(f) || isArq(f) || !can("editar");

/* ---------------- TEL-02 NOVO DIAGNÓSTICO ---------------- */
function vBiblioteca(){
  const L = S.formularios.map(prepInst);
  const filtro = STU.libF;
  const lista = L.filter(f => filtro==="todas" || (filtro==="pub"&&isPub(f)) || (filtro==="ras"&&!isPub(f)&&!isArq(f)) || (filtro==="arq"&&isArq(f)));
  return head("Diagnósticos","Novo Diagnóstico","Escolha um modelo pronto, comece em branco ou importe um arquivo para criar seu diagnóstico. Na tela seguinte você edita título, descrição, perguntas, regras, testes, simulador e versões.",
   can("editar")?`<button class="btn" data-act="imp-abrir">${ico("doc")} Importar diagnóstico</button><button class="btn primary" data-act="lib-usar" data-m="branco">${ico("plus")} Instrumento em branco</button>`:"")
  + `<h3 style="margin:0 0 10px">Modelos prontos</h3><div class="grid g4" style="gap:12px;margin-bottom:24px">${METODOS_DIAG.map(m=>`<div class="card hov stack fade-up" style="padding:14px 16px;gap:8px">
     <div class="row nowrap" style="gap:10px;align-items:center">
      <span class="grid h-9 w-9 flex-none place-items-center rounded-lg" style="background:color-mix(in srgb, ${m.cor} 14%, transparent);color:${m.cor}">${ico(m.i,18)}</span>
      <div style="min-width:0;flex:1"><h3 style="font-size:14.5px;line-height:1.25;margin:0;white-space:normal;word-break:break-word">${esc(m.nome)}</h3>${m.id==="branco"?"":`<div class="xs muted" style="margin-top:2px">${m.mod.length} módulos</div>`}</div>
     </div>
     <p class="xs muted" style="flex:1;line-height:1.4;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(m.escopo)}</p>
     <div class="row" style="gap:6px;margin-top:2px"><button class="btn sm" data-act="lib-det" data-m="${m.id}">Detalhes</button>${can("editar")?`<button class="btn sm primary" data-act="lib-usar" data-m="${m.id}">Usar este modelo</button>`:""}</div></div>`).join("")}</div>
  <div class="row between" style="margin-bottom:12px"><h3>Instrumentos do workspace</h3><div class="tabs" style="margin:0">${[["todas","Todos"],["pub","Publicados"],["ras","Rascunhos"],["arq","Arquivados"]].map(([k,l])=>`<button class="${filtro===k?"on":""}" data-act="lib-f" data-v="${k}">${l}</button>`).join("")}</div></div>`
  + tbl(["Instrumento","Metodologia","Status",">Perguntas",">Regras","Testes","Campanhas","Link público",""], lista.map(f=>{ cfgDe(f); const st = suite(f), nq = qsDe(f).length, nc = (S.campanhas||[]).filter(c=>c.form===f.id).length;
     return `<tr class="click" data-act="go" data-r="form-${f.id}"><td><b>${esc(f.nome)}</b><div class="xs muted">${f.anon?"Anônimo (k≥"+S.politicas.k+")":"Exige identificação"}</div></td><td class="small">${esc(f.tipo||"—")}</td><td>${stPill(f)}</td><td class="r num">${nq}</td><td class="r num">${f.regras.length}</td><td>${f.testes.length?`<span class="pill ${st.fail?"p-crit":"p-ok"}">${st.ok}/${f.testes.length} · ${pct(st.cob)} cob.</span>`:'<span class="xs muted">—</span>'}</td><td class="num">${nc}</td><td>${isPub(f)?`<button class="btn sm" data-act="lk-abrir" data-id="${f.id}" title="Copiar link ou QR Code">${ico("send",14)} ${f.link&&f.link.slug?"Link ("+(f.link.n||0)+")":"Gerar link"}</button>`:'<span class="xs muted">publique para gerar</span>'}</td><td>${ico("arrow")}</td></tr>`; }),{empty:"Nenhum instrumento neste filtro. Escolha um modelo acima ou clique em <b>Instrumento em branco</b> para começar."})
  + `<h3 style="margin:24px 0 12px">Modelos nativos (somente leitura)</h3><div class="grid g3">${FORMS_NATIVOS.map(f=>`<div class="card hov" style="padding:14px 16px" data-act="go" data-r="form-${f.id}"><span class="pill p-g">${esc(f.tipo)}</span><h3 style="margin-top:8px;font-size:15px">${esc(f.nome)}</h3><p class="xs muted" style="margin-top:4px">${f.secoes.length} seções · ${sum(f.secoes,s=>s.perguntas.length)} perguntas</p></div>`).join("")}</div>`;
}

/* ---------------- TEL-03 BUILDER ---------------- */
function vForm(id){
  const f = S.formularios.find(x=>x.id===id) || FORMS_NATIVOS.find(x=>x.id===id);
  if (!f) return `<div class="empty">Instrumento não encontrado. <a href="#biblioteca">Abrir Novo Diagnóstico</a></div>`;
  prepInst(f); if (!nativoF(f)) S.stuSel = f.id;
  const lock = bloqueado(f) || !STU.edit;
  if (!STU.q || !qById(f, STU.q)) STU.q = (f.secoes[0]&&f.secoes[0].perguntas[0]||{}).id || null;
  const q = STU.q ? qById(f, STU.q) : null;
  const refs = qid => f.regras.filter(r=>r.src===qid||r.alvo===qid).length;
  const E = camposObrigatorios(f), V = validarRegras(f).filter(e=>e.t==="crit");
  let n = 0;
  const secHtml = f.secoes.map((s,si)=>`<div class="card fade-up" style="margin-bottom:16px;padding:0;overflow:hidden" data-secdrop="${s.id}">
    <div class="row between" style="padding:14px 18px;border-bottom:1px solid var(--line);background:var(--surface-2);gap:10px">
     <div class="row nowrap" style="gap:10px;flex:1;min-width:0"><span class="tag num">${si+1}</span>${lock?`<b>${esc(s.nome)}</b>`:`<input class="inl" data-sb="nome" data-s="${s.id}" value="${esc(s.nome)}" aria-label="Nome da seção" style="font-weight:600;max-width:320px">`}
      <span class="xs muted nowrap">Dimensão</span>${lock?`<span class="small">${esc(s.dim||s.nome)}</span>`:`<input class="inl" data-sb="dim" data-s="${s.id}" value="${esc(s.dim||"")}" aria-label="Dimensão" style="max-width:150px">`}
      <span class="xs muted nowrap">Peso</span>${lock?`<span class="small num">${s.peso||1}</span>`:`<input class="inl num" type="number" min="0" step="0.5" data-sb="peso" data-s="${s.id}" value="${s.peso||1}" aria-label="Peso" style="width:64px">`}</div>
     ${lock?"":`<div class="row nowrap"><button class="btn sm" data-act="q-novo" data-s="${s.id}">${ico("plus")} Pergunta</button><button class="btn sm ghost" data-act="sec-up" data-s="${s.id}" aria-label="Mover seção para cima" ${si===0?"disabled":""}>↑</button><button class="btn sm ghost" data-act="sec-rm" data-s="${s.id}" aria-label="Excluir seção">${ico("trash",14)}</button></div>`}</div>
    <div style="padding:6px 10px 10px">${s.perguntas.map(p=>{ n++; const sel = p.id===STU.q, rc = refs(p.id);
     return `<div class="qrow ${sel?"sel":""}" ${lock?"":`draggable="true"`} data-qdrag="${p.id}" data-act="q-sel" data-id="${p.id}">
       ${lock?"":`<span class="grip" aria-hidden="true">⋮⋮</span>`}<span class="tag num">${n}</span>
       <div style="flex:1;min-width:0">${lock?`<div class="small" style="color:var(--ink);font-weight:500">${esc(p.t)}</div>`:`<input class="inl qin" data-qb="t" data-q="${p.id}" value="${esc(p.t)}" aria-label="Enunciado">`}
        <div class="row" style="gap:6px;margin-top:4px"><span class="pill p-mut">${esc(tipoNome(p.tipo))}</span>${p.obrig?'<span class="xs muted">Obrigatória</span>':""}${p.na?'<span class="xs muted">· N/A</span>':""}${p.rev?'<span class="xs" style="color:var(--violet)">· Item reverso</span>':""}${rc?`<span class="pill p-acc">${ico("route",12)} ${rc} regra(s)</span>`:""}${COM_OPCOES.includes(p.tipo)?`<span class="xs muted truncate" style="max-width:260px">${esc((p.opcoes||[]).join(" · "))}</span>`:""}</div></div>
       ${lock?"":`<button class="btn sm ghost" data-act="q-dup" data-id="${p.id}" aria-label="Duplicar">${ico("copy",14)}</button><button class="btn sm ghost" data-act="q-rm" data-id="${p.id}" aria-label="Excluir">${ico("trash",14)}</button>`}</div>`; }).join("") || `<div class="xs muted" style="padding:14px">${lock?"Seção sem perguntas.":"Arraste perguntas para cá ou clique em + Pergunta."}</div>`}</div></div>`).join("");
  const panel = q ? propsPanel(f, q, lock) : `<div class="card small muted">Selecione uma pergunta para ver as propriedades.</div>`;
  return head(`Builder · ${esc(f.tipo||"Instrumento")}`, esc(f.nome), `${f.secoes.length} seções · ${qsDe(f).length} perguntas · ${f.regras.length} regras${f.importado?` · importado de ${esc(f.importado.arquivo)}`:""}${f.dbId?" · gravado no Supabase":f.dbPend?" · pendente na base":""}`,
    (nativoF(f)?"":`${!bloqueado(f)?`<label class="row nowrap small b" style="gap:8px;cursor:pointer"><input type="checkbox" data-act="stu-edit" ${STU.edit?"checked":""}> Modo de edição</label><span id="autosave" class="xs muted row nowrap" style="gap:6px">${ico("check",13)} Salvo</span>`:""}
     ${isPub(f)?`<button class="btn" data-act="lk-abrir" data-id="${f.id}">${ico("send")} Compartilhar link</button>`:""}
     ${!isPub(f)&&!isArq(f)?`<button class="btn green" data-act="pub-abrir" data-id="${f.id}" ${can("publicar")?"":"disabled title=\"Seu perfil não pode publicar\""}>${ico("send")} Publicar</button>`:`<a class="btn primary" href="#campanhas">${ico("send")} Criar campanha</a>`}`))
  + (nativoF(f)?"":studioBar(f,"Builder")) + (nativoF(f)?"":diagCfgHtml(f)) + lockBanner(f)
  + (!lock && (E.length||V.length) ? `<div class="card flat" style="margin-bottom:16px;border-color:var(--warn)"><b class="small" style="color:var(--warn)">${ico("alert")} Antes de publicar</b><ul class="small" style="margin:6px 0 0 18px">${[...E,...V.map(v=>v.m)].slice(0,6).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>` : "")
  + `<div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-8">${secHtml}${lock?"":`<button class="btn" data-act="sec-nova" style="width:100%;justify-content:center;border-style:dashed">${ico("plus")} Nova seção</button>`}</div>
   <div class="col-span-12 xl:col-span-4"><div style="position:sticky;top:96px">${panel}</div></div></div>`;
}
function propsPanel(f, q, lock){
  const dis = lock ? "disabled" : "";
  const regras = f.regras.filter(r=>r.src===q.id||r.alvo===q.id);
  const s = f.secoes.find(x=>x.perguntas.includes(q));
  return `<div class="card fade-up"><div class="card-h"><h3>Propriedades</h3><span class="xs muted">${esc(q.id)}</span></div>
  <div class="stack" style="gap:12px">
   <div class="field"><label>Enunciado</label><textarea data-qp="t" ${dis} style="min-height:70px">${esc(q.t)}</textarea></div>
   <div class="field"><label>Tipo de pergunta</label><select data-qp="tipo" ${dis}>${TIPOS2.map(([k,l])=>`<option value="${k}" ${q.tipo===k?"selected":""}>${l}</option>`).join("")}</select></div>
   ${COM_OPCOES.includes(q.tipo)?`<div class="field"><label>${q.tipo==="combinar"?"Pares (um por linha: item = correspondência)":"Opções (uma por linha)"}</label><textarea data-qp="opcoes" ${dis} style="min-height:90px">${esc((q.opcoes||[]).join("\n"))}</textarea></div>`:""}
   ${q.tipo==="escala"?`<div class="fgrid"><div class="field"><label>Mínimo</label><input type="number" data-qp="min" value="${q.min??1}" ${dis}></div><div class="field"><label>Máximo</label><input type="number" data-qp="max" value="${q.max??7}" ${dis}></div><div class="field"><label>Rótulo mínimo</label><input data-qp="rotMin" value="${esc(q.rotMin||"")}" ${dis}></div><div class="field"><label>Rótulo máximo</label><input data-qp="rotMax" value="${esc(q.rotMax||"")}" ${dis}></div><div class="field full"><label>Âncoras de cada ponto (uma por linha)</label><textarea data-qp="ancoras" ${dis} style="min-height:80px">${esc((q.ancoras||[]).join("\n"))}</textarea></div></div>`:""}
   <div class="stack" style="gap:8px">${[["obrig","Obrigatória"],["na","Permitir N/A (não observado)"],["rev","Item reverso (inverte a pontuação)"]].map(([k,l])=>`<label class="row nowrap small" style="gap:8px"><input type="checkbox" data-qp="${k}" ${q[k]?"checked":""} ${dis}> ${l}</label>`).join("")}</div>
   <div class="field"><label>Serviço recomendado quando a resposta for fraca</label><select data-qp="serv" ${dis}><option value="">Nenhum</option>${S.servicos.map(x=>`<option value="${x.id}" ${q.serv===x.id?"selected":""}>${esc(x.nome)}</option>`).join("")}</select></div>
   <div class="field"><label>Seção</label><select data-qp="secao" ${dis}>${f.secoes.map(x=>`<option value="${x.id}" ${x===s?"selected":""}>${esc(x.nome)}</option>`).join("")}</select></div>
   <div><div class="row between" style="margin-bottom:6px"><b class="small">Lógica associada</b><a class="xs" href="#regras">Editor de regras</a></div>
    ${regras.map(r=>`<div class="xs" style="padding:8px 10px;border-radius:8px;background:var(--surface-2);margin-bottom:6px">${r.src===q.id?"<b>SE</b> esta pergunta":"<b>Alvo</b> de regra:"} ${esc(opNome(r.op))} ${esc(r.val||"")} → ${esc(acNome(r.acao))}</div>`).join("") || '<p class="xs muted">Nenhuma regra usa esta pergunta.</p>'}
    ${lock?"":`<button class="btn sm" data-act="regra-de-q" data-id="${q.id}" style="margin-top:4px">${ico("plus")} Regra a partir desta pergunta</button>`}</div>
   <div class="xs muted" style="border-top:1px solid var(--line);padding-top:10px">Prévia</div><div style="pointer-events:none;opacity:.92">${qInput(q, undefined, "prev")}</div>
  </div></div>`;
}

/* renderizador de pergunta compartilhado (simulador, respondente e prévia) */
function qInput(q, v, ctx, tmp){
  const A = (val, inner, cls="opt", extra="") => `<button class="${cls} ${String(v)===String(val)?"on":""}" data-act="qa" data-ctx="${ctx}" data-v="${esc(val)}" ${extra}>${inner}</button>`;
  const naBtn = q.na ? `<div style="margin-top:10px">${A("N/A","Não se aplica / não observado","opt","style=\"padding:10px 14px\"")}</div>` : "";
  if (q.tipo==="escala5") return `<div class="scale5">${[1,2,3,4,5].map(n=>A(n,`<b style="font-size:18px">${n}</b><small>${LIKERT[n-1]}</small>`)).join("")}</div>${naBtn}`;
  if (q.tipo==="escala" && (q.ancoras||[]).length===opcoesDe(q).length && opcoesDe(q).length<=7){ const o = opcoesDe(q); return `<div class="scale5" style="grid-template-columns:repeat(${o.length},minmax(0,1fr))">${o.map((n,i)=>A(n,`<b style="font-size:18px">${n}</b><small>${esc(String(q.ancoras[i]).split(":")[0])}</small>`,"opt",`title="${esc(q.ancoras[i])}"`)).join("")}</div>${naBtn}`; }
  if (["escala10","nps","escala"].includes(q.tipo)){ const o = opcoesDe(q); return `<div class="scale10" style="grid-template-columns:repeat(${Math.min(o.length,11)},minmax(0,1fr))">${o.map(n=>A(n,`<b>${n}</b>`)).join("")}</div><div class="row between xs muted" style="margin-top:4px"><span>${esc(q.tipo==="nps"?"Nada provável":q.rotMin||"")}</span><span>${esc(q.tipo==="nps"?"Extremamente provável":q.rotMax||"")}</span></div>${naBtn}`; }
  if (["simnao","snp","snp_inv","unica"].includes(q.tipo)) return `<div class="opts">${opcoesDe(q).map((o,i)=>A(o,`<span class="kbd">${i+1}</span>${esc(o)}`)).join("")}</div>${naBtn}`;
  if (q.tipo==="consent") return `<div class="opts">${A("Sim",`${ico("shield")} Li e concordo com o tratamento dos dados (termo ${esc(S.politicas.termo)})`)}</div><p class="xs muted" style="margin-top:8px">Registramos data, versão do termo e dispositivo (RN-12).</p>`;
  const cur = tmp!==undefined ? tmp : v;
  if (q.tipo==="multipla"){ const sel = Array.isArray(cur)?cur:[]; return `<div class="opts">${(q.opcoes||[]).map(o=>`<button class="opt ${sel.includes(o)?"on":""}" data-act="qa" data-ctx="${ctx}" data-k="tog" data-v="${esc(o)}">${sel.includes(o)?ico("check"):'<span class="kbd">+</span>'}${esc(o)}</button>`).join("")}</div><p class="xs muted" style="margin-top:6px">Selecione todas que se aplicam.</p>`; }
  if (q.tipo==="ordenacao"){ const ord = Array.isArray(cur)&&cur.length ? cur : (q.opcoes||[]).slice(); return `<div class="stack" style="gap:8px">${ord.map((o,i)=>`<div class="opt" style="cursor:default"><span class="kbd">${i+1}</span><span style="flex:1">${esc(o)}</span><button class="btn sm ghost" data-act="qa" data-ctx="${ctx}" data-k="ord" data-i="${i}" data-d="-1" ${i===0?"disabled":""} aria-label="Subir">↑</button><button class="btn sm ghost" data-act="qa" data-ctx="${ctx}" data-k="ord" data-i="${i}" data-d="1" ${i===ord.length-1?"disabled":""} aria-label="Descer">↓</button></div>`).join("")}</div><p class="xs muted" style="margin-top:6px">Ordene do mais para o menos importante.</p>`; }
  if (q.tipo==="combinar"){ const pares = (q.opcoes||[]).map(x=>x.split("=").map(y=>y.trim())); const dir = [...new Set(pares.map(p=>p[1]||""))]; const val = cur && typeof cur==="object" && !Array.isArray(cur) ? cur : {};
    return `<div class="stack" style="gap:8px">${pares.map(p=>`<div class="row nowrap" style="gap:10px"><span class="opt" style="flex:1;cursor:default">${esc(p[0])}</span><span class="muted">↔</span><select data-comb="${esc(p[0])}" data-ctx="${ctx}" style="flex:1">${'<option value="">Escolha</option>'+dir.map(d=>`<option ${val[p[0]]===d?"selected":""}>${esc(d)}</option>`).join("")}</select></div>`).join("")}</div>`; }
  if (q.tipo==="palavras"){ const val = cur && typeof cur==="object" && !Array.isArray(cur) ? cur : {};
    return `<div class="tbl-wrap" style="padding:0"><table class="tbl"><thead><tr><th>Palavra</th><th>Mais me descreve</th><th>Menos me descreve</th></tr></thead><tbody>${(q.opcoes||[]).map(w=>`<tr><td class="b">${esc(w)}</td><td><button class="btn sm ${val.mais===w?"primary":""}" data-act="qa" data-ctx="${ctx}" data-k="pal" data-t="mais" data-v="${esc(w)}">MAIS</button></td><td><button class="btn sm ${val.menos===w?"danger":""}" data-act="qa" data-ctx="${ctx}" data-k="pal" data-t="menos" data-v="${esc(w)}">MENOS</button></td></tr>`).join("")}</tbody></table></div>`; }
  if (q.tipo==="data") return `<input type="date" id="qTxt" data-ctx="${ctx}" value="${esc(cur||"")}">`;
  return `<textarea id="qTxt" data-ctx="${ctx}" placeholder="Sua resposta" style="min-height:120px">${esc(cur||"")}</textarea>`;
}
const respTxt = v => v==null ? "—" : Array.isArray(v) ? v.join(" › ") : typeof v==="object" ? Object.entries(v).map(([a,b])=>a+": "+b).join("; ") : String(v);

const emptyInstHtml = (mod) => `<div class="card fade-up" style="max-width:560px;margin:24px auto;text-align:center;padding:36px 28px"><span class="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500" style="margin:0 auto 14px">${ico("pulse",26)}</span><h2>Nenhum diagnóstico criado ainda</h2><p class="small muted" style="margin:8px 0 20px">Para usar <b>${esc(mod)}</b>, crie seu primeiro diagnóstico com o assistente passo a passo ou importe um arquivo Word/Markdown/CSV/JSON.</p><div class="row" style="justify-content:center;gap:10px"><a class="btn primary" href="#assistente-diag">${ico("spark")} Criar passo a passo</a><a class="btn" href="#importar">${ico("doc")} Importar arquivo</a></div></div>`;

/* ---------------- TEL-12 EDITOR DE REGRAS ---------------- */
function vRegras(){
  const f = instSel(); if (!f) return head("Diagnósticos","Editor visual de regras","Configure condições SE/ENTÃO para personalizar o fluxo do diagnóstico.","") + emptyInstHtml("Regras condicionais");
  const lock = bloqueado(f), qs = qsDe(f), V = validarRegras(f), dis = lock?"disabled":"";
  const qOpt = sel => qs.map(q=>`<option value="${q.id}" ${q.id===sel?"selected":""}>${esc((q.secNome+" · "+q.t).slice(0,70))}</option>`).join("");
  const valIn = r => { const q = qs.find(x=>x.id===r.src); if (r.op==="vazio") return `<span class="xs muted">—</span>`; const op = q ? opcoesDe(q) : [];
    return op.length && !["escala","escala10","nps"].includes(q.tipo) ? `<select data-rf="val" data-id="${r.id}" ${dis}><option value="">Valor</option>${op.map(o=>`<option ${String(r.val)===String(o)?"selected":""}>${esc(o)}</option>`).join("")}</select>` : `<input data-rf="val" data-id="${r.id}" value="${esc(r.val??"")}" placeholder="Valor" ${dis} style="max-width:120px">`; };
  const alvoIn = r => r.acao==="ir" ? `<select data-rf="alvo" data-id="${r.id}" ${dis}><option value="">Seção destino</option>${f.secoes.map(s=>`<option value="${s.id}" ${r.alvo===s.id?"selected":""}>${esc(s.nome)}</option>`).join("")}</select>`
    : ["mostrar","ocultar"].includes(r.acao) ? `<select data-rf="alvo" data-id="${r.id}" ${dis}><option value="">Pergunta destino</option>${qOpt(r.alvo)}</select>`
    : r.acao==="score" ? `<input type="number" data-rf="pts" data-id="${r.id}" value="${r.pts??1}" ${dis} style="width:80px" aria-label="Pontos"><span class="xs muted">pontos</span>` : "";
  const card = (r, i) => { const err = V.filter(e=>e.r===r.id); return `<div class="rcard ${err.some(e=>e.t==="crit")?"bad":err.length?"warnb":""} fade-up">
    <div class="row between" style="margin-bottom:10px"><b class="small">Regra ${i+1}${r.terminal?' <span class="pill p-crit">Terminal</span>':""}</b>${lock?"":`<div class="row nowrap"><button class="btn sm ghost" data-act="regra-dup" data-id="${r.id}" aria-label="Duplicar regra">${ico("copy",14)}</button><button class="btn sm ghost" data-act="regra-rm" data-id="${r.id}" aria-label="Excluir regra">${ico("trash",14)}</button></div>`}</div>
    <div class="row" style="gap:8px;align-items:center"><span class="pill p-acc">SE</span><select data-rf="src" data-id="${r.id}" ${dis} style="flex:1;min-width:200px"><option value="">Pergunta de origem</option>${qOpt(r.src)}</select>
     <select data-rf="op" data-id="${r.id}" ${dis} style="width:auto">${OPS.map(([k,l])=>`<option value="${k}" ${r.op===k?"selected":""}>${l}</option>`).join("")}</select>${valIn(r)}</div>
    <div class="row" style="gap:8px;align-items:center;margin-top:8px"><span class="pill p-g">ENTÃO</span><select data-rf="acao" data-id="${r.id}" ${dis} style="width:auto"><option value="">Ação</option>${ACOES.map(([k,l])=>`<option value="${k}" ${r.acao===k?"selected":""}>${l}</option>`).join("")}</select>${alvoIn(r)}
     <label class="row nowrap xs" style="gap:6px;margin-left:auto"><input type="checkbox" data-rf="terminal" data-id="${r.id}" ${r.terminal?"checked":""} ${dis}> Encerra o fluxo</label></div>
    ${err.map(e=>`<div class="xs" style="margin-top:8px;color:var(--${e.t==="crit"?"crit":"warn"})">${ico("alert",12)} ${esc(e.m)}</div>`).join("")}</div>`; };
  const node = (t, c) => `<div class="rnode" style="background:${c}">${t}</div>`;
  const sq = qs.find(q=>q.id===STU.simQ) || qs[0];
  let simOut = "";
  if (sq && STU.simV!==""){ const resp = {}; for (const q of qs){ if (q.id===sq.id){ resp[q.id] = STU.simV; break; } resp[q.id] = ""; } const m = motor(f, resp); const fired = m.trace.filter(t=>t.q===sq.id);
    simOut = `<div class="xs" style="margin-top:10px">${fired.map(t=>`<div class="row nowrap" style="gap:6px;padding:4px 0"><span class="pill ${t.res?"p-ok":"p-mut"}">${t.res?"Disparou":"Não disparou"}</span>${esc(acNome(t.acao))}${t.alvo?" → "+esc(((qById(f,t.alvo)||secById(f,t.alvo)||{}).t||(secById(f,t.alvo)||{}).nome||t.alvo).slice(0,40)):""}</div>`).join("")||'<span class="muted">Nenhuma regra parte desta pergunta.</span>'}
     <div style="margin-top:8px"><b>Caminho:</b> ${m.path.map(id=>{ const i = qs.findIndex(q=>q.id===id); return "P"+(i+1); }).join(" → ")}${m.ended?" → <b style='color:var(--crit)'>FIM (regra terminal)</b>":m.atual?" → P"+(qs.findIndex(q=>q.id===m.atual)+1)+" …":""}</div></div>`; }
  return head("Diagnósticos","Editor visual de regras","Condições SE/ENTÃO que mostram, ocultam, saltam seções, pontuam ou encerram o diagnóstico. O validador aponta referências quebradas antes da publicação.","")
  + studioBar(f,"Regras") + lockBanner(f)
  + `<div class="grid grid-cols-12 gap-4 md:gap-6">
   <div class="col-span-12 lg:col-span-3"><div class="card" style="position:sticky;top:96px"><h3 style="margin-bottom:12px">Paleta</h3><div class="stack" style="gap:8px">
    ${[["cond","Condição","route","var(--accent)"],["mostrar","Mostrar","plus","var(--ok)"],["ocultar","Ocultar","lock","var(--muted)"],["ir","Ir para seção","arrow","var(--violet)"],["score","Calcular score","chart","var(--info)"],["encerrar","Encerrar","stop","var(--crit)"]].map(([k,l,i,c])=>`<button class="opt" style="padding:10px 12px" data-act="regra-nova" data-a="${k}" ${dis}><span style="color:${c}">${ico(i)}</span>${l}</button>`).join("")}</div>
    <p class="xs muted" style="margin-top:12px">Clique para adicionar um bloco ao fluxo. As regras são avaliadas na ordem, a cada resposta.</p></div></div>
   <div class="col-span-12 lg:col-span-6"><div class="rcanvas">${node("Início","var(--ok)")}${f.regras.map((r,i)=>`<div class="rlink"></div>${card(r,i)}`).join("")}<div class="rlink"></div>${node("Fim","var(--ink)")}</div>
    ${!f.regras.length?'<p class="small muted" style="text-align:center;margin-top:10px">Nenhuma regra. Use a paleta para criar a primeira.</p>':""}</div>
   <div class="col-span-12 lg:col-span-3"><div class="stack" style="gap:16px;position:sticky;top:96px">
    <div class="card"><div class="card-h"><h3>Validador</h3><span class="pill ${V.some(e=>e.t==="crit")?"p-crit":V.length?"p-warn":"p-ok"}">${V.some(e=>e.t==="crit")?V.filter(e=>e.t==="crit").length+" erro(s)":V.length?V.length+" aviso(s)":"Válido"}</span></div>
     ${V.map(e=>`<div class="xs" style="padding:6px 0;border-top:1px solid var(--line);color:var(--${e.t==="crit"?"crit":"warn"})">${esc(e.m)}</div>`).join("")||'<p class="xs muted">Origens, ações e destinos conferidos. Regras terminais encerram o fluxo.</p>'}</div>
    <div class="card"><h3 style="margin-bottom:10px">Simulação rápida</h3><div class="stack" style="gap:8px"><select id="rsQ">${qs.map((q,i)=>`<option value="${q.id}" ${sq&&q.id===sq.id?"selected":""}>P${i+1} · ${esc(q.t.slice(0,48))}</option>`).join("")}</select>
     ${sq&&opcoesDe(sq).length&&!["escala","escala10","nps"].includes(sq.tipo)?`<select id="rsV"><option value="">Resposta</option>${opcoesDe(sq).map(o=>`<option ${String(STU.simV)===String(o)?"selected":""}>${esc(o)}</option>`).join("")}</select>`:`<input id="rsV" value="${esc(STU.simV)}" placeholder="Resposta">`}
     <button class="btn sm primary" data-act="rs-run">${ico("play")} Simular</button></div>${simOut}</div>
   </div></div></div>`;
}

/* ---------------- TEL-13/14 TESTES E CENÁRIOS ---------------- */
function vTestes(){
  const f = instSel(); if (!f) return head("Diagnósticos","Testes automatizados e cenários","Valide regras e salvaguardas antes de publicar seu diagnóstico.","") + emptyInstHtml("Testes e cenários");
  const st = suite(f), lock = bloqueado(f);
  const rNome = id => { const i = f.regras.findIndex(r=>r.id===id); if (i<0) return '<span style="color:var(--crit)">Regra inexistente</span>'; const r = f.regras[i], q = qById(f,r.src); return `Regra ${i+1} · ${esc(((q||{}).t||"?").slice(0,34))} ${esc(opNome(r.op))} ${esc(r.val||"")}`; };
  const cen = S.cenRes || {};
  const grupos = [...new Set(CENARIOS.map(c=>c.m))];
  const nCen = Object.keys(cen).length, okCen = Object.values(cen).filter(x=>x.ok).length;
  const T = STU.tabT;
  return head("Diagnósticos","Testes automatizados e cenários","Casos de teste comparam o resultado real das regras com o esperado. Cenários por metodologia verificam as salvaguardas da plataforma (anonimato, evidência, uso do DISC).",
    T==="casos"?`${lock?"":`<button class="btn" data-act="teste-novo">${ico("plus")} Novo caso</button>`}<button class="btn primary" data-act="suite-run">${ico("play")} Rodar suíte</button>`:`<button class="btn primary" data-act="cen-run">${ico("play")} Executar todos os cenários</button>`)
  + studioBar(f,"Testes")
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Casos de teste",f.testes.length,"neste instrumento","check")}${kpi("Aprovados",`<span style="color:var(--ok)">${st.ok}</span>`,"resultado igual ao esperado","check","ok")}${kpi("Falhas",`<span style="color:${st.fail?"var(--crit)":"inherit"}">${st.fail}</span>`,st.fail?"bloqueiam a publicação":"nenhuma falha","alert",st.fail?"crit":"")}${kpi("Cobertura",pct(st.cob),`${f.regras.filter(r=>f.testes.some(t=>t.regra===r.id)).length} de ${f.regras.length} regras testadas`,"target","acc")}</div>`
  + tabsBar(T,[["casos","Casos de teste"],["cen","Cenários por metodologia"]],"tab-t")
  + (T==="casos" ? tbl(["Caso","Regra","Entrada","Esperado","Resultado",""], st.res.map(({t,r})=>`<tr><td class="b">${esc(t.nome)}</td><td class="small">${rNome(t.regra)}</td><td class="num">${esc(t.entrada===""?"(vazio)":t.entrada)}</td><td>${esc(t.esperado)}</td><td><span class="pill ${r==="passou"?"p-ok":"p-crit"}">${r==="passou"?"Passou":r==="falhou"?"Falhou":"Regra inexistente"}</span></td><td class="r nowrap">${lock?"":`<button class="btn sm ghost" data-act="teste-edit" data-id="${t.id}" aria-label="Editar">${ico("edit",14)}</button><button class="btn sm ghost" data-act="teste-rm" data-id="${t.id}" aria-label="Excluir">${ico("trash",14)}</button>`}</td></tr>`),{empty:"Nenhum caso de teste. Crie casos para cada regra antes de publicar."})
      + `<div class="card flat small muted" style="margin-top:14px">Regras sem teste: ${f.regras.filter(r=>!f.testes.some(t=>t.regra===r.id)).map(r=>"Regra "+(f.regras.indexOf(r)+1)).join(", ")||"nenhuma"}.</div>`
    : `<div class="row" style="gap:10px;margin-bottom:14px">${nCen?`<span class="pill ${okCen===CENARIOS.length?"p-ok":"p-warn"}">${okCen}/${CENARIOS.length} cenários aprovados</span><span class="xs muted">Última execução: ${fd((Object.values(cen)[0]||{}).data)}</span>`:'<span class="xs muted">Ainda não executado nesta sessão de dados.</span>'}</div>`
      + grupos.map(g=>`<div class="card" style="margin-bottom:14px"><h3 style="margin-bottom:8px">${esc(g)}</h3>${CENARIOS.map((c,i)=>({c,i})).filter(x=>x.c.m===g).map(({c,i})=>{ const r = cen[i]; return `<div class="row nowrap" style="gap:12px;padding:10px 0;border-top:1px solid var(--line)"><div style="flex:1;min-width:0"><div class="small b">${esc(c.n)}</div><div class="xs muted">${esc(c.d)}</div></div><div class="xs nowrap">Esperado: <b>${esc(c.esp)}</b>${r?`<br>Real: <b>${esc(r.real)}</b>`:""}</div>${r?`<span class="pill ${r.ok?"p-ok":"p-crit"}">${r.ok?"Passou":"Falhou"}</span>`:'<span class="pill p-mut">Não executado</span>'}</div>`; }).join("")}</div>`).join(""));
}

/* ---------------- TEL-15 SIMULADOR ---------------- */
let SIM = null;
function simCtx(){ const f = instSel(); if (!SIM || SIM.fid!==f.id) SIM = {fid:f.id, modo:"manual", resp:{}, mem:{}, tmp:{}, ts:{}}; return SIM; }
function vSimulador(){
  const f = instSel(); if (!f) return head("Diagnósticos","Simulador completo","Execute o diagnóstico como um respondente antes de publicar.","") + emptyInstHtml("Simulador");
  const C = simCtx(), m = motor(f, C.resp), qs = qsDe(f), q = m.atual ? qs.find(x=>x.id===m.atual) : null;
  m.trace.forEach(t => { const k = t.regra+t.q; if (!C.ts[k]) C.ts[k] = new Date().toLocaleTimeString("pt-BR"); });
  const avaliadas = new Set(m.trace.map(t=>t.regra)), acion = m.trace.filter(t=>t.res);
  const cob = f.regras.length ? avaliadas.size/f.regras.length*100 : 100, sp = scoreProvisorio(f, C.resp);
  const resp = Object.keys(C.resp).length;
  const pos = q ? m.path.indexOf(q.id)+1 : m.path.length;
  const body = q ? `<div class="xs muted" style="margin-bottom:6px">Pergunta ${pos} de ~${m.visiveis} · ${esc(q.secNome)} ${q.obrig?"· obrigatória":""}</div><div class="bar" style="margin-bottom:16px"><i style="width:${Math.min(100,(pos-1)/Math.max(1,m.visiveis)*100)}%;animation:none;transition:width .3s"></i></div>
      <h2 style="margin-bottom:16px">${esc(q.t)}</h2>${qInput(q, C.resp[q.id] ?? C.mem[q.id], "sim", C.tmp[q.id])}
      <div class="row between" style="margin-top:16px"><button class="btn" data-act="sim-back" ${resp?"":"disabled"}>${ico("back")} Voltar</button><button class="btn primary" data-act="sim-next">Avançar ${ico("arrow")}</button></div>`
    : `<div style="text-align:center;padding:20px 0"><span class="grid h-14 w-14 place-items-center rounded-full ${m.ended?"bg-error-50 text-error-600":"bg-success-50 text-success-600"}" style="margin:0 auto 12px">${ico(m.ended?"stop":"check",26)}</span><h2>${m.ended?"Encerrado por regra terminal":"Simulação concluída"}</h2><p class="small muted" style="margin-top:6px">${m.ended?"Regra "+(f.regras.findIndex(r=>r.id===m.endRule)+1)+" encerrou o diagnóstico.":"Todas as perguntas visíveis foram respondidas."}</p><div class="row" style="justify-content:center;margin-top:14px"><button class="btn" data-act="sim-back">${ico("back")} Voltar</button><button class="btn primary" data-act="sim-evid">${ico("shield")} Salvar como evidência</button></div></div>`;
  return head("Diagnósticos","Simulador completo","Execute o instrumento como um respondente, acompanhe as regras disparadas e salve o caminho como evidência de auditoria.",
    `<div class="tabs" style="margin:0">${[["manual","Manual"],["fav","Favorável"],["aten","Atenção"]].map(([k,l])=>`<button class="${C.modo===k?"on":""}" data-act="sim-modo" data-v="${k}">${l}</button>`).join("")}</div>${C.modo!=="manual"?`<button class="btn primary" data-act="sim-auto">${ico("play")} Executar até o fim</button>`:""}<button class="btn" data-act="sim-reset">Reiniciar</button>`)
  + studioBar(f,"Simulador")
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Respostas",resp,"no caminho atual","form")}${kpi("Regras acionadas",acion.length,`${m.trace.length} avaliações`,"route","acc")}${kpi("Cobertura de regras",pct(cob),`${avaliadas.size} de ${f.regras.length}`,"target")}${kpi("Score provisório",sp==null?"—":pct(sp),C.modo==="manual"?"modo manual":C.modo==="fav"?"cenário favorável":"cenário de atenção","chart",sp==null?"":sp>=70?"ok":sp>=50?"warn":"crit")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-7"><div class="card" style="padding:24px">${body}</div></div>
   <div class="col-span-12 xl:col-span-5"><div class="card"><div class="card-h"><h3>Trace de execução</h3><span class="xs muted">${m.trace.length} eventos</span></div>
    ${m.trace.length?`<div class="tbl-wrap" style="padding:0;max-height:420px;overflow:auto"><table class="tbl"><thead><tr><th>Horário</th><th>Regra</th><th>Condição</th><th>Resultado</th></tr></thead><tbody>${m.trace.map(t=>`<tr><td class="xs num">${C.ts[t.regra+t.q]||""}</td><td class="xs">R${f.regras.findIndex(r=>r.id===t.regra)+1}</td><td class="xs">${esc(t.cond)}</td><td><span class="pill ${t.res?"p-ok":"p-mut"}">${t.res?esc(acNome(t.acao)):"Falso"}</span></td></tr>`).join("")}</tbody></table></div>`:'<p class="xs muted">Responda perguntas que têm regras para ver o trace.</p>'}
    <div class="xs muted" style="margin-top:12px">Caminho: ${m.path.map(id=>"P"+(qs.findIndex(x=>x.id===id)+1)).join(" → ")||"—"}${m.ended?" → FIM":""}</div></div>
    ${(S.simEvid||[]).filter(e=>e.f===f.id).length?`<div class="card" style="margin-top:16px"><h3 style="margin-bottom:8px">Evidências salvas</h3>${S.simEvid.filter(e=>e.f===f.id).slice(0,5).map(e=>`<div class="xs" style="padding:6px 0;border-top:1px solid var(--line)">${fd(e.data)} · ${esc(e.modo)} · ${e.resp} respostas · cobertura ${pct(e.cob)} · score ${e.score==null?"—":pct(e.score)}</div>`).join("")}</div>`:""}</div></div>`;
}
function simAuto(f, C){
  let guard = 0;
  while (guard++ < 300){ const m = motor(f, C.resp); if (!m.atual) break; const q = qById(f, m.atual); C.resp[q.id] = autoResp(q, C.modo); }
}
function autoResp(q, modo){
  const fav = modo==="fav", o = opcoesDe(q);
  if (q.tipo==="consent") return "Sim";
  if (["escala5","escala10","nps","escala"].includes(q.tipo)) return q.rev ? (fav?o[0]:o[o.length-1]) : (fav?o[o.length-1]:o[Math.min(1,o.length-1)]);
  if (q.tipo==="simnao") return (fav!==!!q.rev) ? "Sim" : "Não";
  if (q.tipo==="snp") return fav?"Sim":"Não"; if (q.tipo==="snp_inv") return fav?"Não":"Sim";
  if (q.tipo==="unica") return fav ? o[0] : o[o.length-1];
  if (q.tipo==="multipla") return fav ? o.slice(0,1) : o.slice(-2);
  if (q.tipo==="ordenacao") return fav ? o.slice() : o.slice().reverse();
  if (q.tipo==="palavras") return fav ? {mais:o[0],menos:o[o.length-1]} : {mais:o[o.length-1],menos:o[0]};
  if (q.tipo==="combinar") return Object.fromEntries(o.map(x=>x.split("=").map(y=>y.trim())).map(p=>[p[0],fav?p[1]:""]));
  if (q.tipo==="data") return iso(HOJE);
  return fav ? "Sem pontos de atenção." : "";
}

/* ---------------- TEL-10 VERSÕES ---------------- */
function vVersoes(){
  const f = instSel(); if (!f) return head("Diagnósticos","Controle de versões","Histórico imutável de versões publicadas com hash SHA-256.","") + emptyInstHtml("Controle de versões");
  const V = f.versoes.slice().sort((a,b)=>b.v-a.v);
  const A = V.find(v=>v.v===+STU.cmpA), B = V.find(v=>v.v===+STU.cmpB);
  return head("Diagnósticos","Controle de versões","Rascunho → Publicada (snapshot congelado com hash SHA-256) → Arquivada. Restaure versões antigas como novo rascunho e compare alterações.",
    `${isPub(f)&&can("editar")?`<button class="btn primary" data-act="ver-derivar" data-id="${f.id}">${ico("plus")} Derivar nova versão</button>`:""}${isPub(f)&&can("publicar")?`<button class="btn" data-act="ver-arquivar" data-id="${f.id}">Arquivar</button>`:""}`)
  + studioBar(f,"Versões")
  + `<div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-5"><div class="card"><div class="card-h"><h3>Histórico</h3><span class="xs muted">Atual: v${f.versao} (${isPub(f)?"publicada":isArq(f)?"arquivada":"rascunho"})</span></div>
   <div class="timeline">${!isPub(f)&&!isArq(f)?`<div class="ev"><div class="row between"><b class="small">v${f.versao} · rascunho em edição</b><span class="pill p-warn">Rascunho</span></div><div class="xs muted">Cópia de trabalho — ainda não publicada.</div></div>`:""}
   ${V.map(v=>`<div class="ev"><div class="row between"><b class="small">v${v.v}</b><span class="pill ${v.status==="Publicado"?"p-ok":"p-mut"}">${v.status==="Publicado"?"Publicada":"Arquivada"}</span></div>
     <div class="xs muted">${fd(v.data)} · ${esc(v.autor)}</div><div class="small" style="margin-top:4px">${esc(v.nota||"—")}</div><div class="xs mono-h" title="${esc(v.hash)}">SHA-256 ${esc(String(v.hash).slice(0,24))}…</div>
     <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-act="ver-ver" data-v="${v.v}">Ver</button>${can("editar")?`<button class="btn sm" data-act="ver-restaurar" data-v="${v.v}">Restaurar como rascunho</button>`:""}<button class="btn sm ghost" data-act="ver-cmp" data-v="${v.v}">Comparar</button></div></div>`).join("")||'<p class="small muted">Nenhuma versão publicada ainda.</p>'}</div></div></div>
   <div class="col-span-12 xl:col-span-7"><div class="card"><div class="card-h"><h3>Comparar versões</h3></div>
    <div class="row" style="gap:10px;margin-bottom:14px"><select id="cmpA" style="width:auto"><option value="">Versão A</option>${V.map(v=>`<option value="${v.v}" ${+STU.cmpA===v.v?"selected":""}>v${v.v}</option>`).join("")}<option value="atual" ${STU.cmpA==="atual"?"selected":""}>Atual (rascunho)</option></select><span class="muted">×</span><select id="cmpB" style="width:auto"><option value="">Versão B</option>${V.map(v=>`<option value="${v.v}" ${+STU.cmpB===v.v?"selected":""}>v${v.v}</option>`).join("")}<option value="atual" ${STU.cmpB==="atual"?"selected":""}>Atual (rascunho)</option></select></div>
    ${(A||STU.cmpA==="atual")&&(B||STU.cmpB==="atual") ? diffHtml(STU.cmpA==="atual"?snapDe(f):A.snap, STU.cmpB==="atual"?snapDe(f):B.snap, STU.cmpA==="atual"?"Atual":"v"+A.v, STU.cmpB==="atual"?"Atual":"v"+B.v) : '<p class="small muted">Escolha duas versões para ver seções, perguntas e regras adicionadas, removidas ou alteradas.</p>'}</div></div></div>`;
}
function diffVersoes(a, b){
  const qa = {}, qb = {}; a.secoes.forEach(s=>s.perguntas.forEach(q=>qa[q.id]={...q,sec:s.nome})); b.secoes.forEach(s=>s.perguntas.forEach(q=>qb[q.id]={...q,sec:s.nome}));
  const sa = a.secoes.map(s=>s.nome), sb = b.secoes.map(s=>s.nome);
  const ra = {}, rb = {}; (a.regras||[]).forEach(r=>ra[r.id]=r); (b.regras||[]).forEach(r=>rb[r.id]=r);
  const rs = r => `${opNome(r.op)} ${r.val||""} → ${acNome(r.acao)}`;
  return {
    secAdd: sb.filter(x=>!sa.includes(x)), secRem: sa.filter(x=>!sb.includes(x)),
    qAdd: Object.keys(qb).filter(k=>!qa[k]).map(k=>qb[k]), qRem: Object.keys(qa).filter(k=>!qb[k]).map(k=>qa[k]),
    qMod: Object.keys(qb).filter(k=>qa[k] && (qa[k].t!==qb[k].t || qa[k].tipo!==qb[k].tipo || JSON.stringify(qa[k].opcoes||[])!==JSON.stringify(qb[k].opcoes||[]) || !!qa[k].obrig!==!!qb[k].obrig)).map(k=>({a:qa[k],b:qb[k]})),
    rAdd: Object.keys(rb).filter(k=>!ra[k]).map(k=>rs(rb[k])), rRem: Object.keys(ra).filter(k=>!rb[k]).map(k=>rs(ra[k])),
    rMod: Object.keys(rb).filter(k=>ra[k] && rs(ra[k])!==rs(rb[k])).map(k=>({a:rs(ra[k]),b:rs(rb[k])}))
  };
}
function diffHtml(a, b, la, lb){
  const d = diffVersoes(a, b), tot = d.secAdd.length+d.secRem.length+d.qAdd.length+d.qRem.length+d.qMod.length+d.rAdd.length+d.rRem.length+d.rMod.length;
  const li = (c, t) => `<div class="small" style="padding:6px 10px;border-radius:8px;margin-bottom:6px;background:var(--${c}-soft);color:var(--${c==="mut"?"ink":c})">${t}</div>`;
  return `<div class="row" style="gap:8px;margin-bottom:12px"><span class="pill p-acc">${la} → ${lb}</span><span class="pill ${tot?"p-warn":"p-ok"}">${tot} alteração(ões)</span></div>
   <div class="grid g2"><div><b class="xs muted">SEÇÕES</b><div style="margin-top:6px">${d.secAdd.map(x=>li("ok","+ "+esc(x))).join("")}${d.secRem.map(x=>li("crit","− "+esc(x))).join("")}${!d.secAdd.length&&!d.secRem.length?'<p class="xs muted">Sem mudanças</p>':""}</div>
    <b class="xs muted" style="display:block;margin-top:12px">REGRAS</b><div style="margin-top:6px">${d.rAdd.map(x=>li("ok","+ "+esc(x))).join("")}${d.rRem.map(x=>li("crit","− "+esc(x))).join("")}${d.rMod.map(x=>li("warn",`~ ${esc(x.a)}<br>→ ${esc(x.b)}`)).join("")}${!d.rAdd.length&&!d.rRem.length&&!d.rMod.length?'<p class="xs muted">Sem mudanças</p>':""}</div></div>
   <div><b class="xs muted">PERGUNTAS</b><div style="margin-top:6px">${d.qAdd.map(q=>li("ok",`+ ${esc(q.t)} <span class="xs">(${esc(q.sec)})</span>`)).join("")}${d.qRem.map(q=>li("crit",`− ${esc(q.t)} <span class="xs">(${esc(q.sec)})</span>`)).join("")}${d.qMod.map(x=>li("warn",`~ <s>${esc(x.a.t)}</s><br>→ ${esc(x.b.t)} <span class="xs">${x.a.tipo!==x.b.tipo?"("+esc(tipoNome(x.a.tipo))+" → "+esc(tipoNome(x.b.tipo))+")":""}</span>`)).join("")}${!d.qAdd.length&&!d.qRem.length&&!d.qMod.length?'<p class="xs muted">Sem mudanças</p>':""}</div></div></div>`;
}
