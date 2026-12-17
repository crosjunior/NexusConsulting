/* ================= JORNADAS DE DIAGNÓSTICO =================
   Cliente → Público → Trilha → Comunicação → Revisar e enviar.
   Tudo gravado em tabelas próprias (journeys, journey_steps, journey_people, journey_invites, journey_pdis);
   convites, próxima etapa, lembretes, confirmações e devolutivas são automáticos no servidor.
*/
const JN = {lista:null, carregandoLista:false, painel:{}, carregando:{}, erro:"", filtro:{q:"", st:""}, wiz:null, pub:null, meu:null};
const JN_FINS = [["diagnostico","Diagnóstico"],["desempenho","Desempenho"],["potencial","Potencial"],["comportamento","Comportamental"],["cultura","Cultura"],["softskills","Soft skills"],["outro","Outro"]];
const jnFin = k => (JN_FINS.find(x=>x[0]===k)||["",k])[1];
const jnOk = () => typeof SB!=="undefined" && SB.ok && SB.client;
const jnAppUrl = () => /^https:/.test(location.origin) ? location.origin : "https://rh.carlossilvajr.com.br";
function jnProcessarFila(){ try { fetch(SB_URL + "/functions/v1/nx-jornada", {method:"POST", headers:{"Content-Type":"application/json", apikey:SB_KEY}, body:"{}"}).catch(()=>{}); } catch(e){} }
async function jnRpc(nome, args){ const {data, error} = await SB.client.rpc(nome, args||{}); if (error) throw error; return data; }
const jnPct = v => v==null || isNaN(v) ? "—" : Math.round(+v) + "%";
const jnCor = v => v==null ? "var(--line)" : v < 50 ? "var(--crit)" : v < 75 ? "var(--warn)" : "var(--ok)";

/* ---------- 9 Box ---------- */
const NB_NOMES = {"1-1":"Insuficiente","1-2":"Eficaz","1-3":"Especialista","2-1":"Questionável","2-2":"Mantenedor","2-3":"Forte desempenho","3-1":"Enigma","3-2":"Forte potencial","3-3":"Talento (estrela)"};
const nbNivel = v => v==null ? null : v < 50 ? 1 : v < 75 ? 2 : 3;
function jnNineSugerido(pes, etapas){
  const res = f => pes.convites.filter(c => c.status==="respondido" && c.resultado && c.resultado.geral!=null && f(etapas.find(e=>e.id===c.step_id)||{})).map(c => +c.resultado.geral);
  const med = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : null;
  const pot = med(res(e => e.finalidade==="potencial"));
  let des = med(res(e => e.finalidade==="desempenho"));
  if (des==null) des = med(res(e => e.finalidade!=="potencial"));
  const d = nbNivel(des), p = nbNivel(pot);
  return {desempenho:d, potencial:p, des_pct:des, pot_pct:pot, quadrante: d && p ? NB_NOMES[p+"-"+d] : null};
}

/* ---------- PDI sugerido (modelo 70-20-10) ---------- */
function jnDims(pes){
  const m = {};
  pes.convites.forEach(c => { if (c.resultado && Array.isArray(c.resultado.dims)) c.resultado.dims.forEach(d => { if (d.pct!=null){ (m[d.d] = m[d.d] || []).push(+d.pct); } }); });
  return Object.entries(m).map(([d,v]) => ({d, pct:v.reduce((a,b)=>a+b,0)/v.length})).sort((a,b)=>a.pct-b.pct);
}
function jnPdiSugerido(pes, etapas){
  const dims = jnDims(pes), fracos = dims.slice(0,3), fortes = dims.slice(-2).reverse();
  const nb = jnNineSugerido(pes, etapas);
  const hoje = new Date(); const em = d => { const x = new Date(hoje); x.setDate(x.getDate()+d); return x.toISOString().slice(0,10); };
  const acoes = [];
  fracos.forEach((f,i) => {
    acoes.push({id:"a"+i+"x", competencia:f.d, tipo:"Experiência (70%)", acao:`Assumir uma entrega prática que desenvolva ${f.d}, com meta e prazo combinados com o gestor`, prazo:em(60), status:"a_fazer", progresso:0});
    acoes.push({id:"a"+i+"r", competencia:f.d, tipo:"Relacionamento (20%)", acao:`Conversas de feedback quinzenais com o gestor ou um mentor sobre ${f.d}`, prazo:em(45), status:"a_fazer", progresso:0});
    acoes.push({id:"a"+i+"f", competencia:f.d, tipo:"Formação (10%)", acao:`Curso, leitura ou workshop sobre ${f.d} e compartilhar 3 aprendizados com a equipe`, prazo:em(30), status:"a_fazer", progresso:0});
  });
  const resumo = (fortes.length ? `Pontos fortes: ${fortes.map(x=>x.d).join(", ")}. ` : "")
    + (fracos.length ? `Prioridades de desenvolvimento: ${fracos.map(x=>x.d).join(", ")}. ` : "")
    + (nb.quadrante ? `Posição no 9 Box: ${nb.quadrante}.` : "");
  return {resumo:resumo.trim(), ninebox:nb, acoes};
}

/* ---------- lista de jornadas ---------- */
async function jnCarregarLista(){
  if (!jnOk() || JN.carregandoLista) return;
  JN.carregandoLista = true;
  try { JN.lista = await jnRpc("nx_jornada_lista"); JN.erro = ""; } catch(e){ JN.erro = e.message || String(e); JN.lista = JN.lista || []; }
  JN.carregandoLista = false; if (/^jornada/.test(rota())) render(true);
}
function vJornadas(){
  const h = head("Diagnósticos","Jornadas","Programas de diagnóstico por empresa: público, trilha de etapas, convites automáticos, resultados, 9 Box e PDI.",
    `<button class="btn primary" data-act="jn-nova">${ico("plus")} Nova jornada</button>`);
  if (!jnOk()) return h + `<div class="empty">As jornadas ficam na base de dados. Entre com a sua conta para criar e acompanhar jornadas.</div>`;
  if (JN.lista == null){ jnCarregarLista(); return h + `<div class="empty">Carregando jornadas…</div>`; }
  const L0 = JN.lista.filter(j => !S.clienteSel || j.client_ref === S.clienteSel);
  const q = JN.filtro.q.toLowerCase(), L = L0.filter(j => (!q || (j.nome+" "+(j.client_nome||"")).toLowerCase().includes(q)) && (!JN.filtro.st || j.status===JN.filtro.st));
  const soma = k => L0.reduce((a,j)=>a+(+j[k]||0),0);
  const kp = `<div class="grid g4" style="margin-bottom:16px">${kpi("Jornadas ativas", L0.filter(j=>j.status==="ativa").length, L0.length+" no total","route")}${kpi("Pessoas convidadas", soma("pessoas"), "em todas as jornadas","users")}${kpi("Taxa de resposta", soma("convites") ? Math.round(soma("respostas")/soma("convites")*100)+"%" : "—", soma("respostas")+" de "+soma("convites")+" convites","chart","g")}${kpi("PDIs publicados", soma("pdis"), "devolutivas enviadas","target")}</div>`;
  const fil = `<div class="row" style="gap:8px;margin-bottom:12px;flex-wrap:wrap"><input type="search" id="jnQ" placeholder="Buscar jornada ou cliente" value="${esc(JN.filtro.q)}" style="max-width:280px"><select id="jnSt" style="width:auto"><option value="">Todos os status</option>${[["rascunho","Rascunho"],["ativa","Ativa"],["encerrada","Encerrada"]].map(([k,l])=>`<option value="${k}" ${JN.filtro.st===k?"selected":""}>${l}</option>`).join("")}</select></div>`;
  const linhas = L.map(j => { const tx = j.convites ? Math.round(j.respostas/j.convites*100) : 0;
    return `<tr class="click" data-act="go" data-r="jornada-${j.id}"><td><b>${esc(j.nome)}</b><div class="xs muted">${esc(j.client_nome||"Sem cliente")} · ${fd(j.created_at)}</div></td>
      <td>${jnStPill(j.status)}</td><td class="r num">${j.pessoas}</td><td class="r num">${j.etapas}</td>
      <td style="min-width:140px"><div class="row nowrap" style="gap:8px"><div class="bar" style="flex:1"><i style="width:${tx}%;background:${jnCor(tx)}"></i></div><span class="xs num">${tx}%</span></div></td>
      <td class="r num">${j.pdis}</td><td>${ico("arrow")}</td></tr>`; });
  const vazio = `Nenhuma jornada ainda. Clique em <b>+ Nova jornada</b> — em 5 passos você define o cliente, o público, a trilha e envia os convites.`;
  return h + kp + fil + (JN.erro?`<div class="banner warn" style="margin-bottom:10px"><span>${esc(JN.erro)}</span></div>`:"") + tbl(["Jornada","Status",">Pessoas",">Etapas","Respostas",">PDIs",""], linhas, {empty:vazio});
}
const jnStPill = st => `<span class="pill ${st==="ativa"?"p-ok":st==="encerrada"?"p-mut":"p-warn"}">${st==="ativa"?"Ativa":st==="encerrada"?"Encerrada":"Rascunho"}</span>`;
document.addEventListener("input", e => { if (e.target && e.target.id==="jnQ"){ JN.filtro.q = e.target.value; const p = e.target.selectionStart; render(true); const n = $("#jnQ"); if (n){ n.focus(); try{ n.setSelectionRange(p,p); }catch(_){} } } });
document.addEventListener("change", e => { if (e.target && e.target.id==="jnSt"){ JN.filtro.st = e.target.value; render(true); } });

