/* =====================================================================
   LINK PÚBLICO · configurações do diagnóstico, identificação do
   respondente, compartilhamento (link/QR) e página pública
   ===================================================================== */
const CAMPOS_ID = [["nome","Nome completo","text"],["email","E-mail","email"],["telefone","Telefone","tel"],["empresa","Empresa","text"],["cargo","Cargo","text"],["experiencia","Tempo de experiência","text"],["nascimento","Data de nascimento","date"],["endereco","Endereço completo","textarea"]];
const CAMPOS_FIXOS = ["nome","email"];
const TIPOS_CAMPO = [["text","Texto"],["textarea","Texto longo"],["number","Número"],["date","Data"],["tel","Telefone"],["select","Seleção"]];
const MSG_FINAL_PADRAO = "Obrigado pela sua participação! Suas respostas foram registradas com sucesso.";
const PUB_BASE = (location.protocol.startsWith("http") && !/claude|anthropic/i.test(location.host)) ? location.origin + location.pathname : "https://nexusconsulting-kappa.vercel.app/";
const pubUrl = slug => PUB_BASE + "#pub-" + slug;

/* ---------- modelo de configuração ---------- */
function cfgDe(f){
  if (!f) return f;
  if (f.tempoMin == null){ const m = String(f.tempo||"").match(/\d+/); f.tempoMin = m ? +m[0] : 0; }
  if (!f.ident) f.ident = {modo: f.anon ? "anonimo" : "identificado", campos: []};
  for (const [k,l,t] of CAMPOS_ID) if (!f.ident.campos.some(c=>c.k===k)) f.ident.campos.push({k, l, t, ativo:CAMPOS_FIXOS.includes(k), obrig:CAMPOS_FIXOS.includes(k)});
  for (const c of f.ident.campos) if (CAMPOS_FIXOS.includes(c.k)){ c.ativo = true; c.obrig = true; }
  if (!f.resultado) f.resultado = {exibir:false, email:false};
  if (!f.resultConfig || typeof f.resultConfig !== "object"){
    f.resultConfig = {
      formato:"completo", mostrar_indice:true, mostrar_dimensoes:true,
      mostrar_forcas_riscos:true, mostrar_recomendacoes:true, mostrar_comentarios:true,
      visibilidade:"equipe", perfis:["Dono","Consultor","Analista"], usuarios:[]
    };
  }
  f.anon = f.ident.modo === "anonimo";
  f.tempo = f.tempoMin ? f.tempoMin + " min" : "sem tempo definido";
  return f;
}
const cfgLock = f => nativoF(f) || !can("editar");
const tempoTxt = n => +n ? `${+n} min` : "Sem tempo definido";
const periodoTxt = f => f.dataIni || f.dataFim ? `${f.dataIni?fd(f.dataIni):"imediato"} → ${f.dataFim?fd(f.dataFim):"sem data limite"}` : "Sem período definido";
function cfgPub(f){
  cfgDe(f);
  return {descricao:f.descricao||"", objetivo:f.objetivo||"", tempo_minutos:+f.tempoMin||0, data_inicio:f.dataIni||"", data_limite:f.dataFim||"",
    identificacao:{modo:f.ident.modo, campos:f.ident.modo==="identificado" ? f.ident.campos.filter(c=>c.ativo).map(c=>({k:c.k,l:c.l,t:c.t,ativo:true,obrig:!!c.obrig,opcoes:c.opcoes||[]})) : []},
    resultado_exibir:!!f.resultado.exibir, resultado_email:!!f.resultado.email && f.ident.modo==="identificado",
    result_config:f.resultConfig,
    exige_codigo_unico:!!f.exigeCodigoUnico,
    mensagem_final:f.msgFinal||"", termo:S.politicas.termo, finalidade:S.politicas.finalidade};
}
function snapPub(f){ const I = prepInst(JSON.parse(JSON.stringify(f))); return {id:I.id, nome:I.nome, tipo:I.tipo, versao:I.versao, secoes:I.secoes, regras:I.regras}; }

/* ---------- link público ---------- */
async function linkGerar(f){
  cfgDe(f);
  if (SB.ok && SB.client){
    if (typeof DB !== "undefined" && DB.publishPublicLink){
      await DB.publishPublicLink(f, f.link ? f.link.ativo !== false : true, f.cliente);
    } else {
      const {data, error} = await SB.client.rpc("publish_public_link", {p_ref:f.id, p_nome:f.nome, p_snapshot:snapPub(f), p_config:cfgPub(f), p_ativo:f.link ? f.link.ativo!==false : true, p_instrument_id:f.dbId||null});
      if (error) throw error;
      f.link = {...(f.link||{}), id:data.id, slug:data.slug, ativo:data.ativo, n:data.respostas, db:true, sync:new Date().toISOString()};
    }
  } else if (!f.link || !f.link.slug){
    f.link = {slug:"l" + Math.random().toString(36).slice(2,10), ativo:true, db:false};
  }
  save(); return f.link;
}
async function linkSync(f){
  if (!f || !f.link || !f.link.db || !SB.ok) return;
  try { await linkGerar(f); } catch(e){ toast("Não foi possível atualizar o link público: " + (e.message||e)); }
}
function qrDataUrl(txt, cel){
  if (typeof window.qrcode !== "function") return "";
  try { const q = window.qrcode(0, "M"); q.addData(txt); q.make(); return q.createDataURL(cel||6, 3); } catch(e){ return ""; }
}