/* ---------- assistente (5 passos) ---------- */
const JN_PASSOS = ["Cliente","Público","Trilha","Comunicação","Revisar"];
function jnNova(){
  JN.wiz = {passo:0, cliente:S.clienteSel||"", nome:"", texto:"", pessoas:[], erros:[], etapas:[], cfg:{mensagem:"", lembretes_auto:true, lembrete_dias:3, max_lembretes:2}};
  jnWizRender();
}
function jnPubs(){ return FORMS_NATIVOS.filter(isPub).concat(S.formularios.filter(isPub)); }
function jnParsePessoas(txt){
  const out = [], erros = [], vistos = new Set();
  String(txt||"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach((l, i) => {
    const c = l.split(/[;\t]|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.trim().replace(/^"|"$/g,""));
    if (i===0 && /e-?mail/i.test(l) && !/@/.test(l)) return;   // cabeçalho
    const email = (c.find(x=>/@/.test(x))||"").toLowerCase();
    const gest = c.filter(x=>/@/.test(x)).map(x=>x.toLowerCase())[1] || "";
    const sem = c.filter(x=>!/@/.test(x));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ erros.push(`Linha ${i+1}: e-mail inválido`); return; }
    if (vistos.has(email)){ erros.push(`Linha ${i+1}: ${email} repetido`); return; }
    vistos.add(email);
    out.push({nome:sem[0] || email.split("@")[0], email, setor:sem[1]||"", cargo:sem[2]||"", gestor_nome:sem[3]||"", gestor_email:gest});
  });
  return {pessoas:out, erros};
}
function jnWizPasso(){
  const W = JN.wiz, p = W.passo;
  if (p===0) return `<div class="stack" style="gap:14px">
    <div class="field"><label for="jwNome">Nome da jornada</label><input id="jwNome" value="${esc(W.nome)}" placeholder="Ex.: Programa de Desenvolvimento de Líderes 2027"></div>
    <div class="field"><label for="jwCli">Empresa cliente</label><select id="jwCli"><option value="">Selecione</option>${S.clientes.map(c=>`<option value="${c.id}" ${W.cliente===c.id?"selected":""}>${esc(c.fantasia)}</option>`).join("")}</select><span class="xs muted">Não está na lista? Cadastre em Comercial › Clientes.</span></div></div>`;
  if (p===1){
    const col = W.cliente ? S.colaboradores.filter(x=>x.cliente===W.cliente && x.email && x.status!=="Inativo").length : 0;
    return `<div class="stack" style="gap:12px">
      <p class="small muted">Cole a lista (uma pessoa por linha) ou importe uma planilha CSV. Formato: <b>Nome; e-mail; setor; cargo; nome do gestor; e-mail do gestor</b> — só o e-mail é obrigatório.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn sm" style="cursor:pointer">${ico("file")} Importar CSV<input type="file" id="jwCsv" accept=".csv,.txt" hidden></label>
      ${col?`<button class="btn sm" data-act="jw-colab">${ico("users")} Usar colaboradores do cliente (${col})</button>`:""}<button class="btn sm ghost" data-act="jw-modelo">${ico("copy")} Copiar modelo</button></div>
      <textarea id="jwTxt" style="min-height:200px;font-family:ui-monospace,monospace;font-size:13px" placeholder="Ana Souza; ana@empresa.com; Comercial; Vendedora; Carlos Lima; carlos@empresa.com">${esc(W.texto)}</textarea>
      <div id="jwPrev" class="small">${jnPrevHtml()}</div></div>`;
  }
  if (p===2){
    const pubs = jnPubs();
    return `<div class="stack" style="gap:12px"><p class="small muted">Monte a sequência de diagnósticos. Em cada etapa, escolha se a próxima é enviada <b>automaticamente</b> quando a pessoa concluir a anterior, ou só quando você <b>liberar</b>.</p>
      ${W.etapas.map((e,i)=>`<div class="card flat"><div class="row between nowrap" style="gap:8px"><b class="small">${i+1}. ${esc(e.titulo)}</b><span class="row nowrap" style="gap:4px"><button class="btn icon ghost sm" data-act="jw-mover" data-i="${i}" data-d="-1" ${i?"":"disabled"} aria-label="Subir">↑</button><button class="btn icon ghost sm" data-act="jw-mover" data-i="${i}" data-d="1" ${i<W.etapas.length-1?"":"disabled"} aria-label="Descer">↓</button><button class="btn icon ghost sm" data-act="jw-rem" data-i="${i}" aria-label="Remover">✕</button></span></div>
        <div class="grid g3" style="gap:8px;margin-top:8px"><label class="xs">Finalidade<select data-jwe="${i}" data-k="finalidade">${JN_FINS.map(([k,l])=>`<option value="${k}" ${e.finalidade===k?"selected":""}>${l}</option>`).join("")}</select></label>
        <label class="xs">Envio${i?"":" (1ª etapa vai ao iniciar)"}<select data-jwe="${i}" data-k="disparo" ${i?"":"disabled"}><option value="auto" ${e.disparo==="auto"?"selected":""}>Automático ao concluir a anterior</option><option value="manual" ${e.disparo==="manual"?"selected":""}>Quando eu liberar</option></select></label>
        <label class="xs">Prazo (dias)<input type="number" min="1" max="180" data-jwe="${i}" data-k="prazo_dias" value="${e.prazo_dias}"></label></div></div>`).join("") || '<div class="empty">Nenhuma etapa ainda.</div>'}
      ${pubs.length ? `<div class="row nowrap" style="gap:8px"><select id="jwAdd"><option value="">+ Adicionar diagnóstico publicado…</option>${pubs.map(f=>`<option value="${f.id}">${esc(f.nome)}</option>`).join("")}</select></div>` : `<div class="banner warn"><span>Nenhum diagnóstico publicado. Crie ou importe em <b>Novo diagnóstico</b> e publique.</span></div>`}
      <p class="xs muted">Dica: para montar o 9 Box automaticamente, inclua uma etapa com finalidade <b>Desempenho</b> e outra com finalidade <b>Potencial</b>.</p></div>`;
  }
  if (p===3) return `<div class="stack" style="gap:14px">
    <div class="field"><label for="jwMsg">Mensagem do convite (opcional)</label><textarea id="jwMsg" placeholder="Ex.: Este programa faz parte do nosso plano de desenvolvimento de lideranças. Suas respostas são confidenciais.">${esc(W.cfg.mensagem)}</textarea></div>
    <label class="row" style="gap:8px"><input type="checkbox" id="jwLemb" ${W.cfg.lembretes_auto?"checked":""}> <span class="small">Enviar lembretes automáticos para quem não respondeu</span></label>
    <div class="grid g2" style="gap:10px"><label class="xs">Intervalo entre lembretes (dias)<input type="number" id="jwDias" min="1" max="30" value="${W.cfg.lembrete_dias}"></label><label class="xs">Máximo de lembretes por etapa<input type="number" id="jwMax" min="0" max="5" value="${W.cfg.max_lembretes}"></label></div>
    <p class="xs muted">Cada pessoa recebe um link pessoal, um e-mail de confirmação ao concluir e, quando houver, a próxima etapa automaticamente.</p></div>`;
  return `<div class="stack" style="gap:10px">
    <div class="card flat"><b class="small">${esc(W.nome||"(sem nome)")}</b><div class="xs muted">${esc(W.cliente?cliNome(W.cliente):"Sem cliente")}</div></div>
    <div class="grid g3">${kpi("Pessoas", W.pessoas.length, W.erros.length? W.erros.length+" linha(s) ignorada(s)":"prontas para convite","users")}${kpi("Etapas", W.etapas.length, W.etapas.filter(e=>e.disparo==="auto").length+" automáticas","route")}${kpi("Lembretes", W.cfg.lembretes_auto?W.cfg.max_lembretes:0, W.cfg.lembretes_auto?"a cada "+W.cfg.lembrete_dias+" dia(s)":"desligados","bell")}</div>
    <div class="card flat"><b class="small">Trilha</b>${W.etapas.map((e,i)=>`<div class="xs" style="padding:4px 0">${i+1}. ${esc(e.titulo)} · ${jnFin(e.finalidade)} · ${i?(e.disparo==="auto"?"envio automático":"liberação manual"):"enviada ao iniciar"} · prazo ${e.prazo_dias} dias</div>`).join("")}</div></div>`;
}
function jnPrevHtml(){
  const W = JN.wiz; if (!W) return "";
  return `<b>${W.pessoas.length}</b> pessoa(s) válida(s)${W.erros.length?` · <span style="color:var(--warn)">${W.erros.length} linha(s) com problema</span><div class="xs muted">${esc(W.erros.slice(0,4).join(" · "))}${W.erros.length>4?" …":""}</div>`:""}`;
}
function jnWizRender(){
  const W = JN.wiz, p = W.passo;
  const barra = `<div class="row nowrap" style="gap:6px;margin:12px 0 16px">${JN_PASSOS.map((n,i)=>`<div style="flex:1"><div style="height:4px;border-radius:4px;background:${i<=p?"var(--accent)":"var(--line)"}"></div><div class="xs ${i===p?"b":"muted"}" style="margin-top:6px">${i+1}. ${n}</div></div>`).join("")}</div>`;
  const nav = `<div class="row between" style="margin-top:18px">${p?`<button class="btn" data-act="jw-ant">${ico("back",16)} Voltar</button>`:"<span></span>"}<span class="row" style="gap:8px">${p===4?`<button class="btn" data-act="jw-salvar" data-v="0">Salvar rascunho</button><button class="btn primary" data-act="jw-salvar" data-v="1">${ico("send")} Salvar e enviar convites</button>`:`<button class="btn primary" data-act="jw-prox">Continuar ${ico("arrow",16)}</button>`}</span></div>`;
  UX.next = {restorable:false, drawer:true, replace:true};
  modal(uxCabecalho("Nova jornada", "Passo "+(p+1)+" de 5 · "+JN_PASSOS[p]) + barra + `<div id="jwBody">${jnWizPasso()}</div>` + nav, true);
}
function jnWizColetar(){
  const W = JN.wiz; if (!W) return;
  const v = id => { const e = $("#"+id); return e ? e.value : null; };
  if (W.passo===0){ W.nome = (v("jwNome")||"").trim(); W.cliente = v("jwCli")||""; }
  if (W.passo===1){ W.texto = v("jwTxt")||""; const r = jnParsePessoas(W.texto); W.pessoas = r.pessoas; W.erros = r.erros; }
  if (W.passo===2) document.querySelectorAll("[data-jwe]").forEach(el => { const e = W.etapas[+el.dataset.jwe]; if (e) e[el.dataset.k] = el.dataset.k==="prazo_dias" ? Math.max(1, Math.min(180, +el.value||7)) : el.value; });
  if (W.passo===3){ W.cfg.mensagem = v("jwMsg")||""; W.cfg.lembretes_auto = !!($("#jwLemb")||{}).checked; W.cfg.lembrete_dias = Math.max(1, +v("jwDias")||3); W.cfg.max_lembretes = Math.max(0, Math.min(5, +v("jwMax")||0)); }
}
function jnWizValida(){
  const W = JN.wiz;
  if (W.passo===0 && !W.nome){ toast("Dê um nome à jornada"); return false; }
  if (W.passo===1 && !W.pessoas.length){ toast("Inclua pelo menos uma pessoa com e-mail válido"); return false; }
  if (W.passo===2 && !W.etapas.length){ toast("Adicione pelo menos um diagnóstico à trilha"); return false; }
  return true;
}
document.addEventListener("input", e => { if (e.target && e.target.id==="jwTxt" && JN.wiz){ const r = jnParsePessoas(e.target.value); JN.wiz.texto = e.target.value; JN.wiz.pessoas = r.pessoas; JN.wiz.erros = r.erros; const pv = $("#jwPrev"); if (pv) pv.innerHTML = jnPrevHtml(); } });
document.addEventListener("change", async e => {
  const t = e.target; if (!t || !JN.wiz) return;
  if (t.id==="jwCsv" && t.files && t.files[0]){ const txt = await t.files[0].text(); const a = $("#jwTxt"); a.value = (a.value.trim() ? a.value.trim()+"\n" : "") + txt; a.dispatchEvent(new Event("input", {bubbles:true})); }
  if (t.id==="jwAdd" && t.value){ jnWizColetar(); const f = formById(t.value); JN.wiz.etapas.push({ref:f.id, titulo:f.nome, finalidade:/potencial/i.test(f.nome)?"potencial":/desempenho|avalia/i.test(f.nome)?"desempenho":/cultura|clima/i.test(f.nome)?"cultura":/disc|comport/i.test(f.nome)?"comportamento":"diagnostico", disparo:"auto", prazo_dias:7}); jnWizRender(); }
});
async function jnWizSalvar(enviar, btn){
  const W = JN.wiz; if (!jnOk()){ toast("Entre com sua conta para salvar jornadas"); return; }
  btn.disabled = true; const txt = btn.innerHTML; btn.innerHTML = "Salvando…";
  try {
    const tenant = SB.ctx && SB.ctx.tenant_id;
    // 1) garante link público de cada diagnóstico
    for (const e of W.etapas){ const f = formById(e.ref); if (!f.link || !f.link.slug || !f.link.db) await linkGerar(f); e.slug = f.link && f.link.slug; if (!e.slug) throw new Error("Não foi possível publicar o link de "+f.nome); }
    const cfg = {...W.cfg, app_url:jnAppUrl()};
    const {data:j, error:e1} = await SB.client.from("journeys").insert({tenant_id:tenant, nome:W.nome, client_ref:W.cliente||null, client_nome:W.cliente?cliNome(W.cliente):null, config:cfg}).select().single();
    if (e1) throw e1;
    const {error:e2} = await SB.client.from("journey_steps").insert(W.etapas.map((e,i)=>({tenant_id:tenant, journey_id:j.id, ordem:i+1, titulo:e.titulo, link_slug:e.slug, instrument_ref:e.ref, finalidade:e.finalidade, disparo:i?e.disparo:"auto", prazo_dias:e.prazo_dias})));
    if (e2) throw e2;
    for (let i = 0; i < W.pessoas.length; i += 500){
      const lote = W.pessoas.slice(i, i+500).map(p => ({tenant_id:tenant, journey_id:j.id, nome:p.nome, email:p.email, setor:p.setor||null, cargo:p.cargo||null, gestor_nome:p.gestor_nome||null, gestor_email:p.gestor_email||null}));
      const {error} = await SB.client.from("journey_people").upsert(lote, {onConflict:"journey_id,email"}); if (error) throw error;
    }
    let n = 0;
    if (enviar){ n = await jnRpc("nx_jornada_iniciar", {p_journey:j.id, p_app_url:jnAppUrl()}); jnProcessarFila(); }
    logA(enviar?"Criou e iniciou jornada":"Criou jornada (rascunho)", W.nome, `${W.pessoas.length} pessoa(s), ${W.etapas.length} etapa(s)`); save();
    JN.wiz = null; JN.lista = null; closeModal();
    toast(enviar ? `Jornada iniciada — ${n} convite(s) na fila de envio` : "Jornada salva como rascunho");
    go("jornada-"+j.id);
  } catch(e){ toast("Não foi possível salvar: "+(e.message||e)); btn.disabled = false; btn.innerHTML = txt; }
}

/* ---------- painel de uma jornada ---------- */
async function jnCarregarPainel(id, silencioso){
  if (!jnOk() || JN.carregando[id]) return;
  JN.carregando[id] = true;
  try { JN.painel[id] = await jnRpc("nx_jornada_painel", {p_journey:id}); JN.erro = ""; } catch(e){ JN.erro = e.message||String(e); if (!silencioso) toast(JN.erro); }
  JN.carregando[id] = false; if (rota()==="jornada-"+id) render(true);
}
function jnStatusPessoa(p, etapas){
  const resp = p.convites.filter(c=>c.status==="respondido").length;
  if (p.pdi && p.pdi.status==="publicado") return ["PDI publicado","p-ok"];
  if (p.pdi) return ["PDI em rascunho","p-acc"];
  if (resp && resp >= etapas.length) return ["Concluiu a trilha","p-g"];
  if (resp) return [`${resp}/${etapas.length} etapas`,"p-warn"];
  if (p.convites.some(c=>c.status==="enviado")) return ["Convidado","p-mut"];
  return ["Aguardando envio","p-mut"];
}
function vJornada(id){
  if (!jnOk()) return head("Jornadas","Jornada","") + `<div class="empty">Entre com a sua conta para ver esta jornada.</div>`;
  const D = JN.painel[id];
  if (!D){ jnCarregarPainel(id); return `<div class="crumbs" style="margin-bottom:8px"><a href="#jornadas">Jornadas</a></div><div class="empty">Carregando jornada…</div>`; }
  const j = D.jornada, E = D.etapas, P = D.pessoas;
  const conv = E.reduce((a,e)=>a+(+e.enviados||0),0), resp = E.reduce((a,e)=>a+(+e.respondidos||0),0);
  const concluiram = P.filter(p => p.convites.filter(c=>c.status==="respondido").length >= E.length && E.length).length;
  const pdisPub = P.filter(p=>p.pdi && p.pdi.status==="publicado").length, pdisRasc = P.filter(p=>p.pdi && p.pdi.status!=="publicado").length;
  const semPdi = P.filter(p => !p.pdi && p.convites.some(c=>c.status==="respondido")).length;
  const acoes = j.status==="rascunho"
    ? `<button class="btn primary" data-act="jn-iniciar" data-id="${id}">${ico("send")} Enviar convites</button>`
    : `<button class="btn" data-act="jn-lembrar" data-id="${id}">${ico("bell")} Lembrar pendentes</button>`;
  const h = head(esc(j.client_nome||"Sem cliente"), esc(j.nome), `${jnStPill(j.status)} · criada em ${fd(j.created_at)}`,
      `${acoes}<button class="btn" data-act="jn-add-pessoas" data-id="${id}">${ico("users")} Adicionar pessoas</button><button class="btn ghost" data-act="jn-atualizar" data-id="${id}" aria-label="Atualizar">${ico("pulse")}</button>`);
  const fila = D.emails && (D.emails.pendentes || D.emails.erros) ? `<div class="banner ${D.emails.erros?"warn":"info"}" style="margin-bottom:12px"><span>${D.emails.pendentes?`${D.emails.pendentes} e-mail(s) na fila de envio. `:""}${D.emails.erros?`${D.emails.erros} e-mail(s) com erro nos últimos 7 dias — confira os endereços.`:""}</span></div>` : "";
  const kp = `<div class="grid g4" style="margin-bottom:16px">${kpi("Pessoas", P.length, P.filter(p=>p.gestor_email).length+" com gestor informado","users")}${kpi("Respostas", conv?Math.round(resp/conv*100)+"%":"—", resp+" de "+conv+" convites","chart", conv && resp/conv>=.7?"g":"warn")}${kpi("Concluíram a trilha", concluiram, P.length?Math.round(concluiram/P.length*100)+"% do público":"","check","g")}${kpi("PDIs publicados", pdisPub, pdisRasc?pdisRasc+" em rascunho":"devolutivas enviadas","target")}</div>`;
  const trilha = `<div class="card" style="margin-bottom:16px"><div class="row between"><h3>Trilha</h3><span class="xs muted">${E.length} etapa(s)</span></div><div class="grid g3" style="margin-top:12px">${E.map((e,i)=>{ const tx = e.enviados?Math.round(e.respondidos/e.enviados*100):0;
      return `<div class="card flat"><div class="row between nowrap"><b class="small">${i+1}. ${esc(e.titulo)}</b><span class="pill p-mut">${jnFin(e.finalidade)}</span></div>
        <div class="xs muted" style="margin:6px 0">${i?(e.disparo==="auto"?"Envio automático ao concluir a anterior":"Liberação manual"):"Primeira etapa"} · prazo ${e.prazo_dias} dias</div>
        <div class="row nowrap" style="gap:8px"><div class="bar" style="flex:1"><i style="width:${tx}%;background:${jnCor(tx)}"></i></div><span class="xs num">${e.respondidos}/${e.enviados}</span></div>
        ${j.status==="ativa" && i && !e.liberada?`<button class="btn sm primary" style="margin-top:10px" data-act="jn-liberar" data-id="${e.id}" data-j="${id}">${ico("send")} Liberar esta etapa</button>`:""}</div>`; }).join("")}</div></div>`;
  // 9 Box consolidado
  const nb = {}; P.forEach(p => { const n = p.pdi && p.pdi.ninebox && p.pdi.ninebox.potencial ? p.pdi.ninebox : jnNineSugerido(p, E); if (n.potencial && n.desempenho){ const k = n.potencial+"-"+n.desempenho; (nb[k] = nb[k] || []).push(p); } });
  const temNb = Object.keys(nb).length;
  const nine = `<div class="card" style="margin-bottom:16px"><div class="row between"><h3>9 Box</h3><span class="xs muted">desempenho × potencial · ${temNb?"calculado pelos resultados":"precisa de etapas de Desempenho e Potencial respondidas"}</span></div>
    <div style="display:grid;grid-template-columns:28px repeat(3,1fr);gap:6px;margin-top:12px">${[3,2,1].map(pt => `<div class="xs muted" style="writing-mode:vertical-rl;transform:rotate(180deg);text-align:center">${["","Baixo","Médio","Alto"][pt]}</div>` + [1,2,3].map(ds => { const L = nb[pt+"-"+ds]||[]; return `<div class="card flat" style="padding:8px;min-height:64px;background:${pt+ds>=5?"var(--ok-soft)":pt+ds<=3?"var(--crit-soft)":"var(--surface-2)"}"><div class="xs b">${NB_NOMES[pt+"-"+ds]}</div><div class="xs muted">${L.length} pessoa(s)</div><div class="xs" style="margin-top:4px">${L.slice(0,3).map(p=>`<a href="#" data-act="jn-pessoa" data-id="${p.id}" data-j="${id}">${esc(p.nome.split(" ")[0])}</a>`).join(", ")}${L.length>3?" …":""}</div></div>`; }).join("")).join("")}
    <div></div>${["Baixo","Médio","Alto"].map(x=>`<div class="xs muted" style="text-align:center">${x} desempenho</div>`).join("")}</div></div>`;
  // pessoas
  const q = (JN.filtro.pq||"").toLowerCase();
  const PL = P.filter(p => !q || (p.nome+" "+p.email+" "+(p.setor||"")).toLowerCase().includes(q));
  const linhas = PL.slice(0, 500).map(p => { const st = jnStatusPessoa(p, E);
    return `<tr><td><b class="small">${esc(p.nome)}</b><div class="xs muted">${esc(p.email)}${p.setor?" · "+esc(p.setor):""}</div></td>
      <td>${E.map(e => { const c = p.convites.find(x=>x.step_id===e.id); const r = c && c.resultado && c.resultado.geral;
        return c && c.status==="respondido" ? `<span class="pill p-ok" title="${esc(e.titulo)}">✓ ${r!=null?jnPct(r):""}</span>` : c && c.status==="enviado" ? `<span class="pill p-warn" title="${esc(e.titulo)} · ${c.lembretes} lembrete(s)">✉</span>` : `<span class="pill p-mut" title="${esc(e.titulo)}">—</span>`; }).join(" ")}</td>
      <td><span class="pill ${st[1]}">${st[0]}</span></td>
      <td class="r"><button class="btn sm" data-act="jn-pessoa" data-id="${p.id}" data-j="${id}">Resultados e PDI</button></td></tr>`; });
  const lote = semPdi || pdisRasc ? `<div class="row" style="gap:8px;flex-wrap:wrap">${semPdi?`<button class="btn sm primary" data-act="jn-gerar-pdis" data-id="${id}">${ico("spark")} Gerar PDI sugerido para ${semPdi} pessoa(s) que já responderam</button>`:""}${pdisRasc?`<button class="btn sm" data-act="jn-publicar-pdis" data-id="${id}">${ico("send")} Publicar ${pdisRasc} PDI(s) e enviar devolutivas</button>`:""}</div>` : "";
  const pessoas = `<div class="card"><div class="row between" style="gap:10px;flex-wrap:wrap"><h3>Pessoas</h3>${lote}</div>
    <input type="search" id="jnPq" placeholder="Buscar pessoa, e-mail ou setor" value="${esc(JN.filtro.pq||"")}" style="max-width:320px;margin:10px 0">
    ${tbl(["Pessoa","Etapas","Situação",""], linhas, {empty:"Nenhuma pessoa encontrada."})}${PL.length>500?`<p class="xs muted">Mostrando 500 de ${PL.length}. Use a busca para encontrar alguém.</p>`:""}</div>`;
  const rodape = j.status!=="encerrada" ? `<div class="row" style="margin-top:16px"><button class="btn ghost sm" data-act="jn-encerrar" data-id="${id}">Encerrar jornada</button></div>` : "";
  return h + fila + kp + trilha + nine + pessoas + rodape;
}
document.addEventListener("input", e => { if (e.target && e.target.id==="jnPq"){ JN.filtro.pq = e.target.value; const p = e.target.selectionStart; render(true); const n = $("#jnPq"); if (n){ n.focus(); try{ n.setSelectionRange(p,p); }catch(_){} } } });