/* ---------- cabeçalho e participação no builder ---------- */
function diagCfgHtml(f){
  cfgDe(f);
  const lock = cfgLock(f), anon = f.ident.modo === "anonimo", dis = lock ? "disabled" : "";
  const header = `<div class="card fade-up" style="margin-bottom:16px">
   <div class="row between" style="gap:14px;align-items:flex-start">
    <div style="min-width:0;flex:1">
     <div class="row" style="gap:8px;margin-bottom:8px"><span class="pill p-acc">${esc(f.tipo||"Diagnóstico")}</span>${stPill(f)}<span class="pill ${anon?"p-mut":"p-g"}">${anon?"Anônimo":"Exige identificação"}</span>${f.link&&f.link.slug?`<span class="pill ${f.link.ativo===false?"p-mut":"p-ok"}">${ico("send",12)} Link ${f.link.ativo===false?"desativado":"ativo"}</span>`:""}</div>
     ${lock
       ? `<h2 style="margin:4px 0 4px">${esc(f.nome)}</h2><p class="small ${f.descricao?"":"muted"}" style="max-width:880px">${esc(f.descricao||"Edite a descrição do diagnóstico.")}</p>`
       : `<input type="text" class="cfg-title-in" data-cfg-in="nome" data-f="${f.id}" value="${esc(f.nome)}" placeholder="Título do diagnóstico" aria-label="Título do diagnóstico">
          <textarea class="cfg-desc-in" data-cfg-in="descricao" data-f="${f.id}" rows="2" placeholder="Edite a descrição do diagnóstico." aria-label="Descrição do diagnóstico">${esc(f.descricao||"")}</textarea>`}
    </div>
    <div class="row nowrap" style="gap:8px;flex-none">
     ${isPub(f)?`<button class="btn primary" data-act="lk-abrir" data-id="${f.id}">${ico("send")} Compartilhar</button>`:`<span class="xs muted" style="max-width:170px;text-align:right">Publique para compartilhar o link público.</span>`}
    </div>
   </div>
   <div class="cfg-grid">
    <div class="cfg-info">
     <span class="xs muted row nowrap" style="gap:6px">${ico("clock",13)}Tempo de preenchimento</span>
     <div class="cfg-stp" style="margin-top:6px">
      <button type="button" data-act="cfg-stp" data-f="${f.id}" data-d="-1" ${dis} aria-label="Diminuir tempo">−</button>
      <input type="text" inputmode="numeric" pattern="[0-9]*" data-cfg-in="tempoMin" data-num="1" data-f="${f.id}" value="${+f.tempoMin||0}" ${dis} aria-label="Tempo em minutos">
      <button type="button" data-act="cfg-stp" data-f="${f.id}" data-d="1" ${dis} aria-label="Aumentar tempo">+</button>
      <span class="xs muted">min</span>
     </div>
     <div class="xs muted" style="margin-top:3px">0 = sem tempo definido</div>
    </div>
    <div class="cfg-info">
     <span class="xs muted row nowrap" style="gap:6px">${ico("cal",13)}Período de preenchimento</span>
     <div class="cfg-dates" style="margin-top:6px">
      <label class="cfg-date-row"><span class="xs muted">De:</span><input type="date" data-cfg-in="dataIni" data-f="${f.id}" value="${esc(f.dataIni||"")}" ${dis} aria-label="Data inicial"></label>
      <label class="cfg-date-row"><span class="xs muted">Até:</span><input type="date" data-cfg-in="dataFim" data-f="${f.id}" value="${esc(f.dataFim||"")}" ${dis} aria-label="Data limite"></label>
     </div>
    </div>
    <div class="cfg-info">
     <span class="xs muted row nowrap" style="gap:6px">${ico("chart",13)}Resultado ao respondente</span>
     <div class="stack" style="gap:7px;margin-top:7px">
      <label class="row nowrap xs" style="gap:8px;cursor:${lock?"not-allowed":"pointer"}"><span class="sw"><input type="checkbox" data-cfg-sw="exibir" data-f="${f.id}" ${f.resultado.exibir?"checked":""} ${dis}><span></span></span> Exibir ao concluir</label>
      <label class="row nowrap xs" style="gap:8px;cursor:${lock||anon?"not-allowed":"pointer"}"><span class="sw"><input type="checkbox" data-cfg-sw="email" data-f="${f.id}" ${f.resultado.email&&!anon?"checked":""} ${dis||anon?"disabled":""}><span></span></span> Enviar por e-mail${anon?' <span class="muted">(ident.)</span>':""}</label>
     </div>
    </div>
    <div class="cfg-info">
     <div class="row between" style="gap:6px">
      <span class="xs muted row nowrap" style="gap:6px">${ico("check",13)}Mensagem final</span>
      ${lock?"":`<button type="button" class="btn sm ghost cfg-pencil" data-act="cfg-msg-edit" data-id="${f.id}" title="Editar mensagem final" aria-label="Editar mensagem final">${ico("edit",14)}</button>`}
     </div>
     <div class="small ${f.msgFinal?"b":"muted"}" style="margin-top:6px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(f.msgFinal||"Padrão")}</div>
     ${f.msgFinal?"":`<div class="xs muted" style="margin-top:2px">Clique no lápis para personalizar</div>`}
    </div>
   </div>
   ${f.objetivo?`<div class="cfg-obj"><div class="row between"><span class="xs muted">Objetivo do preenchimento</span>${lock?"":`<button type="button" class="btn sm ghost cfg-pencil" data-act="cfg-editar" data-id="${f.id}" title="Editar objetivo e detalhes" aria-label="Editar detalhes">${ico("edit",13)}</button>`}</div><p class="small" style="margin-top:3px">${esc(f.objetivo)}</p></div>`:""}</div>`;
  const linhas = f.ident.campos.map(c => { const fixo = CAMPOS_FIXOS.includes(c.k);
    return `<tr><td class="small b">${esc(c.l)}${fixo?' <span class="tag">padrão</span>':""}${c.custom?' <span class="tag">personalizado</span>':""}${c.t==="select"&&(c.opcoes||[]).length?`<div class="xs muted">${esc(c.opcoes.join(" · "))}</div>`:""}</td><td class="small muted">${esc((TIPOS_CAMPO.find(t=>t[0]===c.t)||[0,"Texto"])[1])}</td>
     <td><label class="sw" title="Solicitar este campo"><input type="checkbox" data-cfg="ativo" data-f="${f.id}" data-k="${c.k}" ${c.ativo?"checked":""} ${fixo||lock?"disabled":""}><span></span></label></td>
     <td><label class="sw" title="Preenchimento obrigatório"><input type="checkbox" data-cfg="obrig" data-f="${f.id}" data-k="${c.k}" ${c.obrig?"checked":""} ${fixo||lock||!c.ativo?"disabled":""}><span></span></label></td>
     <td class="r">${c.custom&&!lock?`<button class="btn sm ghost" data-act="cfg-campo-rm" data-id="${f.id}" data-k="${c.k}" aria-label="Excluir campo">${ico("trash",14)}</button>`:""}</td></tr>`; }).join("");
  const part = `<div class="card fade-up" style="margin-bottom:16px"><div class="card-h"><div><h3>Participação</h3><p class="xs muted">Define como o respondente participa pelo link público e nas campanhas.</p></div>
    <div class="seg" role="radiogroup" aria-label="Modo de participação">${[["anonimo","Anônimo","lock"],["identificado","Exigir identificação","users"]].map(([k,l,i])=>`<button class="${f.ident.modo===k?"on":""}" role="radio" aria-checked="${f.ident.modo===k}" data-act="cfg-modo" data-id="${f.id}" data-v="${k}" ${dis}>${ico(i,14)} ${l}</button>`).join("")}</div></div>
   ${anon ? `<div class="card flat small" style="background:var(--surface-2);border-color:transparent">${ico("shield",14)} As respostas não terão vínculo com a pessoa. Resultados de grupos só aparecem com ${S.politicas.k} ou mais respostas. Sem identificação, o respondente não recebe e-mail de conclusão — só o administrador é avisado.</div>`
   : `<p class="xs muted" style="margin-bottom:8px">Nome e e-mail são sempre obrigatórios. Ative os demais campos que o respondente deve preencher e marque os obrigatórios.</p>
     <div class="tbl-wrap" style="padding:0"><table class="tbl"><thead><tr><th>Campo</th><th>Tipo</th><th>Solicitar</th><th>Obrigatório</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
     ${lock?"":`<button class="btn sm" data-act="cfg-campo-novo" data-id="${f.id}" style="margin-top:12px">${ico("plus")} Campo personalizado</button>`}`}</div>`;
  const rc = f.resultConfig;
  const usersAtivos = (S.usuarios || []).filter(u => !u.convite && u.db);
  const resCfg = `<div class="card fade-up" style="margin-bottom:16px">
   <div class="card-h"><div><h3>Configuração do resultado e visibilidade</h3><p class="xs muted">Defina o formato, quais informações compõem o resultado deste diagnóstico e quem pode visualizar resultados e relatórios.</p></div></div>
   <div class="grid g3" style="gap:14px">
    <div>
     <label class="xs muted b" for="rcFmt_${f.id}">Formato do resultado</label>
     <select id="rcFmt_${f.id}" data-rc="formato" data-f="${f.id}" ${dis} style="margin-top:6px">
      ${[["completo","Completo (índice, dimensões, forças e ações)"],["resumo","Resumido (índice geral e classificação)"],["dimensoes","Por dimensões (barras e comparativos)"],["qualitativo","Qualitativo (parecer e comentários, sem nota)"]].map(([k,l])=>`<option value="${k}" ${rc.formato===k?"selected":""}>${l}</option>`).join("")}
     </select>
    </div>
    <div>
     <span class="xs muted b">Informações exibidas</span>
     <div class="stack" style="gap:5px;margin-top:6px">
      ${[["mostrar_indice","Índice geral (0–100)"],["mostrar_dimensoes","Gráfico e notas por dimensão"],["mostrar_forcas_riscos","Pontos fortes e riscos"],["mostrar_recomendacoes","Recomendações / plano de ação"],["mostrar_comentarios","Comentários abertos"]].map(([k,l])=>`<label class="row nowrap xs" style="gap:7px"><input type="checkbox" data-rc-ck="${k}" data-f="${f.id}" ${rc[k]!==false?"checked":""} ${dis}> ${l}</label>`).join("")}
     </div>
    </div>
    <div>
     <label class="xs muted b" for="rcVis_${f.id}">Quem pode visualizar resultados e relatórios</label>
     <select id="rcVis_${f.id}" data-rc="visibilidade" data-f="${f.id}" ${dis} style="margin-top:6px">
      ${[["equipe","Equipe interna (Dono, Consultor, Analista)"],["admin_apenas","Somente Administrador (Dono)"],["admin_consultor","Administrador e Consultores"],["todos_clientes","Toda equipe + Gestores e RH Cliente"],["personalizado","Personalizado (escolher perfis e usuários)"]].map(([k,l])=>`<option value="${k}" ${rc.visibilidade===k?"selected":""}>${l}</option>`).join("")}
     </select>
     ${rc.visibilidade==="personalizado" ? `<div class="stack" style="gap:6px;margin-top:8px;padding:8px;border:1px solid var(--line);border-radius:8px">
      <div class="xs muted b">Perfis autorizados:</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${["Dono","Consultor","Analista","Gestor","RH Cliente"].map(pf=>`<label class="row nowrap xs" style="gap:4px"><input type="checkbox" data-rc-pf="${esc(pf)}" data-f="${f.id}" ${(rc.perfis||[]).includes(pf)?"checked":""} ${dis}> ${esc(pf)}</label>`).join("")}</div>
      ${usersAtivos.length ? `<div class="xs muted b" style="margin-top:4px">Usuários específicos:</div><div class="row" style="gap:8px;flex-wrap:wrap">${usersAtivos.map(u=>`<label class="row nowrap xs" style="gap:4px"><input type="checkbox" data-rc-us="${esc(u.id)}" data-f="${f.id}" ${(rc.usuarios||[]).includes(u.id)?"checked":""} ${dis}> ${esc(u.nome)}</label>`).join("")}</div>` : ""}
     </div>` : ""}
    </div>
   </div>
  </div>`;
  return header + part + resCfg;
}

/* ---------- campos numéricos com setas (minutos) ---------- */
const stepperHtml = (id, v) => `<div class="stepper"><button type="button" data-act="stp" data-t="${id}" data-d="-1" aria-label="Diminuir">−</button><input id="${id}" type="text" inputmode="numeric" pattern="[0-9]*" value="${+v||0}" aria-label="Minutos" data-num="1"><button type="button" data-act="stp" data-t="${id}" data-d="1" aria-label="Aumentar">+</button><span class="small muted">minutos</span></div>`;
const numVal = id => { const n = parseInt(($("#"+id)||{}).value, 10); return isNaN(n) || n < 0 ? 0 : Math.min(n, 999); };

/* ---------- criação direta a partir de modelo (sem modal intermediário) ---------- */
function criarDiagDeModelo(m){
  if (!m) return;
  const nome = m.id==="branco" ? "Novo diagnóstico" : m.nome + " — " + (cliNome(S.clienteSel)!=="—" ? cliNome(S.clienteSel) : "novo");
  const b = m.build();
  const f = prepInst({id:uid("f_"), nome, descricao:"", tempoMin:10, tipo:m.nome, metodologia:m.id, versao:1, status:"Rascunho", anon:["nr01","clima"].includes(m.id), secoes:b.secoes, regras:b.regras, testes:[], versoes:[]});
  cfgDe(f); S.formularios.push(f); S.stuSel = f.id; STU.q = null;
  logX("Criou diagnóstico a partir do modelo","Instrumento",f.nome,"",m.nome+" · rascunho v1");
  if (typeof DB!=="undefined" && DB.saveInstrument) DB.saveInstrument(f);
  closeModal(); save();
  setTimeout(()=>{ go("form-"+f.id); setTimeout(()=>{ const inp = document.querySelector('[data-cfg-in="nome"]'); if (inp){ inp.focus(); inp.select(); } }, 60); }, 30);
}
function modalMsgFinal(f){
  cfgDe(f);
  FORM_CB = () => {
    f.msgFinal = ($("#cf_msg_only")||{}).value ? $("#cf_msg_only").value.trim() : "";
    f.msgFim = f.msgFinal;
    if ($("#cf_obj_only")) f.objetivo = $("#cf_obj_only").value.trim();
    logX("Editou mensagem final do diagnóstico","Instrumento",f.nome);
    if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
    closeModal(); save(); render(true); linkSync(f);
  };
  modal(`<div class="row between"><h2>Mensagem final</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <form id="genForm" class="stack"><div class="fgrid">
    <div class="field full"><label for="cf_msg_only">Mensagem exibida ao concluir o diagnóstico</label><textarea id="cf_msg_only" style="min-height:110px" placeholder="${esc(MSG_FINAL_PADRAO)}">${esc(f.msgFinal||"")}</textarea><span class="xs muted">Deixe em branco para exibir a mensagem padrão.</span></div>
    <div class="field full"><label for="cf_obj_only">Objetivo do preenchimento <span class="muted">(opcional)</span></label><textarea id="cf_obj_only" style="min-height:68px" placeholder="Explique ao respondente por que a participação é importante">${esc(f.objetivo||"")}</textarea></div></div>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></div></form>`);
}
function modalDetalhes(f){
  cfgDe(f); const anon = f.ident.modo === "anonimo";
  FORM_CB = () => {
    const nome = $("#cf_nome").value.trim(); if (!nome){ toast("Preencha: Nome"); return; }
    const ini = $("#cf_ini").value, fim = $("#cf_fim").value;
    if (ini && fim && fim < ini){ toast("A data limite deve ser depois da data inicial"); return; }
    const antes = JSON.stringify({nome:f.nome, tempo:f.tempoMin, ini:f.dataIni, fim:f.dataFim});
    Object.assign(f, {nome, descricao:$("#cf_desc").value.trim(), tempoMin:numVal("cf_tempo"), objetivo:$("#cf_obj").value.trim(), dataIni:ini, dataFim:fim, msgFinal:$("#cf_msg").value.trim(),
      resultado:{exibir:$("#cf_rexib").checked, email:!anon && $("#cf_rmail").checked}});
    if ($("#cf_tipo")) f.tipo = $("#cf_tipo").value.trim() || f.tipo;
    cfgDe(f); logX("Editou detalhes do diagnóstico","Instrumento",f.nome,antes,JSON.stringify({nome:f.nome, tempo:f.tempoMin, ini:f.dataIni, fim:f.dataFim}));
    if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
    closeModal(); save(); render(true); linkSync(f);
  };
  modal(`<div class="row between"><h2>Detalhes do diagnóstico</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <form id="genForm" class="stack"><div class="fgrid">
    <div class="field full"><label for="cf_nome">Nome *</label><input id="cf_nome" value="${esc(f.nome)}" required></div>
    <div class="field full"><label for="cf_desc">Descrição <span class="muted">(opcional)</span></label><textarea id="cf_desc" placeholder="Edite a descrição do diagnóstico.">${esc(f.descricao||"")}</textarea></div>
    <div class="field"><label for="cf_tipo">Metodologia / tipo</label><input id="cf_tipo" value="${esc(f.tipo||"")}"></div>
    <div class="field"><label for="cf_tempo">Tempo para preenchimento</label>${stepperHtml("cf_tempo", f.tempoMin)}<span class="xs muted">0 = sem tempo definido</span></div>
    <div class="field"><label for="cf_ini">Data inicial</label><input id="cf_ini" type="date" value="${esc(f.dataIni||"")}"></div>
    <div class="field"><label for="cf_fim">Data limite</label><input id="cf_fim" type="date" value="${esc(f.dataFim||"")}"></div>
    <div class="field full"><label for="cf_obj">Objetivo do preenchimento</label><textarea id="cf_obj" placeholder="Explique ao respondente por que a participação é importante">${esc(f.objetivo||"")}</textarea></div>
    <div class="field full"><label>Resultado ao respondente</label>
     <label class="row nowrap small" style="gap:10px"><span class="sw"><input type="checkbox" id="cf_rexib" ${f.resultado.exibir?"checked":""}><span></span></span> Exibir o resultado ao final do preenchimento</label>
     <label class="row nowrap small" style="gap:10px;margin-top:8px"><span class="sw"><input type="checkbox" id="cf_rmail" ${f.resultado.email&&!anon?"checked":""} ${anon?"disabled":""}><span></span></span> Enviar o resultado por e-mail ${anon?'<span class="xs muted">(exige identificação)</span>':""}</label></div>
    <div class="field full"><label for="cf_msg">Mensagem final</label><textarea id="cf_msg" placeholder="${esc(MSG_FINAL_PADRAO)}">${esc(f.msgFinal||"")}</textarea><span class="xs muted">Se ficar em branco, exibimos a mensagem padrão.</span></div></div>
    ${isPub(f)?`<p class="xs muted">${ico("lock",12)} As perguntas desta versão publicada continuam imutáveis (RN-09). Estes detalhes podem ser alterados a qualquer momento${f.link&&f.link.db?" e são aplicados ao link público":""}.</p>`:""}
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></div></form>`, true);
}
function modalCampo(f){
  FORM_CB = () => {
    const l = $("#cp_l").value.trim(), t = $("#cp_t").value, op = $("#cp_o").value.split(/\n|;/).map(x=>x.trim()).filter(Boolean);
    if (!l){ toast("Informe o nome do campo"); return; }
    if (t==="select" && op.length < 2){ toast("Informe ao menos 2 opções"); return; }
    f.ident.campos.push({k:uid("c_"), l, t, ativo:true, obrig:$("#cp_r").checked, custom:true, opcoes:t==="select"?op:[]});
    logX("Adicionou campo de identificação","Instrumento",f.nome,"",l); closeModal(); save(); render(true); linkSync(f);
  };
  modal(`<div class="row between"><h2>Campo personalizado</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <form id="genForm" class="stack"><div class="fgrid">
    <div class="field full"><label for="cp_l">Nome do campo *</label><input id="cp_l" placeholder="Ex.: Unidade, Matrícula, Área de atuação" required></div>
    <div class="field"><label for="cp_t">Tipo</label><select id="cp_t">${TIPOS_CAMPO.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></div>
    <div class="field"><label>&nbsp;</label><label class="row nowrap small" style="gap:10px"><span class="sw"><input type="checkbox" id="cp_r"><span></span></span> Obrigatório</label></div>
    <div class="field full"><label for="cp_o">Opções <span class="muted">(para Seleção, uma por linha)</span></label><textarea id="cp_o" placeholder="Operação&#10;Administrativo&#10;Comercial"></textarea></div></div>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Adicionar</button></div></div></form>`);
}
async function modalCompartilhar(f){
  if (!isPub(f)){ toast("Publique o diagnóstico para compartilhar"); return; }
  modal(`<div class="row between"><h2>Compartilhar diagnóstico</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin-top:10px">Gerando o link…</p>`, true);
  let L;
  try { L = await linkGerar(f); } catch(e){ modal(`<div class="row between"><h2>Compartilhar diagnóstico</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small" style="margin-top:10px;color:var(--crit)">Não foi possível gerar o link: ${esc(e.message||String(e))}</p>`, true); return; }
  const url = pubUrl(L.slug), qr = qrDataUrl(url, 6);
  const nLocal = (S.respPub||[]).filter(r=>r.slug===L.slug).length;
  modal(`<div class="row between"><h2>Compartilhar diagnóstico</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <p class="small" style="margin:6px 0 14px"><b>${esc(f.nome)}</b> · v${f.versao} · ${f.ident.modo==="anonimo"?"anônimo":"exige identificação"} · ${esc(tempoTxt(f.tempoMin))}</p>
   ${L.db?`<div class="card flat small" style="background:var(--ok-soft);border-color:transparent;margin-bottom:14px">${ico("check",14)} Link público ativo no Supabase. Qualquer pessoa com o link pode responder, sem precisar de campanha.</div>`
     :`<div class="card flat small" style="border-color:var(--warn);margin-bottom:14px">${ico("alert",14)} Link de demonstração: funciona só neste navegador. Entre no Supabase (menu do usuário → Banco de dados) para gerar o link público definitivo.</div>`}
   <div class="grid g2" style="gap:18px;align-items:start">
    <div class="stack" style="gap:12px">
     <div class="field"><label for="lkUrl">Link público</label><div class="row nowrap" style="gap:8px"><input id="lkUrl" value="${esc(url)}" readonly data-select="1"><button class="btn primary" data-act="lk-copiar" data-v="${esc(url)}">${ico("copy")} Copiar</button></div></div>
     <div class="row" style="gap:8px"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ico("arrow")} Abrir página</a><button class="btn" data-act="lk-resp" data-id="${f.id}">${ico("users")} Respostas${L.db?` (${L.n||0})`:nLocal?` (${nLocal})`:""}</button></div>
     <label class="row nowrap small" style="gap:10px;margin-top:4px"><span class="sw"><input type="checkbox" data-lk="ativo" data-f="${f.id}" ${L.ativo!==false?"checked":""} ${can("publicar")||can("editar")?"":"disabled"}><span></span></span> Link ativo (recebendo respostas)</label>
     <p class="xs muted">Período: ${esc(periodoTxt(f))}. Alterações em detalhes e participação são aplicadas ao link automaticamente.</p></div>
    <div class="stack" style="align-items:center;gap:10px">${qr?`<img src="${qr}" alt="QR Code do link público" width="200" height="200" style="image-rendering:pixelated;border-radius:12px;border:1px solid var(--line);background:#fff;padding:6px"><a class="btn sm" href="${qr}" download="qrcode-${esc(L.slug)}.gif">${ico("doc",14)} Baixar QR Code</a>`:`<p class="xs muted">QR Code indisponível neste ambiente.</p>`}</div></div>`, true);
}
async function modalRespostas(f){
  const L = f.link || {}; let R = [];
  if (L.db && SB.ok){
    const {data, error} = await SB.client.from("public_responses").select("created_at, anonimo, identificacao, resultado").eq("link_id", L.id).order("created_at", {ascending:false}).limit(200);
    if (error){ toast("Não foi possível ler as respostas: " + error.message); return; }
    R = data.map(r=>({data:r.created_at, anon:r.anonimo, ident:r.identificacao||{}, res:r.resultado}));
  } else R = (S.respPub||[]).filter(r=>r.slug===L.slug).map(r=>({data:r.data, anon:r.anon, ident:r.ident||{}, res:r.res}));
  const campos = f.ident.modo==="identificado" ? f.ident.campos.filter(c=>c.ativo) : [];
  const csv = () => csvL([["Data",...campos.map(c=>c.l),"Índice geral"], ...R.map(r=>[new Date(r.data).toLocaleString("pt-BR"), ...campos.map(c=>r.ident[c.k]||""), r.res&&r.res.geral!=null?r.res.geral:""])]);
  RESP_CSV = {nome:`respostas-${(f.nome||"diagnostico").toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,40)}.csv`, txt:csv()};
  modal(`<div class="row between"><h2>Respostas pelo link</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
   <p class="small muted" style="margin:6px 0 12px">${esc(f.nome)} · ${R.length} resposta(s)</p>
   ${tbl(["Data", ...(campos.length?campos.slice(0,3).map(c=>c.l):["Participação"]), ">Índice geral"], R.map(r=>`<tr><td class="small nowrap">${new Date(r.data).toLocaleString("pt-BR")}</td>${campos.length?campos.slice(0,3).map(c=>`<td class="small">${esc(r.ident[c.k]||"—")}</td>`).join(""):`<td class="small">Anônimo</td>`}<td class="r num b">${r.res&&r.res.geral!=null?Math.round(r.res.geral):"—"}</td></tr>`), {empty:"Nenhuma resposta pelo link ainda."})}
   <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Fechar</button><div class="row">${L.id?`<a class="btn" href="#respub-${esc(L.id)}" data-act="close">${ico("chart")} Ver análise completa</a>`:""}${R.length?`<button class="btn primary" data-act="lk-csv">${ico("doc")} Exportar CSV</button>`:""}</div></div>`, true);
}
let RESP_CSV = null;