/* ---------- pessoa: resultados + 9 Box + PDI ---------- */
function jnPessoaDrawer(jid, pid){
  const D = JN.painel[jid]; if (!D) return; const p = D.pessoas.find(x=>x.id===pid); if (!p) return;
  const E = D.etapas, sug = jnPdiSugerido(p, E);
  const pdi = p.pdi ? {resumo:p.pdi.resumo||"", ninebox:p.pdi.ninebox||sug.ninebox, acoes:p.pdi.acoes||[]} : sug;
  JN.edit = {jid, pid, acoes:JSON.parse(JSON.stringify(pdi.acoes||[]))};
  const res = E.map(e => { const c = p.convites.find(x=>x.step_id===e.id); const r = c && c.resultado;
    return `<div class="card flat"><div class="row between"><b class="small">${esc(e.titulo)}</b>${c&&c.status==="respondido"?`<span class="pill p-ok">${r&&r.geral!=null?jnPct(r.geral):"Respondido"}</span>`:`<span class="pill p-mut">${c?(c.status==="enviado"?"Aguardando resposta":"Não enviado"):"Não enviado"}</span>`}</div>
      ${r && Array.isArray(r.dims) ? r.dims.map(d=>`<div style="padding:4px 0"><div class="row between xs"><span>${esc(d.d)}</span><b class="num">${jnPct(d.pct)}</b></div><div class="bar" style="margin-top:3px"><i style="width:${Math.max(3,+d.pct||0)}%;background:${jnCor(+d.pct)}"></i></div></div>`).join("") : ""}</div>`; }).join("");
  const nbv = pdi.ninebox || {};
  const sel = (id, v) => `<select id="${id}"><option value="">—</option>${[[1,"Baixo"],[2,"Médio"],[3,"Alto"]].map(([k,l])=>`<option value="${k}" ${+v===k?"selected":""}>${l}</option>`).join("")}</select>`;
  const html = uxCabecalho(esc(p.nome), esc([p.cargo, p.setor, p.gestor_nome?"gestor: "+p.gestor_nome:""].filter(Boolean).join(" · ")))
    + `<h3 style="margin:16px 0 8px">Resultados</h3><div class="stack" style="gap:8px">${res}</div>`
    + `<h3 style="margin:18px 0 8px">9 Box</h3><div class="grid g3" style="gap:8px"><label class="xs">Desempenho${sel("jpDes", nbv.desempenho)}</label><label class="xs">Potencial${sel("jpPot", nbv.potencial)}</label><div class="card flat"><div class="xs muted">Quadrante</div><b class="small" id="jpQuad">${esc(nbv.quadrante||"—")}</b></div></div>
       <p class="xs muted" style="margin-top:6px">Sugestão pelos resultados: desempenho ${jnPct(sug.ninebox.des_pct)}, potencial ${jnPct(sug.ninebox.pot_pct)}. Ajuste se o comitê de calibragem decidir diferente.</p>`
    + `<div class="row between" style="margin:18px 0 8px"><h3>Plano de Desenvolvimento (PDI)</h3><button class="btn sm ghost" data-act="jp-sugerir">${ico("spark")} Gerar sugestão</button></div>
       <div class="field"><label for="jpRes">Resumo para a devolutiva</label><textarea id="jpRes" style="min-height:80px">${esc(pdi.resumo||"")}</textarea></div>
       <div id="jpAcoes">${jnAcoesHtml()}</div><button class="btn sm" data-act="jp-add" style="margin-top:8px">${ico("plus")} Adicionar ação</button>`
    + `<label class="row" style="gap:8px;margin-top:16px"><input type="checkbox" id="jpGestor" ${p.gestor_email?"checked":"disabled"}> <span class="small">Enviar também ao gestor${p.gestor_email?" ("+esc(p.gestor_email)+")":" (sem e-mail do gestor)"}</span></label>`
    + `<div class="row between" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn sm ghost" data-act="copy-txt" data-v="${esc(jnAppUrl()+"/#meu-"+p.token)}">${ico("link")} Copiar link da página do profissional</button>
       <span class="row" style="gap:8px"><button class="btn" data-act="jp-salvar" data-v="0">Salvar rascunho</button><button class="btn primary" data-act="jp-salvar" data-v="1">${ico("send")} ${p.pdi&&p.pdi.status==="publicado"?"Atualizar plano":"Publicar e enviar devolutiva"}</button></span></div>`;
  uxDrawer(html, true);
}
function jnAcoesHtml(){
  const A = (JN.edit||{}).acoes || [];
  return A.length ? A.map((a,i)=>`<div class="card flat" style="margin-bottom:8px"><div class="grid g3" style="gap:8px"><label class="xs">Competência<input data-jpa="${i}" data-k="competencia" value="${esc(a.competencia||"")}"></label><label class="xs">Tipo<select data-jpa="${i}" data-k="tipo">${["Experiência (70%)","Relacionamento (20%)","Formação (10%)"].map(t=>`<option ${a.tipo===t?"selected":""}>${t}</option>`).join("")}</select></label><label class="xs">Prazo<input type="date" data-jpa="${i}" data-k="prazo" value="${esc(a.prazo||"")}"></label></div>
    <div class="row nowrap" style="gap:8px;margin-top:8px"><input data-jpa="${i}" data-k="acao" value="${esc(a.acao||"")}" placeholder="Descreva a ação"><button class="btn icon ghost sm" data-act="jp-rem" data-i="${i}" aria-label="Remover ação">✕</button></div>
    ${a.status&&a.status!=="a_fazer"?`<div class="xs muted" style="margin-top:6px">Andamento informado: ${a.status==="concluida"?"concluída":"em andamento"} · ${a.progresso||0}%</div>`:""}</div>`).join("") : '<p class="small muted">Nenhuma ação. Use “Gerar sugestão” ou adicione manualmente.</p>';
}
function jnColetarAcoes(){ document.querySelectorAll("[data-jpa]").forEach(el => { const a = JN.edit.acoes[+el.dataset.jpa]; if (a) a[el.dataset.k] = el.value; }); }
document.addEventListener("change", e => { const t = e.target; if (t && (t.id==="jpDes"||t.id==="jpPot")){ const d = +($("#jpDes").value||0), p = +($("#jpPot").value||0); const q = $("#jpQuad"); if (q) q.textContent = d&&p ? NB_NOMES[p+"-"+d] : "—"; } });
async function jnSalvarPdi(publicar, btn){
  const E = JN.edit; if (!E) return; jnColetarAcoes();
  const d = +($("#jpDes").value||0) || null, p = +($("#jpPot").value||0) || null;
  const acoes = E.acoes.filter(a => (a.acao||"").trim()).map((a,i) => ({...a, id:a.id || ("a"+Date.now().toString(36)+i), status:a.status||"a_fazer", progresso:+a.progresso||0}));
  if (publicar && !acoes.length){ toast("Inclua pelo menos uma ação no PDI antes de publicar"); return; }
  btn.disabled = true;
  try {
    await jnRpc("nx_pdi_salvar", {p_person:E.pid, p_resumo:$("#jpRes").value, p_ninebox:{desempenho:d, potencial:p, quadrante:d&&p?NB_NOMES[p+"-"+d]:null}, p_acoes:acoes, p_publicar:!!publicar, p_avisar_gestor:!!($("#jpGestor")||{}).checked});
    if (publicar) jnProcessarFila();
    toast(publicar ? "PDI publicado — devolutiva enviada por e-mail" : "Rascunho do PDI salvo");
    closeModal(); await jnCarregarPainel(E.jid, true);
  } catch(e){ toast("Não foi possível salvar: "+(e.message||e)); btn.disabled = false; }
}
async function jnLotePdis(jid, publicar, btn){
  const D = JN.painel[jid]; if (!D) return;
  const alvo = publicar ? D.pessoas.filter(p=>p.pdi && p.pdi.status!=="publicado") : D.pessoas.filter(p=>!p.pdi && p.convites.some(c=>c.status==="respondido"));
  if (!alvo.length) return;
  if (publicar && !confirm(`Publicar ${alvo.length} PDI(s) e enviar a devolutiva por e-mail para cada profissional (e gestor, quando informado)?`)) return;
  btn.disabled = true; let ok = 0, falha = 0;
  for (let i = 0; i < alvo.length; i += 5){
    await Promise.all(alvo.slice(i, i+5).map(async p => {
      try {
        const s = publicar ? {resumo:p.pdi.resumo, ninebox:p.pdi.ninebox, acoes:p.pdi.acoes} : jnPdiSugerido(p, D.etapas);
        await jnRpc("nx_pdi_salvar", {p_person:p.id, p_resumo:s.resumo, p_ninebox:s.ninebox, p_acoes:s.acoes, p_publicar:publicar, p_avisar_gestor:true}); ok++;
      } catch(e){ falha++; }
    }));
    btn.textContent = `Processando ${Math.min(i+5, alvo.length)}/${alvo.length}…`;
  }
  if (publicar) jnProcessarFila();
  toast(`${ok} PDI(s) ${publicar?"publicado(s)":"gerado(s) como rascunho"}${falha?`, ${falha} com erro`:""}`);
  await jnCarregarPainel(jid, true);
}
function jnAddPessoas(jid){
  JN.add = {jid};
  uxDrawer(uxCabecalho("Adicionar pessoas", "Os novos participantes recebem a etapa atual automaticamente se a jornada estiver ativa")
    + `<p class="small muted" style="margin-top:12px">Uma pessoa por linha: <b>Nome; e-mail; setor; cargo; nome do gestor; e-mail do gestor</b>. E-mails já cadastrados são atualizados.</p>
       <textarea id="jaTxt" style="min-height:220px;font-family:ui-monospace,monospace;font-size:13px"></textarea><div id="jaPrev" class="small" style="margin-top:6px"></div>
       <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" data-act="ja-salvar">${ico("plus")} Adicionar</button></div>`, true);
}
document.addEventListener("input", e => { if (e.target && e.target.id==="jaTxt"){ const r = jnParsePessoas(e.target.value); const pv = $("#jaPrev"); if (pv) pv.innerHTML = `<b>${r.pessoas.length}</b> válida(s)${r.erros.length?` · ${r.erros.length} com problema`:""}`; } });