/* ---------- ações ---------- */
const fCfg = id => S.formularios.find(x=>x.id===id) || FORMS_NATIVOS.find(x=>x.id===id);
let _cfgSyncT = null;
function cfgSaveLive(f, syncLink){
  cfgDe(f);
  if (typeof marcaSalvando === "function") marcaSalvando(); else save();
  if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
  if (syncLink){ clearTimeout(_cfgSyncT); _cfgSyncT = setTimeout(()=>linkSync(f), 900); }
}
Object.assign(HANDLERS, {
 "lib-usar": el => { if (!can("editar")){ toast("Seu perfil não pode criar diagnósticos"); return; } criarDiagDeModelo(metodById(el.dataset.m)); },
 "inst-props": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; modalDetalhes(f); },
 "cfg-editar": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; modalDetalhes(f); },
 "cfg-msg-edit": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; modalMsgFinal(f); },
 "cfg-stp": el => {
   const f = fCfg(el.dataset.f); if (!f || cfgLock(f)) return;
   const inp = document.querySelector(`[data-cfg-in="tempoMin"][data-f="${f.id}"]`);
   const cur = inp ? (parseInt(inp.value, 10) || 0) : (+f.tempoMin || 0);
   const n = Math.max(0, Math.min(999, cur + (+el.dataset.d || 0)));
   f.tempoMin = n; if (inp) inp.value = n;
   cfgSaveLive(f, true);
 },
 "cfg-modo": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; cfgDe(f); const a = f.ident.modo; if (a===el.dataset.v) return; f.ident.modo = el.dataset.v; if (f.ident.modo==="anonimo") f.resultado.email = false; cfgDe(f);
   logX("Alterou participação do diagnóstico","Instrumento",f.nome,a,f.ident.modo); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); linkSync(f); },
 "cfg-campo-novo": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; cfgDe(f); modalCampo(f); },
 "cfg-campo-rm": el => { const f = fCfg(el.dataset.id); if (!f || cfgLock(f)) return; const c = f.ident.campos.find(x=>x.k===el.dataset.k); f.ident.campos = f.ident.campos.filter(x=>x.k!==el.dataset.k); logX("Removeu campo de identificação","Instrumento",f.nome,c?c.l:"",""); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); linkSync(f); },
 "stp": el => { const i = $("#"+el.dataset.t); if (!i) return; const n = Math.max(0, Math.min(999, (parseInt(i.value,10)||0) + +el.dataset.d)); i.value = n; },
 "lk-abrir": el => { const f = fCfg(el.dataset.id); if (f) modalCompartilhar(f); },
 "lk-copiar": el => copiar(el.dataset.v),
 "lk-resp": el => { const f = fCfg(el.dataset.id); if (f) modalRespostas(f); },
 "lk-csv": () => { if (RESP_CSV) baixar(RESP_CSV.nome, "﻿" + RESP_CSV.txt, "text/csv;charset=utf-8"); },
 /* página pública */
 "pub-start": () => pubIniciar(),
 "pub-next": () => { if (commitAtual("pub")) render(true); },
 "pub-back": () => { const m = motor(PUB.I, PUB.resp); if (m.atual && m.path.indexOf(m.atual) <= 0){ PUB.etapa = "intro"; render(true); return; } voltar("pub"); render(true); },
 "pub-enviar": el => pubEnviar(el),
 "pub-novo": () => { const s = PUB.slug, d = PUB.d, I = PUB.I; PUB = {slug:s, d, I, estado:"ok", resp:{}, mem:{}, tmp:{}, ident:{}, etapa:"intro"}; render(); },
});
document.addEventListener("focusin", ev => { if (ev.target && ev.target.dataset && ev.target.dataset.select) ev.target.select(); });
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.rc){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return; cfgDe(f);
    f.resultConfig[t.dataset.rc] = t.value;
    logX("Alterou configuração de resultado","Instrumento",f.nome);
    cfgSaveLive(f, true); render(true); return;
  }
  if (t.dataset && t.dataset.rcCk){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return; cfgDe(f);
    f.resultConfig[t.dataset.rcCk] = t.checked;
    cfgSaveLive(f, true); return;
  }
  if (t.dataset && t.dataset.rcPf){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return; cfgDe(f);
    const arr = Array.isArray(f.resultConfig.perfis) ? f.resultConfig.perfis : [];
    f.resultConfig.perfis = t.checked ? [...new Set([...arr, t.dataset.rcPf])] : arr.filter(x => x !== t.dataset.rcPf);
    cfgSaveLive(f, true); return;
  }
  if (t.dataset && t.dataset.rcUs){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return; cfgDe(f);
    const arr = Array.isArray(f.resultConfig.usuarios) ? f.resultConfig.usuarios : [];
    f.resultConfig.usuarios = t.checked ? [...new Set([...arr, t.dataset.rcUs])] : arr.filter(x => x !== t.dataset.rcUs);
    cfgSaveLive(f, true); return;
  }
  if (t.dataset && t.dataset.cfgSw){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return;
    cfgDe(f);
    if (t.dataset.cfgSw === "exibir") f.resultado.exibir = t.checked;
    if (t.dataset.cfgSw === "email") f.resultado.email = f.ident.modo === "identificado" && t.checked;
    f.resExibir = f.resultado.exibir; f.resEmail = f.resultado.email;
    logX("Alterou resultado ao respondente","Instrumento",f.nome);
    cfgSaveLive(f, true); return;
  }
  if (t.dataset && (t.dataset.cfgIn === "dataIni" || t.dataset.cfgIn === "dataFim")){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return;
    const k = t.dataset.cfgIn, other = k === "dataIni" ? f.dataFim : f.dataIni;
    if (k === "dataFim" && t.value && other && t.value < other){ toast("A data final deve ser igual ou posterior à data inicial"); t.value = f.dataFim || ""; return; }
    if (k === "dataIni" && t.value && other && other < t.value){ toast("A data inicial deve ser anterior ou igual à data final"); t.value = f.dataIni || ""; return; }
    f[k] = t.value;
    if (k === "dataIni") f.dtInicio = t.value; else f.dtLimite = t.value;
    cfgSaveLive(f, true); return;
  }
  if (t.dataset && t.dataset.cfg){ const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return; const c = f.ident.campos.find(x=>x.k===t.dataset.k); if (!c || CAMPOS_FIXOS.includes(c.k)) return;
    c[t.dataset.cfg] = t.checked; if (t.dataset.cfg==="ativo" && !t.checked) c.obrig = false; logX("Alterou campo de identificação","Instrumento",f.nome+" · "+c.l,"",(c.ativo?"solicitado":"não solicitado")+(c.obrig?" · obrigatório":"")); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); linkSync(f); }
  if (t.dataset && t.dataset.lk==="ativo"){ const f = fCfg(t.dataset.f); if (!f || !f.link) return; f.link.ativo = t.checked; save();
    if (f.link.db && SB.ok){
      let qLk = SB.client.from("public_links").update({ativo:t.checked, updated_at:new Date().toISOString()}).eq("id", f.link.id);
      if (SB.ctx && SB.ctx.tenant_id) qLk = qLk.eq("tenant_id", SB.ctx.tenant_id);
      qLk.then(({error}) => toast(error ? "Não foi possível alterar: " + error.message : t.checked ? "Link ativado" : "Link desativado"));
    }
    else toast(t.checked ? "Link ativado" : "Link desativado");
    logX(t.checked?"Ativou link público":"Desativou link público","Instrumento",f.nome); render(true); }
});
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.num){ const v = t.value.replace(/\D+/g,"").slice(0,3); if (v !== t.value) t.value = v; }
  if (t.dataset && t.dataset.cfgIn){
    const f = fCfg(t.dataset.f); if (!f || cfgLock(f)) return;
    const k = t.dataset.cfgIn;
    if (k === "nome"){
      f.nome = t.value;
      const h1 = document.querySelector("#view h1"); if (h1) h1.textContent = t.value || "Sem título";
      const opt = document.querySelector(`#stuSel option[value="${f.id}"]`); if (opt) opt.textContent = (t.value || "Sem título") + " · v" + f.versao;
      cfgSaveLive(f, true);
    } else if (k === "descricao"){
      f.descricao = t.value; f.desc = t.value;
      cfgSaveLive(f, true);
    } else if (k === "tempoMin"){
      f.tempoMin = Math.max(0, Math.min(999, parseInt(t.value, 10) || 0));
      cfgSaveLive(f, true);
    }
    return;
  }
  if (t.dataset && t.dataset.pid && PUB){ PUB.ident[t.dataset.pid] = t.value; t.classList.remove("inv"); }
});
document.addEventListener("keydown", ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.num && (ev.key==="ArrowUp"||ev.key==="ArrowDown")){
    ev.preventDefault();
    t.value = Math.max(0, Math.min(999, (parseInt(t.value,10)||0) + (ev.key==="ArrowUp"?1:-1)));
    if (t.dataset.cfgIn === "tempoMin"){ const f = fCfg(t.dataset.f); if (f && !cfgLock(f)){ f.tempoMin = +t.value||0; cfgSaveLive(f, true); } }
    return;
  }
  if (!isPubRoute() || !PUB || PUB.etapa!=="perguntas" || $("#modalBg").classList.contains("show")) return;
  const tag = (t.tagName||"").toLowerCase(), typing = tag==="textarea" || (tag==="input" && t.type!=="checkbox") || tag==="select";
  if (ev.key==="Enter" && !(tag==="textarea" && !ev.ctrlKey && !ev.metaKey)){ const b = $('[data-act="pub-next"]') || $('[data-act="pub-enviar"]'); if (b){ ev.preventDefault(); b.click(); } return; }
  if (typing) return;
  if (/^[0-9]$/.test(ev.key)){ const B = $$('#pubView [data-act="qa"][data-ctx="pub"]:not([data-k])'); const i = ev.key==="0" ? 9 : +ev.key-1; if (B[i]){ ev.preventDefault(); B[i].click(); } }
});