/* ---------- respondente: link pessoal (#j-TOKEN) ---------- */
async function jnCarregarConvite(token){
  try {
    if (!SB.client) throw new Error("Sem conexão com a base de dados.");
    const c = await jnRpc("nx_jornada_convite", {p_token:token});
    if (!c){ JN.pub = {token, estado:"nao"}; }
    else if (c.status === "respondido" || c.encerrada){ JN.pub = {token, estado:c.encerrada?"encerrada":"respondido", c}; }
    else {
      JN.pub = {token, estado:"ok", c};
      PUB = {slug:c.slug, token, jn:c, estado:"carregando", resp:{}, mem:{}, tmp:{}, ident:{nome:c.nome, email:c.email}, etapa:"intro"};
      await pubCarregar(c.slug);
      if (PUB && PUB.d) PUB.d.empresa = c.empresa;
    }
  } catch(e){ JN.pub = {token, estado:"erro", erro:e.message||String(e)}; }
  render(true);
}
function jnRenderPublico(root, keep){
  const r = rota();
  if (r.startsWith("meu-")){ root.innerHTML = jnMeuHtml(r.slice(4)); if (!keep) window.scrollTo(0,0); return; }
  const token = r.slice(2);
  if (!JN.pub || JN.pub.token !== token){ JN.pub = {token, estado:"carregando"}; jnCarregarConvite(token); }
  const P = JN.pub;
  if (P.estado==="carregando") { root.innerHTML = pubMsg ? pubMsg("Carregando…", "Preparando o seu questionário.", "pulse") : ""; return; }
  if (P.estado==="nao") { root.innerHTML = pubMsg("Link não encontrado", "Este convite não existe ou foi cancelado. Fale com a consultoria responsável.", "alert"); return; }
  if (P.estado==="erro") { root.innerHTML = pubMsg("Não foi possível abrir", esc(P.erro||""), "alert"); return; }
  if (P.estado==="encerrada") { root.innerHTML = pubMsg("Programa encerrado", "Este programa já foi encerrado. Obrigado pelo interesse.", "check"); return; }
  if (P.estado==="respondido") { root.innerHTML = pubMsg("Você já respondeu esta etapa", "Obrigado pela participação!", "check").replace(/(<\/p>)(?![\s\S]*<\/p>)/, `$1<div class="row" style="justify-content:center;margin-top:16px"><a class="btn primary" href="#meu-${esc(P.c.meu)}">Ver minhas etapas e resultados</a></div>`); return; }
  const y = window.scrollY; root.innerHTML = pubHtml();
  if (keep) window.scrollTo(0, y); else window.scrollTo(0, 0);
}
{ const _env = pubEnviar;
  pubEnviar = async function(){
    if (!PUB || !PUB.token) return _env();
    if (PUB.enviando) return;
    const c = PUB.d.config || {}; PUB.enviando = true; PUB.erroEnvio = ""; render(true);
    try {
      const data = await jnRpc("nx_jornada_submit", {p_token:PUB.token, p_respostas:PUB.resp, p_consent:c.termo||null, p_ua:navigator.userAgent});
      PUB.envio = data; PUB.res = (data && data.resultado) || null; PUB.etapa = "fim"; jnProcessarFila();
    } catch(e){ PUB.erroEnvio = "Não foi possível enviar: " + (e.message || String(e)); }
    PUB.enviando = false; render();
  };
}
{ const _fim = pubFim;
  pubFim = function(){
    const h = _fim(); if (!PUB || !PUB.token || !PUB.envio) return h;
    const e = PUB.envio, nota = e.proxima ? "A próxima etapa do programa foi enviada para o seu e-mail." : e.ultima ? "Você concluiu todas as etapas. Você receberá a devolutiva com os resultados e o seu plano por e-mail." : "A próxima etapa será enviada assim que for liberada pela consultoria.";
    return h.replace(/<div class="row" style="justify-content:center;margin-top:20px"><button class="btn" data-act="pub-novo">[^<]*<\/button><\/div>/, `<div class="banner info" style="margin-top:18px;text-align:left"><span>${nota} Enviamos também uma confirmação para ${esc(PUB.jn.email)}.</span></div><div class="row" style="justify-content:center;margin-top:16px"><a class="btn primary" href="#meu-${esc(PUB.jn.meu)}">Ver minhas etapas e resultados</a></div>`);
  };
}