/* ---------- página pública ---------- */
let PUB = null;
const isPubRoute = () => /^(pub|j|meu)-|^primeiro-acesso(\?|$)/.test(rota());
const _ctxDeApp = ctxDe;
ctxDe = function(ctx){ if (ctx==="pub") return PUB && PUB.I ? {X:PUB, I:PUB.I} : null; return _ctxDeApp(ctx); };
const _renderApp = render;
render = function(keep){
  if (!isPubRoute()){ if (document.body.classList.contains("pubmode")){ document.body.classList.remove("pubmode"); keep = false; } return _renderApp(keep); }
  document.body.classList.add("pubmode");
  let root = document.getElementById("pubView");
  if (!root){ root = document.createElement("div"); root.id = "pubView"; document.body.appendChild(root); }
  if (/^primeiro-acesso(\?|$)/.test(rota()) && typeof vPrimeiroAcesso === "function"){ root.innerHTML = vPrimeiroAcesso(); return; }
  if (!/^pub-/.test(rota())){ jnRenderPublico(root, keep); return; }
  const rawPub = rota().slice(4);
  const qIdx = rawPub.indexOf("?");
  const slug = qIdx >= 0 ? rawPub.slice(0, qIdx) : rawPub;
  const qp = qIdx >= 0 ? new URLSearchParams(rawPub.slice(qIdx + 1)) : null;
  const qEmail = qp ? (qp.get("e") || "").trim().toLowerCase() : "";
  const qCode = qp ? (qp.get("c") || "").trim().toUpperCase() : "";
  if (!PUB || PUB.slug !== slug){
    PUB = {slug, estado:"carregando", resp:{}, mem:{}, tmp:{}, ident: qEmail ? {email:qEmail} : {}, etapa:"intro", accessEmail:qEmail, accessCode:qCode, codeValid:false, codeUsed:false, codeErr:""};
    pubCarregar(slug);
  }
  const y = window.scrollY; root.innerHTML = pubHtml();
  if (keep) window.scrollTo(0, y); else window.scrollTo(0, 0);
  document.title = PUB.d ? PUB.d.nome + " · " + (PUB.d.empresa&&PUB.d.empresa.nome||"NexusConsulting") : "NexusConsulting";
};
async function pubValidarCodigo(slug, email, code){
  const em = String(email||"").trim().toLowerCase();
  const cd = String(code||"").trim().toUpperCase();
  if (!em || !cd) return {ok:false, reason:"invalid", message:"Informe seu e-mail e o código único enviado por e-mail."};
  if (SB.client){
    try {
      const {data, error} = await SB.client.rpc("validate_evaluation_code", {p_slug:slug, p_email:em, p_code:cd});
      if (!error && data && typeof data.ok === "boolean") return data;
    } catch(_){}
  }
  const local = (S.evalCodes || []).find(x => x && x.slug === slug && String(x.email||"").toLowerCase() === em && String(x.code||"").toUpperCase() === cd);
  if (!local) return {ok:false, reason:"invalid", message:"E-mail ou código de acesso inválido."};
  if (local.usedAt) return {ok:false, reason:"used", message:"Este código de acesso já foi utilizado. Cada código permite apenas um acesso."};
  return {ok:true, email:local.email, nome:local.nome||"", code:local.code};
}
async function pubConsumirCodigo(slug, email, code, nome){
  const em = String(email||"").trim().toLowerCase();
  const cd = String(code||"").trim().toUpperCase();
  const nm = String(nome||"").trim();
  if (!em || !cd) return;
  if (SB.client){
    try { await SB.client.rpc("consume_evaluation_code", {p_slug:slug, p_email:em, p_code:cd, p_nome:nm || null}); } catch(_){}
  }
  const local = (S.evalCodes || []).find(x => x && x.slug === slug && String(x.email||"").toLowerCase() === em && String(x.code||"").toUpperCase() === cd);
  if (local){ local.usedAt = new Date().toISOString(); if (nm && !local.nome) local.nome = nm; }
  if (nm && Array.isArray(S.usuarios)){
    const u = S.usuarios.find(x => String(x.email||"").toLowerCase() === em);
    if (u && (!u.nome || u.nome.toLowerCase() === em || u.nome === "Convite pendente")) u.nome = nm;
  }
}
async function pubCarregar(slug){
  try {
    let d = null;
    if (SB.client){ const {data, error} = await SB.client.rpc("public_instrument", {p_slug:slug}); if (!error && data) d = {...data, fonte:"db"}; else if (error) PUB.erroDb = error.message; }
    if (!d){
      const f = (S.formularios||[]).find(x=>x.link && x.link.slug===slug);
      if (f){ cfgDe(f); d = {slug, nome:f.nome, ativo:f.link.ativo!==false, snapshot:snapPub(f), config:cfgPub(f), empresa:{nome:S.tenant.nome, logo_url:S.tenant.logoUrl||S.tenant.logo||""}, fonte:"local", ref:f.id}; }
      else if (typeof uxCicloParaForm === "function"){
        const cy = (S.ciclos||[]).find(x=>x.link && x.link.slug===slug);
        if (cy){ const cf = uxCicloParaForm(cy); cfgDe(cf); d = {slug, nome:cf.nome, ativo:cy.link.ativo!==false, snapshot:snapPub(cf), config:cfgPub(cf), empresa:{nome:S.tenant.nome, logo_url:S.tenant.logoUrl||S.tenant.logo||""}, fonte:"local", ref:cf.id}; }
      }
    }
    if (!PUB || PUB.slug !== slug) return;
    if (!d) PUB.estado = "nao";
    else {
      PUB.d = d; PUB.I = d.snapshot ? prepInst(d.snapshot) : null; PUB.estado = "ok";
      if (d.config && d.config.exige_codigo_unico && PUB.accessEmail && PUB.accessCode){
        const val = await pubValidarCodigo(slug, PUB.accessEmail, PUB.accessCode);
        if (val.ok){
          PUB.codeValid = true;
          PUB.ident.email = val.email;
          if (val.nome && !PUB.ident.nome) PUB.ident.nome = val.nome;
        } else if (val.reason === "used"){
          PUB.codeUsed = true;
          PUB.codeErr = val.message;
        } else {
          PUB.codeErr = val.message;
        }
      }
    }
  } catch(e){ if (PUB){ PUB.estado = "erro"; PUB.erro = String(e.message||e); } }
  if (isPubRoute()) render(true);
}
const pubShell = inner => {
  const e = PUB && PUB.d ? PUB.d.empresa || {} : {}, nome = e.nome || "NexusConsulting";
  const iniTxt = nome.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  const logo = safeHttpUrl(e.logo_url);
  return `<div class="pub-wrap"><header class="pub-top"><div class="row nowrap" style="gap:12px">${logo?`<img src="${esc(logo)}" alt="${esc(nome)}" class="pub-logo">`:`<span class="pub-mono">${esc(iniTxt||"N")}</span>`}<div><b>${esc(nome)}</b><div class="xs muted">Diagnóstico organizacional</div></div></div></header>${inner}<footer class="pub-foot xs muted">Plataforma NexusConsulting · seus dados são tratados conforme a LGPD</footer></div>`;
};
const pubMsg = (t, m, i) => pubShell(`<div class="card fade-up pub-card" style="text-align:center;padding:40px 28px"><span class="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500" style="margin:0 auto 14px">${ico(i||"alert",26)}</span><h2>${esc(t)}</h2><p class="small muted" style="margin-top:8px">${esc(m)}</p></div>`);
function pubHtml(){
  if (!PUB || PUB.estado==="carregando") return pubShell(`<div class="card pub-card" style="text-align:center;padding:40px"><p class="small muted">Carregando o diagnóstico…</p></div>`);
  if (PUB.estado==="nao") return pubMsg("Diagnóstico não encontrado", "O link pode estar incorreto ou ter sido removido. Confira o endereço com quem enviou o convite.");
  if (PUB.estado==="erro") return pubMsg("Não foi possível abrir", PUB.erro||"Tente novamente em instantes.");
  const d = PUB.d, c = d.config || {}, I = PUB.I, hoje = iso(new Date());
  if (PUB.etapa==="fim") return pubFim();
  if (!d.ativo || !I) return pubMsg("Diagnóstico indisponível", "Este diagnóstico não está recebendo respostas no momento.", "lock");
  if (c.data_inicio && hoje < c.data_inicio) return pubMsg("Ainda não começou", `Este diagnóstico abre em ${fd(c.data_inicio)}. Volte nessa data para responder.`, "cal");
  if (c.data_limite && hoje > c.data_limite) return pubMsg("Prazo encerrado", `O prazo para responder terminou em ${fd(c.data_limite)}.`, "cal");
  if (c.exige_codigo_unico && PUB.codeUsed) return pubMsg("Código de acesso já utilizado", PUB.codeErr || "Este link/código único já foi utilizado para responder. Cada código permite apenas um acesso.", "lock");
  const ident = (c.identificacao||{}).modo === "identificado", campos = ident ? (c.identificacao.campos||[]) : [];
  if (PUB.etapa==="intro"){
    const nq = qsDe(I).length;
    const chip = (i, l, v) => `<div class="pub-chip">${ico(i,16)}<div><div class="xs muted">${esc(l)}</div><b class="small">${esc(v)}</b></div></div>`;
    const inp = cp => { const safeK = String(cp.k||"").replace(/[^a-zA-Z0-9_-]/g, ""); const v = PUB.ident[safeK] ?? "", id = "pid_" + safeK, req = cp.obrig ? "required" : "";
      const ro = (c.exige_codigo_unico && PUB.codeValid && safeK === "email") ? "readonly" : "";
      const el = cp.t==="textarea" ? `<textarea id="${esc(id)}" data-pid="${esc(safeK)}" ${req}>${esc(v)}</textarea>` : cp.t==="select" ? `<select id="${esc(id)}" data-pid="${esc(safeK)}" ${req}><option value="">Selecione</option>${(cp.opcoes||[]).map(o=>`<option ${o===v?"selected":""}>${esc(o)}</option>`).join("")}</select>` : `<input id="${esc(id)}" data-pid="${esc(safeK)}" type="${["email","tel","date","number"].includes(cp.t)?cp.t:"text"}" value="${esc(v)}" ${req} ${ro} ${safeK==="email"?'autocomplete="email"':safeK==="nome"?'autocomplete="name"':""}>`;
      return `<div class="field ${["textarea","endereco"].includes(cp.t)||safeK==="endereco"?"full":""}"><label for="${esc(id)}">${esc(cp.l)}${cp.obrig?" *":' <span class="muted">(opcional)</span>'}</label>${el}</div>`; };
    const codeSection = c.exige_codigo_unico
      ? (PUB.codeValid
          ? `<div class="banner ok" style="margin-top:18px"><span><b>✓ Acesso único validado</b> para <b>${esc(PUB.ident.email||PUB.accessEmail)}</b> (código <code>${esc(PUB.accessCode)}</code>).</span></div>`
          : `<div class="card flat" style="margin-top:18px;border-color:var(--accent)">
               <h3 style="margin-bottom:4px">${ico("lock",15)} Validação de acesso único</h3>
               <p class="xs muted" style="margin-bottom:12px">Informe o seu e-mail e o código único que chegou no seu e-mail (ou abra diretamente pelo botão recebido no e-mail).</p>
               <div class="fgrid">
                 <div class="field"><label for="pubAccEmail">E-mail *</label><input id="pubAccEmail" type="email" required value="${esc(PUB.accessEmail||PUB.ident.email||"")}" placeholder="seu@email.com" autocomplete="email"></div>
                 <div class="field"><label for="pubAccCode">Código único *</label><input id="pubAccCode" type="text" required value="${esc(PUB.accessCode||"")}" placeholder="XXXX-XXXX" style="text-transform:uppercase;font-family:monospace;letter-spacing:.08em"></div>
               </div>
               ${PUB.codeErr?`<div class="small" style="color:var(--crit);margin-top:8px">${esc(PUB.codeErr)}</div>`:""}
             </div>`)
      : "";
    return pubShell(`<div class="card fade-up pub-card"><span class="pill p-acc">${esc(I.tipo||"Diagnóstico")}</span><h1 class="pub-h1">${esc(d.nome)}</h1>
      ${c.descricao?`<p class="pub-desc">${esc(c.descricao)}</p>`:""}
      <div class="pub-chips">${+c.tempo_minutos?chip("clock","Tempo de preenchimento",`cerca de ${+c.tempo_minutos} min`):""}${chip("form","Perguntas",`${nq} pergunta${nq===1?"":"s"}`)}${c.data_inicio||c.data_limite?chip("cal","Período",`${c.data_inicio?fd(c.data_inicio):"já aberto"} até ${c.data_limite?fd(c.data_limite):"sem data limite"}`):""}${chip(ident?"users":"lock","Participação",c.exige_codigo_unico?"Acesso único por e-mail":ident?"Identificada":"Anônima")}</div>
      ${c.objetivo?`<div class="pub-obj"><b class="small">Objetivo do preenchimento</b><p class="small" style="margin-top:4px">${esc(c.objetivo)}</p></div>`:""}
      ${codeSection}
      ${ident?`<h3 style="margin:22px 0 4px">Seus dados</h3><p class="xs muted" style="margin-bottom:12px">Campos com * são obrigatórios.</p><div class="fgrid">${campos.map(inp).join("")}</div>`
       :`<p class="small muted" style="margin-top:18px">${ico("shield",14)} Suas respostas são anônimas: não pedimos nome nem e-mail.</p>`}
      <label class="row nowrap small pub-consent"><input type="checkbox" id="pubConsent" ${PUB.consent?"checked":""}> <span>Li e concordo com o tratamento dos meus dados para ${esc(c.finalidade||"a finalidade deste diagnóstico")}${c.termo?` (termo ${esc(c.termo)})`:""}, conforme a LGPD.</span></label>
      <div class="row between" style="margin-top:18px"><span class="xs muted">Seu progresso fica salvo nesta página enquanto responde.</span><button class="btn primary" data-act="pub-start">Começar ${ico("arrow")}</button></div></div>`);
  }
  const m = motor(I, PUB.resp), qs = qsDe(I), q = m.atual ? qs.find(x=>x.id===m.atual) : null;
  if (!q) return pubShell(`<div class="card fade-up pub-card" style="text-align:center;padding:36px"><h2>Tudo pronto!</h2><p class="small muted" style="margin-top:6px">Você respondeu ${Object.keys(PUB.resp).filter(k=>PUB.resp[k]!=="").length} pergunta(s). Revise ou envie suas respostas.</p>
    <div class="row" style="justify-content:center;margin-top:18px;gap:10px"><button class="btn" data-act="pub-back">${ico("back")} Revisar</button><button class="btn green" data-act="pub-enviar" ${PUB.enviando?"disabled":""}>${PUB.enviando?"Enviando…":"Enviar respostas"} ${ico("check")}</button></div>${PUB.erroEnvio?`<p class="small" style="color:var(--crit);margin-top:12px">${esc(PUB.erroEnvio)}</p>`:""}</div>`);
  const pos = m.path.indexOf(q.id)+1, tot = Math.max(pos, m.visiveis);
  return pubShell(`<div class="pub-card" style="padding:0;background:none;border:0;box-shadow:none"><div class="bar" style="margin-bottom:6px"><i style="width:${(pos-1)/tot*100}%;animation:none;transition:width .35s"></i></div><div class="row between xs muted" style="margin-bottom:14px"><span class="num">Pergunta ${pos} de ${tot} · ${esc(q.secNome)}</span><span>${esc(d.nome)}</span></div>
   <div class="card fade-up" style="padding:26px"><h2 style="margin-bottom:18px">${esc(q.t)}${q.obrig?"":' <span class="xs muted">(opcional)</span>'}</h2>${qInput(q, PUB.resp[q.id] ?? PUB.mem[q.id], "pub", PUB.tmp[q.id])}</div>
   <div class="row between" style="margin-top:14px"><button class="btn" data-act="pub-back">${ico("back")} Anterior</button><button class="btn primary" data-act="pub-next">Próxima ${ico("arrow")}</button></div></div>`);
}
async function pubIniciar(){
  const c = PUB.d.config || {}, ident = (c.identificacao||{}).modo === "identificado";
  if (c.exige_codigo_unico && !PUB.codeValid){
    const eEl = $("#pubAccEmail"), cEl = $("#pubAccCode");
    const em = (eEl ? eEl.value : PUB.accessEmail || "").trim().toLowerCase();
    const cd = (cEl ? cEl.value : PUB.accessCode || "").trim().toUpperCase();
    PUB.accessEmail = em; PUB.accessCode = cd;
    if (!em || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ toast("Informe o e-mail que recebeu o convite", "warn"); if (eEl) eEl.focus(); return; }
    if (!cd){ toast("Informe o código único recebido por e-mail", "warn"); if (cEl) cEl.focus(); return; }
    const val = await pubValidarCodigo(PUB.slug, em, cd);
    if (!val.ok){
      PUB.codeErr = val.message || "E-mail ou código inválido.";
      if (val.reason === "used") PUB.codeUsed = true;
      toast(PUB.codeErr, "err");
      render(true);
      return;
    }
    PUB.codeValid = true; PUB.codeErr = "";
    PUB.ident.email = val.email;
    if (val.nome && !PUB.ident.nome) PUB.ident.nome = val.nome;
    if ($("#pid_email")) $("#pid_email").value = val.email;
    if (val.nome && $("#pid_nome") && !$("#pid_nome").value.trim()) $("#pid_nome").value = val.nome;
  }
  if (ident){
    for (const cp of c.identificacao.campos||[]){ const safeK = String(cp.k||"").replace(/[^a-zA-Z0-9_-]/g, ""); const el = $("#pid_"+safeK); const v = (el ? el.value : PUB.ident[safeK] || "").trim(); PUB.ident[safeK] = v;
      if (cp.obrig && !v){ toast("Preencha: " + cp.l); if (el){ el.classList.add("inv"); el.focus(); } return; }
      if (safeK==="email" && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){ toast("Informe um e-mail válido"); if (el){ el.classList.add("inv"); el.focus(); } return; } }
  }
  if (!$("#pubConsent").checked){ toast("É preciso aceitar o termo para continuar"); return; }
  PUB.consent = true; PUB.etapa = "perguntas"; render();
}
function pubResultado(I, resp){
  const dims = {};
  for (const s of I.secoes){ if (+s.peso === 0) continue; const d = s.dim || s.nome;
    for (const q of s.perguntas){ const v = score2(q, resp[q.id]); if (v != null && !isNaN(v)) (dims[d] = dims[d] || []).push(v); } }
  const L = Object.entries(dims).map(([d, v]) => ({d, pct:Math.round((avg(v)-1)/4*100)}));
  return L.length ? {dims:L, geral:Math.round(avg(L.map(x=>x.pct)))} : null;
}
async function pubEnviar(){
  if (PUB.enviando) return;
  const c = PUB.d.config || {}, ident = (c.identificacao||{}).modo === "identificado" ? PUB.ident : {};
  const resLocal = pubResultado(PUB.I, PUB.resp);
  PUB.enviando = true; PUB.erroEnvio = ""; render(true);
  try {
    if (PUB.d.fonte === "db"){
      const {data, error} = await SB.client.rpc("public_submit", {p_slug:PUB.slug, p_ident:ident, p_respostas:PUB.resp, p_resultado:resLocal, p_consent:c.termo||null, p_ua:navigator.userAgent});
      if (error) throw error;
      PUB.envio = data;
      PUB.res = (data && data.resultado) || resLocal;
      if (data && data.emails) fetch(SB_URL + "/functions/v1/nx-email", {method:"POST", headers:{"Content-Type":"application/json", apikey:SB_KEY}, body:JSON.stringify({response_id:data.id})}).catch(()=>{});
    } else {
      S.respPub = S.respPub || []; S.respPub.unshift({slug:PUB.slug, data:new Date().toISOString(), anon:!Object.keys(ident).length, ident, resp:PUB.resp, res:resLocal});
      const f = S.formularios.find(x=>x.id===PUB.d.ref);
      (S.emailsSim = S.emailsSim || []).unshift({data:new Date().toISOString(), para:"administrador", assunto:"Nova resposta concluída · " + PUB.d.nome}, ...(ident.email ? [{data:new Date().toISOString(), para:ident.email, assunto:"Recebemos suas respostas · " + PUB.d.nome}] : []));
      if (f) logX("Resposta recebida pelo link público","Instrumento",f.nome,"",ident.nome ? ident.nome : "anônima");
      save(); PUB.envio = {local:true, emails:ident.email ? 2 : 1}; PUB.res = resLocal;
    }
    if (c.exige_codigo_unico && PUB.accessEmail && PUB.accessCode){
      await pubConsumirCodigo(PUB.slug, PUB.accessEmail, PUB.accessCode, ident.nome || "");
      PUB.codeUsed = true;
    }
    PUB.etapa = "fim";
  } catch(e){ PUB.erroEnvio = "Não foi possível enviar: " + (e.message || String(e)); }
  PUB.enviando = false; render();
}
function pubFim(){
  const c = PUB.d.config || {}, r = PUB.res, email = PUB.ident && PUB.ident.email;
  const rc = c.result_config || {};
  const msg = (c.mensagem_final || "").trim() || MSG_FINAL_PADRAO;
  const showIdx = rc.mostrar_indice !== false && rc.formato !== "qualitativo";
  const showDims = rc.mostrar_dimensoes !== false && rc.formato !== "resumo" && rc.formato !== "qualitativo";
  return pubShell(`<div class="card fade-up pub-card" style="padding:36px 28px"><div style="text-align:center"><span class="grid h-16 w-16 place-items-center rounded-full bg-success-50 text-success-600" style="margin:0 auto 14px">${ico("check",30)}</span><h2>Diagnóstico concluído</h2>
    <p class="pub-desc" style="margin:10px auto 0;max-width:560px;white-space:pre-line">${esc(msg)}</p>
    ${(c.identificacao||{}).modo==="identificado" && email ? `<p class="xs muted" style="margin-top:10px">Enviamos uma confirmação para ${esc(email)}${c.resultado_email?" com o seu resultado":""}.</p>` : ""}</div>
    ${c.resultado_exibir && r && (showIdx || showDims) ? `<div style="margin-top:24px"><div class="row between"><h3>Seu resultado</h3>${showIdx&&r.geral!=null?`<span class="pill p-acc">Índice geral ${r.geral}</span>`:""}</div>${showDims?(r.dims||[]).map(x=>`<div style="padding:9px 0"><div class="row between small"><b>${esc(x.d)}</b><b class="num">${x.pct}</b></div><div class="bar" style="margin-top:6px"><i style="width:${Math.max(2,x.pct)}%;animation:none;background:${x.pct>=70?"var(--ok)":x.pct>=55?"var(--warn)":"var(--crit)"}"></i></div></div>`).join(""):""}<p class="xs muted" style="margin-top:8px">Escala de 0 a 100. O resultado apoia a conversa de desenvolvimento e não é critério único de decisão.</p></div>` : ""}
    ${PUB.d.fonte!=="db" ? `<p class="xs muted" style="margin-top:18px;text-align:center">Modo demonstração: resposta e e-mails registrados apenas neste navegador.</p>` : ""}
    ${c.exige_codigo_unico ? `<p class="xs muted" style="margin-top:18px;text-align:center">Seu código de acesso único foi utilizado e encerrado com segurança.</p>` : `<div class="row" style="justify-content:center;margin-top:20px"><button class="btn" data-act="pub-novo">Responder novamente</button></div>`}</div>`);
}