/* ---------- página do profissional / gestor (#meu-TOKEN) ---------- */
async function jnCarregarMeu(token){
  try { const d = SB.client ? await jnRpc("nx_meu_plano", {p_token:token}) : null; JN.meu = {token, estado:d?"ok":"nao", d}; }
  catch(e){ JN.meu = {token, estado:"erro", erro:e.message||String(e)}; }
  if (isPubRoute()) render(true);
}
const JN_ST = {a_fazer:"A fazer", em_andamento:"Em andamento", concluida:"Concluída"};
function jnMeuHtml(token){
  if (!JN.meu || JN.meu.token !== token){ JN.meu = {token, estado:"carregando"}; jnCarregarMeu(token); }
  const M = JN.meu;
  if (M.estado==="carregando") return pubMsg("Carregando…", "Buscando o seu plano.", "pulse");
  if (M.estado!=="ok") return pubMsg("Página não encontrada", M.erro ? esc(M.erro) : "Este link não existe. Fale com a consultoria responsável.", "alert");
  const d = M.d, gest = d.papel==="gestor", pdi = d.pdi;
  const e = d.empresa||{}, logo = typeof safeHttpUrl==="function" ? safeHttpUrl(e.logo_url) : "";
  const topo = `<div class="pub-wrap"><header class="pub-top"><div class="row nowrap" style="gap:12px">${logo?`<img src="${esc(logo)}" alt="${esc(e.nome)}" class="pub-logo">`:""}<div><b>${esc(e.nome||"NexusConsulting")}</b><div class="xs muted">${esc(d.jornada)}${d.cliente?" · "+esc(d.cliente):""}</div></div></div></header><main class="pub-main" style="max-width:820px">`;
  const intro = `<div class="card fade-up pub-card"><span class="pill p-acc">${gest?"Visão do gestor":"Minha página"}</span><h1 style="margin:10px 0 4px">${gest?"Plano de desenvolvimento de "+esc(d.nome):"Olá, "+esc(d.nome.split(" ")[0])+"!"}</h1><p class="small muted">${gest?"Acompanhe a evolução e deixe comentários para apoiar o desenvolvimento.":"Aqui você acompanha as suas etapas, os seus resultados e atualiza o seu plano de desenvolvimento."}</p></div>`;
  const etapas = `<div class="card fade-up pub-card"><h3>Etapas do programa</h3>${d.etapas.map((s,i)=>`<div class="row between" style="padding:10px 0;border-top:1px solid var(--line);gap:10px"><span class="small"><b>${i+1}. ${esc(s.titulo)}</b>${s.prazo&&s.status==="enviado"?`<span class="xs muted"> · prazo ${fd(s.prazo)}</span>`:""}</span>${s.status==="respondido"?`<span class="pill p-ok">Concluída${s.resultado&&s.resultado.geral!=null?" · "+jnPct(s.resultado.geral):""}</span>`:s.link?`<a class="btn sm primary" href="#j-${esc(s.link)}">Responder</a>`:`<span class="pill p-mut">${s.status==="enviado"?"Pendente":"Aguardando"}</span>`}</div>`).join("")}</div>`;
  if (!pdi) return topo + intro + etapas + `<div class="card fade-up pub-card"><h3>Resultados e plano</h3><p class="small muted">${gest?"O plano ainda não foi publicado.":"Assim que a consultoria concluir a análise, os seus resultados e o seu plano aparecem aqui — você também recebe um aviso por e-mail."}</p></div></main></div>`;
  const nb = pdi.ninebox||{};
  const dims = {}; d.etapas.forEach(s => s.resultado && (s.resultado.dims||[]).forEach(x => { (dims[x.d] = dims[x.d]||[]).push(+x.pct); }));
  const DL = Object.entries(dims).map(([k,v])=>[k, v.reduce((a,b)=>a+b,0)/v.length]).sort((a,b)=>b[1]-a[1]);
  const A = pdi.acoes||[], feitas = A.filter(a=>a.status==="concluida").length, prog = A.length ? Math.round(A.reduce((s,a)=>s+(a.status==="concluida"?100:+a.progresso||0),0)/A.length) : 0;
  const resultado = `<div class="card fade-up pub-card"><h3>Resultados</h3>${nb.quadrante?`<div class="banner info" style="margin:10px 0"><span><b>9 Box:</b> ${esc(nb.quadrante)}</span></div>`:""}${pdi.resumo?`<p class="small" style="white-space:pre-line">${esc(pdi.resumo)}</p>`:""}
    ${DL.map(([k,v])=>`<div style="padding:5px 0"><div class="row between small"><span>${esc(k)}</span><b class="num">${jnPct(v)}</b></div><div class="bar" style="margin-top:3px"><i style="width:${Math.max(3,v)}%;background:${jnCor(v)}"></i></div></div>`).join("")}</div>`;
  const plano = `<div class="card fade-up pub-card"><div class="row between"><h3>Plano de desenvolvimento</h3><span class="small b">${prog}% · ${feitas}/${A.length} concluídas</span></div><div class="bar" style="margin:8px 0 14px"><i style="width:${prog}%;background:${jnCor(prog)}"></i></div>
    ${A.map(a=>`<div class="card flat" style="margin-bottom:10px"><div class="row between nowrap" style="gap:8px;align-items:flex-start"><div><span class="xs muted">${esc(a.tipo||"")}${a.competencia?" · "+esc(a.competencia):""}${a.prazo?" · até "+fd(a.prazo):""}</span><div class="small b" style="margin-top:2px">${esc(a.acao)}</div></div><span class="pill ${a.status==="concluida"?"p-ok":a.status==="em_andamento"?"p-warn":"p-mut"}">${JN_ST[a.status]||"A fazer"}</span></div>
      ${gest?"":`<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><select data-meu-st="${esc(a.id)}" style="width:auto">${Object.entries(JN_ST).map(([k,l])=>`<option value="${k}" ${(a.status||"a_fazer")===k?"selected":""}>${l}</option>`).join("")}</select><label class="xs row" style="gap:6px">Progresso <input type="range" min="0" max="100" step="10" value="${+a.progresso||0}" data-meu-pg="${esc(a.id)}" aria-label="Progresso"><b>${+a.progresso||0}%</b></label></div>`}
      ${(a.notas||[]).map(n=>`<div class="xs" style="margin-top:8px;padding:8px;border-radius:8px;background:var(--surface-2)"><b>${esc(n.nome)}${n.autor==="gestor"?" (gestor)":""}:</b> ${esc(n.texto)} <span class="muted">· ${fd(n.em)}</span></div>`).join("")}
      <div class="row nowrap" style="gap:6px;margin-top:8px"><input data-meu-nota="${esc(a.id)}" placeholder="${gest?"Deixe um comentário de apoio":"Registre o que você fez"}"><button class="btn sm" data-act="meu-nota" data-id="${esc(a.id)}">Enviar</button></div></div>`).join("") || '<p class="small muted">Nenhuma ação cadastrada.</p>'}</div>`;
  return topo + intro + resultado + plano + etapas + `<p class="xs muted" style="text-align:center;margin:18px 0">Atualizado em ${fd(pdi.atualizado_em)} · as informações são confidenciais (LGPD).</p></main></div>`;
}
async function jnMeuAtualizar(acao, campos){
  const M = JN.meu; if (!M || !M.d) return;
  try { const novas = await jnRpc("nx_meu_plano_atualizar", {p_token:M.token, p_acao:acao, p_status:campos.status||null, p_progresso:campos.progresso!=null?campos.progresso:null, p_nota:campos.nota||null});
    M.d.pdi.acoes = novas; M.d.pdi.atualizado_em = new Date().toISOString(); render(true); toast("Atualizado"); }
  catch(e){ toast("Não foi possível salvar: "+(e.message||e)); }
}
document.addEventListener("change", e => { const t = e.target; if (!t || !t.dataset) return;
  if (t.dataset.meuSt) jnMeuAtualizar(t.dataset.meuSt, {status:t.value, progresso:t.value==="concluida"?100:undefined});
  if (t.dataset.meuPg) jnMeuAtualizar(t.dataset.meuPg, {progresso:+t.value}); });

/* ---------- ações ---------- */
Object.assign(HANDLERS, {
  "jn-nova": () => jnNova(),
  "jw-prox": () => { jnWizColetar(); if (!jnWizValida()) return; JN.wiz.passo++; jnWizRender(); },
  "jw-ant": () => { jnWizColetar(); JN.wiz.passo--; jnWizRender(); },
  "jw-mover": el => { jnWizColetar(); const E = JN.wiz.etapas, i = +el.dataset.i, d = +el.dataset.d; [E[i], E[i+d]] = [E[i+d], E[i]]; jnWizRender(); },
  "jw-rem": el => { jnWizColetar(); JN.wiz.etapas.splice(+el.dataset.i, 1); jnWizRender(); },
  "jw-colab": () => { const W = JN.wiz; const L = S.colaboradores.filter(x=>x.cliente===W.cliente && x.email && x.status!=="Inativo");
    const linhas = L.map(p => { const g = p.gestor ? PES(p.gestor) : null; const st = SETOR(p.setor); return [p.nome, p.email, st?st.nome:"", p.cargo||"", g?g.nome:"", g&&g.email?g.email:""].join("; "); });
    const a = $("#jwTxt"); a.value = (a.value.trim()?a.value.trim()+"\n":"") + linhas.join("\n"); a.dispatchEvent(new Event("input", {bubbles:true})); toast(L.length+" colaborador(es) adicionados"); },
  "jw-modelo": () => { const t = "Nome; e-mail; setor; cargo; nome do gestor; e-mail do gestor\nAna Souza; ana@empresa.com; Comercial; Vendedora; Carlos Lima; carlos@empresa.com"; try { navigator.clipboard.writeText(t); toast("Modelo copiado — cole numa planilha ou aqui"); } catch(e){ toast("Copie: " + t); } },
  "jw-salvar": el => { jnWizColetar(); jnWizSalvar(el.dataset.v==="1", el); },
  "jn-atualizar": el => { JN.painel[el.dataset.id] = JN.painel[el.dataset.id]; jnCarregarPainel(el.dataset.id); toast("Atualizando…"); },
  "jn-iniciar": async el => { if (!confirm("Enviar os convites da primeira etapa para todas as pessoas desta jornada?")) return; el.disabled = true;
    try { const n = await jnRpc("nx_jornada_iniciar", {p_journey:el.dataset.id, p_app_url:jnAppUrl()}); jnProcessarFila(); toast(n+" convite(s) enviados para a fila"); JN.lista = null; await jnCarregarPainel(el.dataset.id, true); } catch(e){ toast(e.message||String(e)); el.disabled = false; } },
  "jn-lembrar": async el => { el.disabled = true; try { const n = await jnRpc("nx_jornada_lembrar", {p_journey:el.dataset.id}); jnProcessarFila(); toast(n ? n+" lembrete(s) enviados" : "Ninguém para lembrar agora (o último lembrete foi há menos de 12 h)"); await jnCarregarPainel(el.dataset.id, true); } catch(e){ toast(e.message||String(e)); } el.disabled = false; },
  "jn-liberar": async el => { el.disabled = true; try { const n = await jnRpc("nx_jornada_liberar", {p_step:el.dataset.id}); jnProcessarFila(); toast(n+" convite(s) desta etapa enviados"); await jnCarregarPainel(el.dataset.j, true); } catch(e){ toast(e.message||String(e)); el.disabled = false; } },
  "jn-encerrar": async el => { if (!confirm("Encerrar a jornada? Links pendentes deixam de aceitar respostas; resultados e PDIs continuam disponíveis.")) return;
    const {error} = await SB.client.from("journeys").update({status:"encerrada", updated_at:new Date().toISOString()}).eq("id", el.dataset.id); if (error){ toast(error.message); return; } toast("Jornada encerrada"); JN.lista = null; jnCarregarPainel(el.dataset.id, true); },
  "jn-pessoa": el => jnPessoaDrawer(el.dataset.j, el.dataset.id),
  "jn-gerar-pdis": el => jnLotePdis(el.dataset.id, false, el),
  "jn-publicar-pdis": el => jnLotePdis(el.dataset.id, true, el),
  "jn-add-pessoas": el => jnAddPessoas(el.dataset.id),
  "ja-salvar": async el => { const jid = JN.add.jid, r = jnParsePessoas(($("#jaTxt")||{}).value); if (!r.pessoas.length){ toast("Nenhum e-mail válido"); return; } el.disabled = true;
    try { const tenant = SB.ctx.tenant_id;
      for (let i = 0; i < r.pessoas.length; i += 500){ const {error} = await SB.client.from("journey_people").upsert(r.pessoas.slice(i,i+500).map(p=>({tenant_id:tenant, journey_id:jid, nome:p.nome, email:p.email, setor:p.setor||null, cargo:p.cargo||null, gestor_nome:p.gestor_nome||null, gestor_email:p.gestor_email||null})), {onConflict:"journey_id,email"}); if (error) throw error; }
      const n = await jnRpc("nx_jornada_sincronizar", {p_journey:jid}); jnProcessarFila();
      closeModal(); toast(`${r.pessoas.length} pessoa(s) salvas${n?`, ${n} convite(s) enviados`:""}`); await jnCarregarPainel(jid, true);
    } catch(e){ toast("Não foi possível salvar: "+(e.message||e)); el.disabled = false; } },
  "jp-sugerir": () => { const D = JN.painel[JN.edit.jid], p = D.pessoas.find(x=>x.id===JN.edit.pid), s = jnPdiSugerido(p, D.etapas);
    JN.edit.acoes = s.acoes; $("#jpRes").value = s.resumo; $("#jpAcoes").innerHTML = jnAcoesHtml();
    if (s.ninebox.desempenho) $("#jpDes").value = s.ninebox.desempenho; if (s.ninebox.potencial) $("#jpPot").value = s.ninebox.potencial; $("#jpDes").dispatchEvent(new Event("change",{bubbles:true})); toast("Sugestão gerada a partir das menores pontuações — revise antes de publicar"); },
  "jp-add": () => { jnColetarAcoes(); JN.edit.acoes.push({id:"a"+Date.now().toString(36), competencia:"", tipo:"Experiência (70%)", acao:"", prazo:"", status:"a_fazer", progresso:0}); $("#jpAcoes").innerHTML = jnAcoesHtml(); },
  "jp-rem": el => { jnColetarAcoes(); JN.edit.acoes.splice(+el.dataset.i, 1); $("#jpAcoes").innerHTML = jnAcoesHtml(); },
  "jp-salvar": el => jnSalvarPdi(el.dataset.v==="1", el),
  "meu-nota": el => { const i = document.querySelector(`[data-meu-nota="${CSS.escape(el.dataset.id)}"]`); const t = i && i.value.trim(); if (!t){ toast("Escreva algo antes de enviar"); return; } jnMeuAtualizar(el.dataset.id, {nota:t}); }
});