/* ---------- estilos ---------- */
(function(){ const st = document.createElement("style"); st.textContent = `
input[type=checkbox]{appearance:none;-webkit-appearance:none;width:18px;height:18px;min-width:18px;border:1.5px solid #d0d5dd;border-radius:5px;background:#fff;display:inline-grid;place-content:center;cursor:pointer;vertical-align:middle;margin:0;transition:background .15s,border-color .15s;padding:0}
input[type=checkbox]:checked{background:#465fff;border-color:#465fff}
input[type=checkbox]:checked::after{content:"";width:9px;height:5px;border:2px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}
input[type=checkbox]:focus-visible{outline:3px solid rgba(70,95,255,.25);outline-offset:1px}
input[type=checkbox]:disabled{opacity:.5;cursor:not-allowed}
html.dark input[type=checkbox]{background:#101828;border-color:#475467} html.dark input[type=checkbox]:checked{background:#465fff;border-color:#465fff}
.sw input[type=checkbox]{position:absolute;opacity:0;width:0;height:0;min-width:0;border:0}
.seg{display:inline-flex;gap:4px;padding:4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--line)}
.seg button{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:9px;font-size:13px;font-weight:500;color:var(--muted);background:transparent;border:0;cursor:pointer}
.seg button.on{background:#fff;color:#465fff;box-shadow:0 1px 3px rgba(16,24,40,.12)} html.dark .seg button.on{background:#1d2939;color:#9cb9ff}
.seg button:disabled{cursor:not-allowed;opacity:.7}
.cfg-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}
@media(max-width:1100px){.cfg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.cfg-grid{grid-template-columns:1fr}}
.cfg-title-in{width:100%;max-width:720px;font-size:20px;font-weight:700;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:10px;padding:4px 8px;margin-left:-8px;transition:border-color .15s,background .15s}
.cfg-title-in:hover{border-color:var(--line)}
.cfg-title-in:focus{outline:none;border-color:#465fff;background:var(--surface,#fff);box-shadow:0 0 0 3px rgba(70,95,255,.12)}
.cfg-desc-in{width:100%;max-width:780px;font-size:13.5px;line-height:1.45;color:var(--ink-2,#475467);background:transparent;border:1px solid transparent;border-radius:10px;padding:5px 8px;margin:2px 0 0 -8px;min-height:42px;resize:vertical;transition:border-color .15s,background .15s}
.cfg-desc-in:hover{border-color:var(--line)}
.cfg-desc-in:focus{outline:none;border-color:#465fff;background:var(--surface,#fff);box-shadow:0 0 0 3px rgba(70,95,255,.12)}
.cfg-stp{display:inline-flex;align-items:center;gap:5px}
.cfg-stp button{width:30px;height:32px;border-radius:8px;border:1px solid var(--line);background:var(--surface);font-size:16px;line-height:1;cursor:pointer;color:var(--ink)}
.cfg-stp button:hover:not(:disabled){border-color:#465fff;color:#465fff}
.cfg-stp input{width:56px!important;height:32px!important;padding:0 6px!important;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}
.cfg-dates{display:flex;flex-direction:column;gap:5px}
.cfg-date-row{display:flex;align-items:center;gap:6px}
.cfg-date-row span{width:26px;flex:none}
.cfg-date-row input[type=date]{height:32px!important;padding:0 8px!important;font-size:12.5px;flex:1;min-width:0}
.cfg-pencil{padding:4px 6px!important;min-height:0!important;height:26px!important;color:var(--muted)}
.cfg-pencil:hover{color:#465fff}
.cfg-obj{margin-top:12px;padding:12px 14px;border-radius:12px;background:var(--surface-2)}
.stepper{display:inline-flex;align-items:center;gap:6px}
.stepper button{width:38px;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:18px;line-height:1;cursor:pointer;color:var(--ink)}
.stepper button:hover{border-color:#465fff;color:#465fff}
.stepper input{width:84px!important;text-align:center;font-variant-numeric:tabular-nums}
input.inv,select.inv,textarea.inv{border-color:#f04438!important;box-shadow:0 0 0 3px rgba(240,68,56,.12)!important}
body.pubmode>*:not(#pubView):not(#modalBg):not(#toast):not(script):not(style){display:none!important}
body:not(.pubmode) #pubView{display:none}
#pubView{min-height:100vh;background:var(--bg,#f9fafb)}
.pub-wrap{max-width:760px;margin:0 auto;padding:20px 16px 40px}
.pub-top{display:flex;align-items:center;justify-content:space-between;padding:6px 2px 18px}
.pub-logo{height:44px;max-width:180px;object-fit:contain}
.pub-mono{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#465fff;color:#fff;font-weight:700}
.pub-card{padding:28px}
.pub-h1{font-size:26px;line-height:1.25;font-weight:700;margin:12px 0 8px;color:var(--ink)}
.pub-desc{font-size:15px;line-height:1.6;color:var(--ink-2,#475467);white-space:pre-line}
.pub-chips{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:18px}
.pub-chip{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--line);border-radius:12px;color:#465fff}
.pub-chip b{color:var(--ink)}
.pub-obj{margin-top:16px;padding:14px 16px;border-radius:12px;background:#ecf3ff;color:#1d2939} html.dark .pub-obj{background:rgba(70,95,255,.12);color:inherit}
.pub-consent{gap:10px;margin-top:18px;padding:14px;border:1px solid var(--line);border-radius:12px;align-items:flex-start}
.pub-foot{text-align:center;margin-top:22px}
`; document.head.appendChild(st); })();