/* ---------- rotas, menu e orientação ---------- */
ROUTES.jornadas = vJornadas;
ROUTES.jornada = () => vJornada(rota().slice(8));
{ const g = MENU.find(([n,items]) => items.some(it => it.n==="Diagnósticos")); if (g){ const it = g[1].find(x=>x.n==="Diagnósticos"); if (it && it.sub && !it.sub.some(s=>s[0]==="jornadas")) it.sub.unshift(["jornadas","Jornadas"]); } }
if (typeof UX_PAI!=="undefined") UX_PAI.jornada = "jornadas";
if (typeof GUIAS!=="undefined") Object.assign(GUIAS, {
  jornadas:{t:"Jornadas", o:"Programas de diagnóstico por empresa: quem participa, quais diagnósticos em sequência, convites, resultados, 9 Box e PDI.", c:"Clique em “Nova jornada”: escolha o cliente, cole a lista de e-mails, monte a trilha e envie. Convites, próxima etapa, lembretes e confirmações são automáticos.", obj:"Aplicar diagnósticos na empresa inteira com o mínimo de trabalho manual e acompanhar tudo num só lugar."},
  jornada:{t:"Painel da jornada", o:"O acompanhamento de um programa: adesão por etapa, 9 Box consolidado e a situação de cada pessoa.", c:"Lembre quem não respondeu, libere etapas manuais, gere os PDIs sugeridos e publique as devolutivas — o profissional e o gestor recebem por e-mail.", obj:"Transformar respostas em planos de desenvolvimento com rapidez."}
});
