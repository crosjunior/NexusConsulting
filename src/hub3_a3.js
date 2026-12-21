
var avatarSm = n => `<span class="av" style="width:20px;height:20px;font-size:8px;background:${hashCor(n)}" aria-hidden="true">${esc(ini(n))}</span>`;
/* ================= FORMULÁRIOS ================= */
const formById = id => FORMS_NATIVOS.find(f=>f.id===id) || S.formularios.find(f=>f.id===id) || {nome:"Formulário removido",secoes:[]};
const TIPOS_Q = [["escala5","Escala 1-5 (Likert)"],["escala10","Escala 1-10"],["nps","NPS 0-10"],["snp","Sim / Parcial / Não"],["multipla","Múltipla escolha"],["texto","Texto"],["data","Data"],["consent","Consentimento LGPD"]];
function vFormularios(){
  const all = FORMS_NATIVOS.map(f=>({...f,nativo:true})).concat(S.formularios);
  return head("Diagnósticos e formulários","Construtor e biblioteca de formulários","Formulário publicado é imutável; alterar cria nova versão (RN-09). Aplicação por link, QR Code, WhatsApp ou modo quiosque.",`<button class="btn primary" data-act="form-novo">${ico("plus")} Novo formulário</button>`)
  + `<div class="grid g3">${all.map(f=>{ const nq = sum(f.secoes,s=>s.perguntas.length), ap = S.aplicacoes.filter(a=>a.form===f.id).length;
    return `<div class="card hov stack" data-act="go" data-r="form-${f.id}"><div class="row between"><span class="pill ${f.status==="Publicado"?"p-ok":"p-warn"}">${f.status} · v${f.versao}</span>${f.nativo?'<span class="tag">Modelo nativo</span>':'<span class="tag">Personalizado</span>'}</div><h3>${esc(f.nome)}</h3><div class="xs muted">${esc(f.tipo)} · ${f.secoes.length} seções · ${nq} perguntas · ${esc(f.tempo||"—")}${f.anon?" · anônimo (k≥5)":""}</div><div class="row" style="margin-top:auto"><span class="small muted">${ap} aplicação(ões)</span>${f.status==="Publicado"?`<button class="btn sm primary" data-act="aplicar-form" data-f="${f.id}" style="margin-left:auto">${ico("send")} Aplicar</button>`:""}</div></div>`; }).join("")}</div>`;
}
function vForm(id){
  const f = formById(id), nativo = FORMS_NATIVOS.includes(f), lock = f.status==="Publicado";
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#formularios">Formulários</a> / ${esc(f.nome)}</div>`
  + head(`${esc(f.tipo||"")} · v${f.versao}`, esc(f.nome), lock?"Versão publicada (somente leitura). Para mudar, crie uma nova versão.":"Rascunho: edite seções, perguntas, tipos e pesos; depois publique.",
    `${lock&&!nativo?`<button class="btn" data-act="form-versao" data-id="${id}">Nova versão</button>`:""}${lock&&nativo?`<button class="btn" data-act="form-clonar" data-id="${id}">${ico("copy")} Duplicar como personalizado</button>`:""}${!lock?`<button class="btn" data-act="sec-add" data-id="${id}">${ico("plus")} Seção</button><button class="btn green" data-act="form-publicar" data-id="${id}">Publicar</button>`:`<button class="btn" data-act="form-link" data-id="${id}">${ico("link")} Link e QR</button><button class="btn primary" data-act="aplicar-form" data-f="${id}">${ico("send")} Aplicar</button>`}`)
  + f.secoes.map((s,si)=>`<div class="card" style="margin-bottom:12px"><div class="card-h"><div><h3>${si+1}. ${esc(s.nome)}</h3><div class="xs muted">Dimensão: ${esc(s.dim||s.nome)} · peso ${s.peso||1}</div></div>${!lock?`<div class="row"><button class="btn sm" data-act="q-add" data-id="${id}" data-s="${si}">${ico("plus")} Pergunta</button><button class="btn sm ghost" data-act="sec-del" data-id="${id}" data-s="${si}" aria-label="Remover seção">${ico("trash")}</button></div>`:""}</div>
    ${s.perguntas.map((q,qi)=>`<div class="row nowrap" style="padding:8px 0;border-top:1px solid var(--line)"><span class="tag num">${qi+1}</span><div style="flex:1;min-width:0" class="small">${esc(q.t)}${q.opcoes?`<div class="xs muted">${esc(q.opcoes.join(" · "))}</div>`:""}</div><span class="pill p-mut">${esc((TIPOS_Q.find(t=>t[0]===q.tipo)||["",q.tipo==="snp_inv"?"Sim/Parcial/Não (invertida)":q.tipo])[1])}</span>${q.serv?`<span class="tag" title="Serviço recomendado se a resposta for fraca">→ ${esc((SERV(q.serv)||{}).codigo||"")}</span>`:""}${!lock?`<button class="btn sm ghost" data-act="q-del" data-id="${id}" data-s="${si}" data-q="${qi}" aria-label="Remover pergunta">${ico("trash",13)}</button>`:""}</div>`).join("") || '<p class="small muted">Sem perguntas.</p>'}</div>`).join("")
  + (!f.secoes.length?'<div class="empty">Adicione a primeira seção.</div>':"");
}
/* pontuação */
function scoreQ(q, v){
  if (v==null || v==="" || v==="N/A") return null;
  if (q.tipo==="escala5") return +v; if (q.tipo==="escala10") return 1+(+v-1)*4/9; if (q.tipo==="nps") return 1+(+v)*4/10;
  if (q.tipo==="snp") return {Sim:5,Parcial:3,"Não":1}[v]; if (q.tipo==="snp_inv") return {Sim:1,Parcial:3,"Não":5}[v];
  return null;
}
function apurar(form, resp){
  const dims = {}, gaps = [];
  form.secoes.forEach(s => { const d = s.dim||s.nome; dims[d] = dims[d] || []; s.perguntas.forEach(q => { const sc = scoreQ(q, resp[q.id]); if (sc!=null){ dims[d].push(sc); if (sc<=2.5) gaps.push({q,sc,d}); } }); });
  const por = Object.fromEntries(Object.entries(dims).filter(([k,v])=>v.length).map(([k,v])=>[k,avg(v)]));
  const geral = avg(Object.values(por));
  const servs = {}; gaps.forEach(g => { if (g.q.serv) servs[g.q.serv] = (servs[g.q.serv]||0)+1; });
  return {por, geral, pctGeral:(geral-1)/4*100, gaps:gaps.sort((a,b)=>a.sc-b.sc), servs:Object.entries(servs).sort((a,b)=>b[1]-a[1]).map(x=>x[0])};
}
const nivelMat = v => v<1.8?"1 · Inicial":v<2.6?"2 · Básico":v<3.4?"3 · Estruturado":v<4.2?"4 · Gerenciado":"5 · Otimizado";
function diagTbl(L){ return tbl(["Data","Cliente","Instrumento",">Índice","Nível",""], L.slice().sort((a,b)=>b.data.localeCompare(a.data)).map(a=>{ const f = formById(a.form), r = apurar(f,a.resp); return `<tr class="click" data-act="go" data-r="diag-${a.id}"><td>${fd(a.data)}</td><td class="b">${esc(cliNome(a.cliente))}</td><td>${esc(f.nome)}</td><td class="r num b">${pct(r.pctGeral)}</td><td><span class="pill ${r.geral<2.6?"p-crit":r.geral<3.4?"p-warn":"p-ok"}">${nivelMat(r.geral)}</span></td><td>${ico("arrow")}</td></tr>`; }),{empty:"Nenhum diagnóstico aplicado."}); }
function vDiagnosticos(){
  const L = fc(S.aplicacoes);
  return head("Diagnósticos","Diagnósticos aplicados","Cada resultado gera mapa de maturidade, lacunas priorizadas e serviços recomendados — com proposta pré-preenchida.",`<a class="btn" href="#formularios">${ico("form")} Biblioteca</a><button class="btn primary" data-act="aplicar-form" data-f="f_org">${ico("pulse")} Aplicar SINAPSE</button>`)
  + `<div class="grid g3" style="margin-bottom:14px">${FORMS_NATIVOS.map(f=>`<div class="card hov" data-act="aplicar-form" data-f="${f.id}"><span class="pill p-g">${esc(f.tipo)}</span><h3 style="margin-top:8px">${esc(f.nome)}</h3><p class="xs muted" style="margin-top:4px">${f.secoes.length} dimensões · ${sum(f.secoes,s=>s.perguntas.length)} perguntas · ${esc(f.tempo)}</p></div>`).join("")}</div>` + diagTbl(L);
}
/* runner */
let RUN = null;
function vAplicar(fid){
  const f = formById(fid); if (!RUN || RUN.f!==fid) return `<div class="empty">Escolha o cliente para iniciar. <button class="btn primary" data-act="aplicar-form" data-f="${fid}">Iniciar</button></div>`;
  const qs = f.secoes.flatMap(s=>s.perguntas.map(q=>({...q,sec:s.nome})));
  const i = RUN.i, q = qs[i], v = RUN.resp[q.id];
  let inp = "";
  if (q.tipo==="escala5") inp = `<div class="scale5">${[1,2,3,4,5].map(n=>`<button class="opt ${v===n?"on":""}" data-act="run-ans" data-v="${n}"><b style="font-size:18px">${n}</b><small>${["Discordo totalmente","Discordo","Neutro","Concordo","Concordo totalmente"][n-1]}</small></button>`).join("")}</div>`;
  else if (q.tipo==="escala10"||q.tipo==="nps") inp = `<div class="scale10">${(q.tipo==="nps"?[0,1,2,3,4,5,6,7,8,9,10]:[1,2,3,4,5,6,7,8,9,10]).map(n=>`<button class="opt ${v===n?"on":""}" data-act="run-ans" data-v="${n}"><b>${n}</b></button>`).join("")}</div>${q.tipo==="nps"?'<div class="row between xs muted" style="margin-top:4px"><span>Nada provável</span><span>Extremamente provável</span></div>':""}`;
  else if (q.tipo==="snp"||q.tipo==="snp_inv") inp = `<div class="opts">${["Sim","Parcial","Não","N/A"].map(o=>`<button class="opt ${v===o?"on":""}" data-act="run-ans" data-v="${o}">${o}</button>`).join("")}</div>`;
  else if (q.tipo==="multipla") inp = `<div class="opts">${(q.opcoes||[]).map(o=>`<button class="opt ${v===o?"on":""}" data-act="run-ans" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
  else if (q.tipo==="consent") inp = `<div class="opts"><button class="opt ${v==="Sim"?"on":""}" data-act="run-ans" data-v="Sim">${ico("shield")} Li e concordo com o tratamento de dados (termo v2.1)</button></div><p class="xs muted">Registro guardado com data, versão do texto e identificação do dispositivo (RN-12).</p>`;
  else if (q.tipo==="data") inp = `<input type="date" id="runTxt" value="${esc(v||"")}">`;
  else inp = `<textarea id="runTxt" placeholder="Sua resposta">${esc(v||"")}</textarea>`;
  const prog = (i+1)/qs.length*100;
  return `<div class="runner"><div class="row between" style="margin-bottom:6px"><span class="small b">${esc(f.nome)} · ${esc(cliNome(RUN.c))}</span><button class="btn sm ghost" data-act="run-sair">Salvar e sair</button></div>
  <div class="bar" style="margin-bottom:6px"><i style="width:${prog}%;animation:none;transition:width .3s"></i></div><div class="xs muted num" style="margin-bottom:18px">Pergunta ${i+1} de ${qs.length} · ${esc(q.sec)} · salvamento automático</div>
  <div class="card" style="padding:24px"><h2 style="margin-bottom:18px">${esc(q.t)}</h2>${inp}</div>
  <div class="row between" style="margin-top:14px"><button class="btn" data-act="run-prev" ${i===0?"disabled":""}>${ico("back")} Anterior</button>${i<qs.length-1?`<button class="btn primary" data-act="run-next">Próxima ${ico("arrow")}</button>`:`<button class="btn green" data-act="run-fim">Concluir e ver resultado ${ico("check")}</button>`}</div></div>`;
}
function vDiag(id){
  const a = S.aplicacoes.find(x=>x.id===id); if (!a) return `<div class="empty">Diagnóstico não encontrado.</div>`;
  const f = formById(a.form), r = apurar(f, a.resp), dims = Object.keys(r.por), isTD = a.form==="f_td";
  const ant = S.aplicacoes.filter(x=>x.form===a.form&&x.cliente===a.cliente&&x.data<a.data).sort((x,y)=>y.data.localeCompare(x.data))[0];
  const ra = ant ? apurar(f, ant.resp) : null;
  const txt = f.secoes.flatMap(s=>s.perguntas.filter(q=>q.tipo==="texto"&&a.resp[q.id]).map(q=>[q.t,a.resp[q.id]]));
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#diagnosticos">Diagnósticos</a> / ${esc(cliNome(a.cliente))}</div>`
  + head(esc(f.nome)+" · "+fd(a.data), "Mapa de maturidade — "+esc(cliNome(a.cliente)), "Notas de 1 a 5 por dimensão. Respostas com dados pessoais ficam na ficha do cliente.", `<button class="btn" data-act="ia-diag" data-id="${id}">${ico("spark")} Devolutiva com IA</button><button class="btn" data-act="copiar-diag" data-id="${id}">${ico("copy")} Copiar relatório</button>${r.servs.length||isTD?`<button class="btn primary" data-act="diag-proposta" data-id="${id}">${ico("send")} Gerar proposta</button>`:""}`)
  + `<div class="grid g4" style="margin-bottom:14px"><div class="card" style="display:grid;place-items:center">${gauge(r.pctGeral,{sub:"índice geral",label:pct(r.pctGeral)})}</div>${kpi("Nível de maturidade",nivelMat(r.geral),ra?`anterior: ${nivelMat(ra.geral)}`:"primeira medição","target")}${kpi("Lacunas prioritárias",r.gaps.length,"respostas com nota ≤ 2,5","alert",r.gaps.length?"crit":"ok")}${kpi("Serviços recomendados",isTD?"Trilhas T&D":r.servs.length,"a partir das lacunas","box","g")}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Radar por dimensão</h3>${chartRadar(dims, [{vals:dims.map(d=>r.por[d]),c:"var(--accent)",name:"Atual"}].concat(ra?[{vals:dims.map(d=>ra.por[d]||0),c:"var(--muted)",dash:1,name:"Anterior"}]:[]),{max:5})}</div>
  <div class="card"><h3 style="margin-bottom:10px">Maturidade por dimensão</h3>${dims.sort((x,y)=>r.por[x]-r.por[y]).map(d=>{ const v = r.por[d]; return `<div style="padding:7px 0"><div class="row between small"><b>${esc(d)}</b><span class="row"><span class="num b">${f1(v)}</span><span class="pill ${v<2.6?"p-crit":v<3.4?"p-warn":"p-ok"}">${nivelMat(v)}</span></span></div><div class="bar" style="margin-top:5px"><i style="width:${v/5*100}%;background:${v<2.6?"var(--crit)":v<3.4?"var(--warn)":"var(--ok)"}"></i></div>${isTD?`<p class="xs muted" style="margin-top:4px">${esc((PILARES.find(p=>p.curto===d)||{acoes:{}}).acoes[statusDe((v-1)/4*100)]||"")}</p>`:""}</div>`; }).join("")}</div></div>
  <div class="grid g2"><div class="card"><h3 style="margin-bottom:8px">Lacunas priorizadas</h3>${r.gaps.slice(0,8).map(g=>`<div class="stripe crit" style="margin:8px 0"><div class="small b">${esc(g.q.t)}</div><div class="xs muted">${esc(g.d)} · resposta: ${esc(a.resp[g.q.id])}${g.q.serv?` · sugere <a href="#servico-${g.q.serv}">${esc(servNome(g.q.serv))}</a>`:""}</div></div>`).join("")||'<p class="small muted">Sem lacunas críticas.</p>'}</div>
  <div class="card"><h3 style="margin-bottom:8px">${txt.length?"Respostas abertas":"Serviços recomendados"}</h3>${txt.map(([q,v])=>`<div style="padding:6px 0;border-top:1px solid var(--line)"><div class="xs muted b">${esc(q)}</div><div class="small">${esc(v)}</div></div>`).join("")}${r.servs.map(s=>`<a class="row nowrap card flat hov" href="#servico-${s}" style="text-decoration:none;color:inherit;padding:10px;margin-top:8px">${ico("box")}<div><div class="small b">${esc(servNome(s))}</div><div class="xs muted">${brl((SERV(s)||{}).preco)} · ${esc((SERV(s)||{}).precoModo||"")}</div></div></a>`).join("")}</div></div>`;
}

/* ================= AVALIAÇÕES ================= */
function ciclosCards(L){ return `<div class="grid g2">${L.map(cy=>{ const e = engajCiclo(cy), lib = cy.participantes.filter(p=>cy.av[p].liberado).length; return `<a class="card hov" href="#ciclo-${cy.id}" style="text-decoration:none;color:inherit"><div class="row between"><span class="pill p-v">${esc(cy.modelo)}</span><span class="pill ${cy.status==="Encerrado"?"p-mut":cy.status==="Calibragem"?"p-warn":"p-acc"}">${esc(cy.status)}</span></div><h3 style="margin-top:8px">${esc(cy.nome)}</h3><div class="xs muted">${esc(cliNome(cy.cliente))} · ${cy.participantes.length} participantes · prazo ${fd(cy.prazo)}</div><div class="row between small" style="margin-top:12px"><span>Engajamento</span><b class="num">${pct(e.pct)}</b></div><div class="bar"><i style="width:${e.pct}%;background:${e.pct>=85?"var(--ok)":"var(--warn)"}"></i></div><div class="xs muted" style="margin-top:6px">${e.rec}/${e.esp} avaliações recebidas · ${lib} resultados liberados · pesos gestor ${cy.pesos.gestor}% / auto ${cy.pesos.auto}%</div></a>`; }).join("") || '<div class="empty">Nenhum ciclo.</div>'}</div>`; }
function vAvaliacoes(){
  return head("Avaliação de desempenho","Ciclos 90° / 180° / 360°","Modelo SINAPSE 180°: 7 dimensões, IDS (gestor 70% + auto 30%), ICP e calibragem sem apagar respostas originais.",`<button class="btn primary" data-act="ciclo-novo">${ico("plus")} Novo ciclo</button>`)
  + ciclosCards(fc(S.ciclos))
  + `<div class="card" style="margin-top:14px"><h3>Modelo SINAPSE 180°</h3><div class="grid g4" style="margin-top:10px">${SINAPSE.map(d=>`<div class="stripe acc"><div class="small b">${esc(d.nome)}</div><ul class="xs muted" style="padding-left:16px;margin:4px 0 0">${d.comp.map(c=>`<li>${esc(c)}</li>`).join("")}</ul></div>`).join("")}<div class="stripe ok"><div class="small b">Classificação IDS</div><div class="xs muted">1,00-1,49 Crítico · 1,50-2,49 Em desenvolvimento · 2,50-3,49 Consistente · 3,50-4,49 Alto desempenho · 4,50-5,00 Referência</div><div class="xs muted" style="margin-top:4px">ICP = 100 × [1 − (média |auto − gestor| ÷ 4)]; diferenças ≥ 1 ponto sinalizadas.</div></div></div></div>`;
}
let tabCiclo = "acomp";
function vCiclo(id){
  const cy = S.ciclos.find(x=>x.id===id); if (!cy) return `<div class="empty">Ciclo não encontrado.</div>`;
  const e = engajCiclo(cy), ct = S.contratos.find(c=>c.cliente===cy.cliente&&c.servicos.includes("s_aval"));
  const res = cy.participantes.map(pid=>({p:PES(pid),r:idsPessoa(cy,pid),a:cy.av[pid]})).filter(x=>x.p);
  let body = "";
  if (tabCiclo==="acomp"){ const pend = res.filter(x=>!x.a.dispensado && ((!x.a.gestor && x.a.gestorStatus!=="Dispensada") || (!x.a.auto && x.a.autoStatus!=="Dispensada")));
    const stPillAv = (val, st, extra) => val ? '<span class="pill p-ok">Recebida</span>' : st==="Dispensada" ? '<span class="pill p-mut">Dispensada</span>' : `<span class="pill p-warn">Pendente${extra?" · "+esc(extra):""}</span>`;
    body = `<div class="grid g4" style="margin-bottom:14px">${kpi("Esperadas",e.esp,"auto + gestor","form")}${kpi("Recebidas",e.rec,"","check","ok")}${kpi("Pendentes",e.esp-e.rec,"","clock",e.esp-e.rec?"warn":"ok")}<div class="card" style="display:grid;place-items:center">${gauge(e.pct,{sub:"engajamento (meta 85%)",label:pct(e.pct)})}</div></div>`
    + tbl(["Pessoa","Setor","Autoavaliação","Gestor","Ações"], pend.map(x=>`<tr><td><span class="row nowrap">${avatar(x.p.nome, "", x.p.foto)}<b>${esc(x.p.nome)}</b></span></td><td>${esc((SETOR(x.p.setor)||{}).nome)}</td><td>${stPillAv(x.a.auto, x.a.autoStatus)}</td><td>${stPillAv(x.a.gestor, x.a.gestorStatus, x.p.gestor?pesNome(x.p.gestor):"RH")}</td><td class="r nowrap"><div class="row nowrap" style="gap:6px;justify-content:flex-end"><button class="btn sm" data-act="lembrar" data-id="${x.p.id}" data-c="${id}">${ico("bell",14)} Lembrar</button><button class="btn sm" data-act="ciclo-part-status" data-id="${x.p.id}" data-c="${id}" title="Alterar status">${ico("check",14)} Status</button><button class="btn sm ghost" data-act="pes-edit" data-id="${x.p.id}" title="Editar pessoa">${ico("edit",14)}</button><button class="btn sm ghost" data-act="ciclo-part-del" data-id="${x.p.id}" data-c="${id}" title="Remover do ciclo" aria-label="Remover do ciclo">${ico("trash",14)}</button></div></td></tr>`),{empty:"Todas as avaliações foram recebidas."});
  }
  if (tabCiclo==="result"){ const ok = res.filter(x=>x.r);
    const dist = ["Crítico","Em desenvolvimento","Consistente","Alto desempenho","Referência"].map(n=>({l:n,v:ok.filter(x=>x.r.classe.n===n).length,c:classeIDS([1.2,2,3,4,4.8][["Crítico","Em desenvolvimento","Consistente","Alto desempenho","Referência"].indexOf(n)]).c}));
    const media = SINAPSE.map(d=>avg(ok.map(x=>x.r.por[d.id])));
    body = `<div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Média do time por dimensão</h3>${chartRadar(SINAPSE.map(d=>d.nome.split(" ")[0]+" "+(d.nome.split(" ")[1]&&d.nome.split(" ")[1].length>2?d.nome.split(" ")[1]:"")),[{vals:media,c:"var(--violet)",name:"Time"}])}</div><div class="card"><h3 style="margin-bottom:10px">Distribuição por classificação</h3>${chartDonut(dist,{center:ok.length,sub:"avaliados"})}<p class="xs muted" style="margin-top:12px">Médias por perspectiva só aparecem com ${cy.minRespondentes} ou mais respondentes (RN-04).</p></div></div>`
    + tbl(["Pessoa","Setor",">IDS",">Calibrado","Classificação",">ICP","Liberado",""], ok.sort((a,b)=>b.r.final-a.r.final).map(x=>`<tr class="click" data-act="go" data-r="aval-${id}-${x.p.id}"><td><span class="row nowrap">${avatar(x.p.nome)}<b>${esc(x.p.nome)}</b></span></td><td>${esc((SETOR(x.p.setor)||{}).nome)}</td><td class="r num">${f1(x.r.ids)}</td><td class="r num b">${x.r.calib?f1(x.r.calib.nota):"—"}</td><td><span class="pill" style="background:color-mix(in srgb,${x.r.classe.c} 15%,transparent);color:${x.r.classe.c}">${x.r.classe.n}</span></td><td class="r num">${x.r.icp!=null?Math.round(x.r.icp):"—"}</td><td>${x.a.liberado?'<span class="pill p-ok">Sim</span>':'<span class="pill p-mut">Não</span>'}</td><td>${ico("arrow")}</td></tr>`));
  }
  if (tabCiclo==="calib"){ const ok = res.filter(x=>x.r);
    body = `<div class="banner info"><span>Comitê de calibragem: a nota calibrada é registrada com autor e justificativa obrigatória; as respostas originais permanecem intactas (RN-06).</span></div>` + tbl(["Pessoa",">IDS original",">Nota calibrada","Justificativa",""], ok.map(x=>`<tr><td><b>${esc(x.p.nome)}</b></td><td class="r num">${f1(x.r.ids)}</td><td class="r num b">${x.r.calib?f1(x.r.calib.nota):"—"}</td><td class="small">${x.r.calib?esc(x.r.calib.just)+` <span class="xs muted">(${esc(x.r.calib.autor)}, ${fd(x.r.calib.data)})</span>`:""}</td><td><button class="btn sm" data-act="calibrar" data-c="${id}" data-id="${x.p.id}">Calibrar</button></td></tr>`));
  }
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#avaliacoes">Avaliações</a> / ${esc(cy.nome)}</div>`
  + head(esc(cliNome(cy.cliente))+" · "+esc(cy.modelo), esc(cy.nome), `${esc(cy.periodo)} · prazo ${fd(cy.prazo)} · pesos gestor ${cy.pesos.gestor}% · auto ${cy.pesos.auto}% · pares ${cy.pesos.pares}% · subordinados ${cy.pesos.sub}%`, `<a class="btn" href="#ninebox">${ico("grid")} 9 Box</a><button class="btn" data-act="ia-ciclo" data-id="${id}">${ico("spark")} Resumo com IA</button><button class="btn primary" data-act="ap-fechar-ciclo-modal" data-id="${id}">${ico("send")} Enviar p/ aprovação dos gestores</button>`)
  + (ct && !contratoVigente(ct) ? `<div class="banner crit"><span><b>Contrato do serviço não está vigente.</b> Novos ciclos ficam bloqueados (RN-10, R-C5).</span></div>` : "")
  + `<div class="row" style="margin-bottom:12px">${["Planejamento","Em andamento","Calibragem","Encerrado"].map(s=>`<button class="chip ${cy.status===s?"on":""}" data-act="ciclo-status" data-id="${id}" data-v="${s}">${s}</button>`).join("")}</div>`
  + tabsBar(tabCiclo,[["acomp","Acompanhamento"],["result","Resultados"],["calib","Calibragem"]],"tabciclo") + body;
}
function vAval(cid, pid){
  const cy = S.ciclos.find(x=>x.id===cid), p = PES(pid); if (!cy || !p) return `<div class="empty">Avaliação não encontrada.</div>`;
  const r = idsPessoa(cy,pid), a = cy.av[pid];
  if (!r) return `<div class="empty">A avaliação do gestor ainda não foi recebida.</div>`;
  if (!S._viu || S._viu!==cid+pid){ S._viu = cid+pid; logA("Visualizou resultado individual", p.nome+" · "+cy.nome); }
  const dims = SINAPSE.map(d=>({d, g:a.gestor[d.id], au:a.auto?a.auto[d.id]:null, ids:r.por[d.id]}));
  const fortes = [...dims].sort((x,y)=>y.ids-x.ids).slice(0,2), prios = [...dims].sort((x,y)=>x.ids-y.ids).slice(0,2);
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#ciclo-${cid}">${esc(cy.nome)}</a> / ${esc(p.nome)}</div>`
  + `<div class="card" style="margin-bottom:14px"><div class="row between"><div class="row nowrap" style="gap:14px">${avatar(p.nome,"lg")}<div><h1>${esc(p.nome)}</h1><div class="small muted">${esc(p.cargo)} · ${esc((SETOR(p.setor)||{}).nome)} · gestor ${esc(p.gestor?pesNome(p.gestor):"—")}</div></div></div>
  <div class="row"><button class="btn" data-act="ia-pdi" data-c="${cid}" data-id="${pid}">${ico("spark")} PDI com IA</button><button class="btn" data-act="pdi-de-aval" data-c="${cid}" data-id="${pid}">${ico("route")} Gerar PDI</button>${a.liberado?'<span class="pill p-ok">Liberado ao avaliado</span>':`<button class="btn primary" data-act="liberar" data-c="${cid}" data-id="${pid}">${ico("lock")} Aprovar e liberar</button>`}</div></div></div>`
  + `<div class="grid g4" style="margin-bottom:14px"><div class="card" style="display:grid;place-items:center">${gauge((r.final-1)/4*100,{label:f1(r.final),sub:"IDS "+(r.calib?"calibrado":"(0-5)"),c:r.classe.c})}</div>${kpi("Classificação",r.classe.n,r.calib?"nota original "+f1(r.ids):"","star")}${kpi("ICP",r.icp!=null?Math.round(r.icp):"—","convergência auto × gestor","target",r.icp>=80?"ok":"warn")}${kpi("Pontos cegos",dims.filter(x=>x.au!=null&&Math.abs(x.au-x.g)>=1).length,"diferenças ≥ 1 ponto","alert")}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Auto × gestor por dimensão</h3>${chartRadar(SINAPSE.map(d=>d.nome.split(" ")[0]),[{vals:dims.map(x=>x.g),c:"var(--accent)",name:"Gestor"}].concat(a.auto?[{vals:dims.map(x=>x.au),c:"var(--accent-2)",dash:1,name:"Autoavaliação"}]:[]))}</div>
  <div class="card"><h3 style="margin-bottom:8px">Detalhe por dimensão</h3>${tbl(["Dimensão",">Auto",">Gestor",">IDS",""], dims.map(x=>{ const dif = x.au!=null?Math.abs(x.au-x.g):0; return `<tr><td class="small b">${esc(x.d.nome)}</td><td class="r num">${x.au!=null?f1(x.au):"—"}</td><td class="r num">${f1(x.g)}</td><td class="r num b" style="color:${classeIDS(x.ids).c}">${f1(x.ids)}</td><td>${dif>=1?'<span class="pill p-warn">conversar</span>':""}</td></tr>`; }))}</div></div>
  <div class="grid g3"><div class="card"><h3>Forças</h3>${fortes.map(x=>`<div class="stripe ok" style="margin-top:8px"><div class="small b">${esc(x.d.nome)}</div><div class="xs muted">${esc(x.d.comp[0])}</div></div>`).join("")}</div><div class="card"><h3>Prioridades de desenvolvimento</h3>${prios.map(x=>`<div class="stripe crit" style="margin-top:8px"><div class="small b">${esc(x.d.nome)}</div><div class="xs muted">${esc(x.d.comp.slice(1,3).join("; "))}</div></div>`).join("")}</div><div class="card"><h3>Comentários (anonimizados)</h3>${(a.comentarios||[]).map(c=>`<p class="small" style="margin-top:8px">“${esc(c)}”</p>`).join("")||'<p class="small muted">Sem comentários.</p>'}</div></div>`;
}

/* ================= 9 BOX ================= */
let nbCiclo = null, nbCut = [2.5,3.75];
function nbPos(cy, pid){ const r = idsPessoa(cy,pid); if (!r) return null; const ov = S.ninebox.filter(n=>n.ciclo===cy.id&&n.colab===pid).pop(); if (ov) return {row:ov.row,col:ov.col,ov:true,r};
  const col = r.final<nbCut[0]?0:r.final<nbCut[1]?1:2, pot = cy.av[pid].potencial||2; return {row:3-pot,col,r}; }
function vNinebox(){
  const cys = fc(S.ciclos);
  if (!cys.length) return head("Talentos","Matriz 9 Box",`Eixo X: desempenho (IDS do ciclo). Eixo Y: potencial (comitê). Posição é apoio à conversa, não rótulo nem critério de promoção ou desligamento.`,"") + `<div class="empty">Nenhum ciclo de avaliação para este filtro.</div>`;
  const cy = cys.find(c=>c.id===nbCiclo) || cys[0]; nbCiclo = cy.id;
  const pos = cy.participantes.map(pid=>({p:PES(pid),pos:nbPos(cy,pid)})).filter(x=>x.pos&&x.p);
  const cell = (r,c) => pos.filter(x=>x.pos.row===r&&x.pos.col===c);
  return head("Talentos","Matriz 9 Box",`Eixo X: desempenho (IDS do ciclo). Eixo Y: potencial (comitê). Posição é apoio à conversa, não rótulo nem critério de promoção ou desligamento.`,`<select id="nbSel" style="width:auto" aria-label="Ciclo">${cys.map(c=>`<option value="${c.id}" ${c.id===cy.id?"selected":""}>${esc(c.nome)}</option>`).join("")}</select>`)
  + `<div class="row small" style="margin-bottom:12px"><span class="b">Pontos de corte do IDS:</span> baixo &lt; <input type="number" step=".1" class="mini" style="width:70px" id="cut1" value="${nbCut[0]}" aria-label="Corte baixo"> ≤ médio &lt; <input type="number" step=".1" class="mini" style="width:70px" id="cut2" value="${nbCut[1]}" aria-label="Corte alto"> ≤ alto <span class="xs muted">· mudar os cortes gera nova versão do 9 Box (RN-08)</span></div>
  <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)" id="nbGrid"><div class="card"><div class="nb">
    ${[0,1,2].map(r=>`<div class="nb-axis y">${["Alto","Médio","Baixo"][r]}</div>`+[0,1,2].map(c=>{ const L = cell(r,c); return `<div class="nb-cell" style="background:${nbCor(r,c)}" data-act="nb-q" data-r="${r}" data-c="${c}"><h4>${NINEBOX[r][c].n}<span class="num">${L.length}</span></h4><div class="row" style="gap:4px">${L.map(x=>`<span class="pchip" data-act="nb-move" data-id="${x.p.id}" title="IDS ${f1(x.pos.r.final)}">${avatar(x.p.nome)}${esc(x.p.nome.split(" ")[0])}${x.pos.ov?" ✱":""}</span>`).join("")}</div></div>`; }).join("")).join("")}
    <div></div>${["Baixo","Médio","Alto"].map(l=>`<div class="nb-axis">${l} desempenho</div>`).join("")}
  </div><p class="xs muted" style="margin-top:8px">✱ posição ajustada em comitê, com justificativa registrada. Clique em uma pessoa para mover; clique no quadrante para ver as ações sugeridas.</p></div>
  <div class="stack"><div class="card"><h3>Distribuição</h3>${chartBars(NINEBOX.flat().map((q,i)=>({l:q.n,v:cell(Math.floor(i/3),i%3).length,c:nbCor(Math.floor(i/3),i%3).replace("-soft","")})),{lw:120,bh:18,aria:"Distribuição 9 Box"})}</div>
  <div class="card"><h3>Histórico do comitê</h3>${S.ninebox.filter(n=>n.ciclo===cy.id).slice(-6).reverse().map(n=>`<div style="padding:6px 0;border-top:1px solid var(--line)"><div class="small b">${esc(pesNome(n.colab))} → ${NINEBOX[n.row][n.col].n}</div><div class="xs muted">${fd(n.data)} · ${esc(n.just)}</div></div>`).join("")||'<p class="small muted">Nenhum ajuste.</p>'}</div></div></div>`;
}

/* ================= DISC ================= */
let DRUN = null;
function discScores(ans){ const c = {D:0,I:0,S:0,C:0}; ans.forEach((a,i)=>{ if (!a) return; if (a.m!=null) c[DISC_BLOCOS[i][a.m][1]] += 2; if (a.l!=null) c[DISC_BLOCOS[i][a.l][1]] -= 1; }); const n = DISC_BLOCOS.length; return Object.fromEntries(Object.entries(c).map(([k,v])=>[k,Math.round((v+n)/(3*n)*100)])); }
const discPred = d => Object.entries({D:d.D,I:d.I,S:d.S,C:d.C}).sort((a,b)=>b[1]-a[1]);
function vDisc(){
  if (DRUN) return discRunner();
  const L = fc(S.disc);
  const mapa = L.map(d=>{ const p = PES(d.colab); const x = (d.I+d.S-d.D-d.C)/2, y = (d.D+d.I-d.S-d.C)/2; return {p,d,x,y}; }).filter(m=>m.p);
  return head("Perfil comportamental","DISC","Questionário de escolha forçada, perfis individuais e mapa do time.",`<button class="btn primary" data-act="disc-novo">${ico("plus")} Aplicar DISC</button>`)
  + `<div class="banner warn"><span><b>Uso complementar (RN-14):</b> DISC apoia autoconhecimento e comunicação. Não é critério único de contratação, promoção ou desligamento.</span></div>`
  + `<div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Mapa de perfis do time</h3><svg viewBox="-110 -110 220 220" width="100%" style="max-width:420px;display:block;margin:auto" role="img" aria-label="Mapa DISC">
    <rect x="-100" y="-100" width="100" height="100" fill="${DISC_INFO.D.cor}" opacity=".08"/><rect x="0" y="-100" width="100" height="100" fill="${DISC_INFO.I.cor}" opacity=".08"/><rect x="0" y="0" width="100" height="100" fill="${DISC_INFO.S.cor}" opacity=".08"/><rect x="-100" y="0" width="100" height="100" fill="${DISC_INFO.C.cor}" opacity=".08"/>
    <line x1="-100" x2="100" y1="0" y2="0" stroke="var(--line)"/><line y1="-100" y2="100" x1="0" x2="0" stroke="var(--line)"/>
    ${[["D",-90,-88],["I",80,-88],["S",80,94],["C",-90,94]].map(([k,x,y])=>`<text x="${x}" y="${y}" font-size="13" font-weight="800" fill="${DISC_INFO[k].cor}" font-family="Sora">${k}</text>`).join("")}
    ${mapa.map(m=>`<g><circle cx="${m.x*1.6}" cy="${-m.y*1.6}" r="6" fill="${hashCor(m.p.nome)}" stroke="var(--surface)" stroke-width="2"/><text x="${m.x*1.6+8}" y="${-m.y*1.6+3}" font-size="7.5" fill="var(--ink)">${esc(m.p.nome.split(" ")[0])}</text></g>`).join("")}
  </svg></div><div class="card"><h3 style="margin-bottom:10px">Perfil predominante no time</h3>${chartDonut(["D","I","S","C"].map(k=>({l:DISC_INFO[k].n,v:L.filter(d=>discPred(d)[0][0]===k).length,c:DISC_INFO[k].cor})),{center:L.length,sub:"pessoas"})}</div></div>`
  + tbl(["Pessoa","Cliente","Data","D","I","S","C","Perfil",""], L.map(d=>{ const p = PES(d.colab), pr = discPred(d); return `<tr class="click" data-act="disc-ver" data-id="${d.id}"><td><span class="row nowrap">${avatar(p?p.nome:"?")}<b>${esc(p?p.nome:"—")}</b></span></td><td>${esc(cliNome(d.cliente))}</td><td>${fd(d.data)}</td>${["D","I","S","C"].map(k=>`<td class="num" style="color:${DISC_INFO[k].cor};font-weight:800">${d[k]}</td>`).join("")}<td><span class="pill" style="background:color-mix(in srgb,${DISC_INFO[pr[0][0]].cor} 15%,transparent);color:${DISC_INFO[pr[0][0]].cor}">${pr[0][0]}${pr[1][1]>=pr[0][1]-8?pr[1][0]:""}</span></td><td>${ico("arrow")}</td></tr>`; }));
}
function discRunner(){
  const i = DRUN.i, b = DISC_BLOCOS[i], a = DRUN.ans[i] || {};
  return `<div class="runner"><div class="row between"><span class="small b">DISC · ${esc(pesNome(DRUN.colab))}</span><button class="btn sm ghost" data-act="disc-sair">Sair</button></div><div class="bar" style="margin:8px 0"><i style="width:${(i+1)/DISC_BLOCOS.length*100}%;animation:none;transition:width .3s"></i></div><p class="xs muted">Bloco ${i+1} de ${DISC_BLOCOS.length} · escolha a palavra que MAIS e a que MENOS descreve você</p>
  <div class="card" style="padding:20px;margin-top:12px"><div class="grid" style="grid-template-columns:1fr auto auto;gap:8px;align-items:center"><span class="xs muted b">Palavra</span><span class="xs muted b">Mais</span><span class="xs muted b">Menos</span>${b.map((w,k)=>`<span class="b">${esc(w[0])}</span><button class="opt ${a.m===k?"on":""}" style="padding:8px 14px" data-act="disc-m" data-k="${k}" aria-label="Mais: ${esc(w[0])}">✓</button><button class="opt ${a.l===k?"on":""}" style="padding:8px 14px" data-act="disc-l" data-k="${k}" aria-label="Menos: ${esc(w[0])}">✕</button>`).join("")}</div></div>
  <div class="row between" style="margin-top:14px"><button class="btn" data-act="disc-prev" ${i===0?"disabled":""}>${ico("back")} Anterior</button>${i<DISC_BLOCOS.length-1?`<button class="btn primary" data-act="disc-next" ${a.m!=null&&a.l!=null?"":"disabled"}>Próximo ${ico("arrow")}</button>`:`<button class="btn green" data-act="disc-fim" ${a.m!=null&&a.l!=null?"":"disabled"}>Ver perfil ${ico("check")}</button>`}</div></div>`;
}
function discModal(d){
  const p = PES(d.colab), pr = discPred(d), k = pr[0][0], k2 = pr[1][0], I = DISC_INFO[k];
  modal(`<div class="row between"><div class="row nowrap">${avatar(p?p.nome:"?","lg")}<div><h2>${esc(p?p.nome:"")}</h2><div class="small muted">Perfil ${k}${pr[1][1]>=pr[0][1]-8?k2:""} · ${I.n}</div></div></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  ${chartBars(["D","I","S","C"].map(x=>({l:DISC_INFO[x].n,v:d[x],c:DISC_INFO[x].cor})),{max:100,lw:110,aria:"Fatores DISC"})}
  <div class="grid g2"><div class="stripe ok"><div class="small b">Pontos fortes</div><p class="small">${I.f}</p></div><div class="stripe warn"><div class="small b">Pontos de atenção</div><p class="small">${I.a}</p></div><div class="stripe acc"><div class="small b">Como se comunicar</div><p class="small">${I.com}</p></div><div class="stripe acc"><div class="small b">Motivadores · Estresse</div><p class="small">${I.mot} Sob pressão: ${I.est}</p></div></div>
  <p class="xs muted">Ferramenta de autoconhecimento. Não usar como critério único de decisão (RN-14).</p>`, true);
}

/* ================= COMPETÊNCIAS E CARGOS ================= */
let tabComp = "bib", mxSelId = null;
function ensureMatrizes(){
  if (!Array.isArray(S.matrizes)) S.matrizes = [];
  if (!S.matrizes.length){
    const cgsCom = (S.cargos||[]).filter(g => g.comps && Object.keys(g.comps).length);
    const compIds = [...new Set(cgsCom.flatMap(g => Object.keys(g.comps||{})))];
    const valores = {};
    cgsCom.forEach(g => Object.entries(g.comps||{}).forEach(([cid,v])=>{ if(v) valores[g.id+"::"+cid] = v; }));
    S.matrizes.push({
      id: "mx_padrao", nome: "Matriz padrão", cliente: "",
      eixoX: "comp", cargos: cgsCom.map(g=>g.id), comps: compIds, valores
    });
  }
  return S.matrizes;
}
function fcMatrizes(){
  const all = ensureMatrizes();
  return S.clienteSel ? all.filter(m => !m.cliente || m.cliente === S.clienteSel) : all;
}
function vCompetencias(){
  const cgs = fcCargos(S.cargos); let body = "";
  if (tabComp==="bib") body = `<div class="grid g3">${COMPETENCIAS.map(c=>`<div class="card"><div class="row between"><h3>${esc(c.nome)}</h3><span class="pill ${c.tipo==="Liderança"?"p-v":c.tipo==="Técnica"?"p-acc":c.tipo==="Resultado"?"p-g":"p-mut"}">${c.tipo}</span></div><p class="small muted" style="margin-top:6px">${esc(c.def)}</p><ul class="xs" style="padding-left:16px;margin:8px 0 0">${c.ind.map(i=>`<li>${esc(i)}</li>`).join("")}</ul><div class="xs muted" style="margin-top:8px">Níveis 1 (iniciante) a 5 (referência)</div></div>`).join("")}</div>`;
  if (tabComp==="matriz"){
    const mxs = fcMatrizes();
    const mx = mxs.find(m=>m.id===mxSelId) || mxs[0] || null;
    if (mx) mxSelId = mx.id;
    const mxCargos = mx ? (mx.cargos||[]).map(id=>S.cargos.find(g=>g.id===id)).filter(Boolean) : [];
    const mxComps = mx ? (mx.comps||[]).map(id=>COMPETENCIAS.find(c=>c.id===id)).filter(Boolean) : [];
    const swapped = mx && mx.eixoX === "cargo";
    const xLabel = swapped ? "Cargos (eixo X)" : "Competências (eixo X)";
    const yLabel = swapped ? "Competências (eixo Y)" : "Cargos (eixo Y)";

    const topBar = `<div class="row between" style="margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        ${mxs.map(m=>`<button class="chip ${mx&&m.id===mx.id?"on":""}" data-act="mx-sel" data-id="${esc(m.id)}">${esc(m.nome)}${!m.cliente?' <span class="xs muted">· Global</span>':""}</button>`).join("")}
        <button class="btn sm primary" data-act="mx-nova">${ico("plus",14)} Nova matriz</button>
      </div>
      ${mx?`<div class="row" style="gap:6px">
        <button class="btn sm" data-act="mx-swap" data-id="${esc(mx.id)}" title="Inverter eixo X e eixo Y">⇄ Trocar eixos (${swapped?"Cargos × Comp.":"Comp. × Cargos"})</button>
        <button class="btn sm" data-act="mx-edit" data-id="${esc(mx.id)}">${ico("edit",14)} Editar</button>
        <button class="btn sm danger" data-act="mx-del" data-id="${esc(mx.id)}">${ico("trash",14)} Remover</button>
      </div>`:""}
    </div>`;

    const poolPanel = `<div class="stack" style="gap:12px">
      <div class="card">
        <div class="row between" style="margin-bottom:8px"><h3>Competências disponíveis</h3><span class="xs muted">Arraste para a matriz</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${COMPETENCIAS.map(c=>{
          const inMx = mx && (mx.comps||[]).includes(c.id);
          return `<div class="tag" draggable="true" data-mx-drag="comp" data-id="${esc(c.id)}" style="cursor:grab;user-select:none;display:inline-flex;align-items:center;gap:5px;padding:5px 9px;${inMx?"border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent)":""}" title="Arraste para adicionar à matriz">
            <span>⋮⋮</span><span>${esc(c.nome)}</span>
            ${mx&&!inMx?`<button type="button" class="btn icon ghost" style="padding:0 2px;height:auto;font-size:12px" data-act="mx-add-item" data-t="comp" data-id="${esc(c.id)}" title="Adicionar">+</button>`:""}
          </div>`;
        }).join("")}</div>
      </div>
      <div class="card">
        <div class="row between" style="margin-bottom:8px"><h3>Cargos disponíveis</h3><span class="xs muted">Arraste para a matriz</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${cgs.length ? cgs.map(g=>{
          const inMx = mx && (mx.cargos||[]).includes(g.id);
          return `<div class="tag" draggable="true" data-mx-drag="cargo" data-id="${esc(g.id)}" style="cursor:grab;user-select:none;display:inline-flex;align-items:center;gap:5px;padding:5px 9px;${inMx?"border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent)":""}" title="Arraste para adicionar à matriz">
            <span>⋮⋮</span><span>${esc(g.nome)}</span>
            ${mx&&!inMx?`<button type="button" class="btn icon ghost" style="padding:0 2px;height:auto;font-size:12px" data-act="mx-add-item" data-t="cargo" data-id="${esc(g.id)}" title="Adicionar">+</button>`:""}
          </div>`;
        }).join("") : '<span class="xs muted">Nenhum cargo cadastrado.</span>'}</div>
      </div>
    </div>`;

    let matrixHtml = "";
    if (!mx){
      matrixHtml = `<div class="card"><div class="empty">Crie uma nova matriz para começar.</div></div>`;
    } else {
      const cellVal = (gid, cid) => {
        const k = gid+"::"+cid;
        if (mx.valores && mx.valores[k] != null) return mx.valores[k];
        const g = S.cargos.find(x=>x.id===gid);
        return (g && g.comps && g.comps[cid]) || 0;
      };
      let tableHtml = "";
      if (!mxCargos.length || !mxComps.length){
        tableHtml = `<div class="empty" style="padding:36px 16px;border:2px dashed var(--line);border-radius:12px">
          <b>Solte competências e cargos aqui</b>
          <div class="xs muted" style="margin-top:6px">Arraste itens dos painéis ao lado para montar esta matriz (${xLabel} × ${yLabel}).</div>
        </div>`;
      } else if (!swapped){
        tableHtml = tbl(
          ["Cargo \\ Competência", ...mxComps.map(c=>`<span class="row nowrap" style="gap:4px;justify-content:center">${esc(c.nome)}<button type="button" class="btn icon ghost" style="padding:0 2px;height:auto;font-size:11px" data-act="mx-rm-item" data-t="comp" data-id="${esc(c.id)}" title="Remover da matriz">✕</button></span>`)],
          mxCargos.map(g=>`<tr>
            <td class="b"><div class="row between nowrap" style="gap:6px"><span>${esc(g.nome)}<div class="xs muted">${g.cliente&&!g.global?esc(cliNome(g.cliente)):"Global"}</div></span><button type="button" class="btn icon ghost" style="padding:0 3px;height:auto;font-size:11px" data-act="mx-rm-item" data-t="cargo" data-id="${esc(g.id)}" title="Remover cargo">✕</button></div></td>
            ${mxComps.map(c=>{ const v = cellVal(g.id, c.id); return `<td style="text-align:center"><button class="pill ${v>=4?"p-acc":v?"p-mut":""}" style="border:0;cursor:pointer;min-width:32px" data-act="mx-set" data-m="${esc(mx.id)}" data-g="${esc(g.id)}" data-c="${esc(c.id)}">${v||"·"}</button></td>`; }).join("")}
          </tr>`)
        );
      } else {
        tableHtml = tbl(
          ["Competência \\ Cargo", ...mxCargos.map(g=>`<span class="row nowrap" style="gap:4px;justify-content:center">${esc(g.nome)}<button type="button" class="btn icon ghost" style="padding:0 2px;height:auto;font-size:11px" data-act="mx-rm-item" data-t="cargo" data-id="${esc(g.id)}" title="Remover da matriz">✕</button></span>`)],
          mxComps.map(c=>`<tr>
            <td class="b"><div class="row between nowrap" style="gap:6px"><span>${esc(c.nome)}<div class="xs muted">${esc(c.tipo)}</div></span><button type="button" class="btn icon ghost" style="padding:0 3px;height:auto;font-size:11px" data-act="mx-rm-item" data-t="comp" data-id="${esc(c.id)}" title="Remover competência">✕</button></div></td>
            ${mxCargos.map(g=>{ const v = cellVal(g.id, c.id); return `<td style="text-align:center"><button class="pill ${v>=4?"p-acc":v?"p-mut":""}" style="border:0;cursor:pointer;min-width:32px" data-act="mx-set" data-m="${esc(mx.id)}" data-g="${esc(g.id)}" data-c="${esc(c.id)}">${v||"·"}</button></td>`; }).join("")}
          </tr>`)
        );
      }
      matrixHtml = `<div class="card" data-mx-drop="${esc(mx.id)}" style="min-height:260px;transition:background .15s,outline .15s">
        <div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:6px">
          <div><h3>${esc(mx.nome)}</h3><div class="xs muted">${xLabel} · ${yLabel} · Clique em uma célula para ajustar o nível esperado (1 a 5).</div></div>
          <span class="tag">${mxCargos.length} cargos × ${mxComps.length} competências</span>
        </div>
        ${tableHtml}
      </div>`;
    }

    body = topBar + `<div class="grid" style="grid-template-columns:minmax(240px,1fr) minmax(0,2.3fr);gap:14px;align-items:start">${poolPanel}${matrixHtml}</div>`;
  }
  if (tabComp==="gap"){
    const realAv = (g) => {
      const cys = S.ciclos.filter(cy => (!g.cliente || g.global || cy.cliente === g.cliente) && (!S.clienteSel || cy.cliente === S.clienteSel));
      const ids = cys.flatMap(cy => cy.participantes.map(pid => idsPessoa(cy, pid)).filter(Boolean));
      return ids.length ? avg(ids.map(r => r.final)) : null;
    };
    body = cgs.length ? cgs.map(g=>{
      const comps = Object.entries(g.comps||{});
      const medReal = realAv(g);
      const atual = comps.map(([cid,esp])=>({c:COMPETENCIAS.find(c=>c.id===cid), esp:+esp, at:medReal!=null?Math.round(medReal*10)/10:null})).filter(x=>x.c);
      return `<div class="card" style="margin-bottom:12px"><div class="card-h"><h3>${esc(g.nome)} · ${g.cliente&&!g.global?esc(cliNome(g.cliente)):"Global (todos os clientes)"}</h3><span class="xs muted">${medReal!=null?"média real das avaliações × esperado":"sem avaliações registradas ainda"}</span></div>${atual.length ? atual.map(x=>{ const gap = x.at!=null ? Math.round((x.esp-x.at)*10)/10 : null; return `<div class="row nowrap small" style="padding:5px 0"><span style="width:180px" class="b">${esc(x.c.nome)}</span><div class="bar" style="flex:1;position:relative"><i style="width:${x.at!=null?x.at/5*100:0}%;background:${gap==null?"var(--muted)":gap>0?"var(--warn)":"var(--ok)"}"></i></div><span class="num" style="width:90px;text-align:right">${x.at!=null?x.at:"—"} / ${x.esp}</span>${gap==null?'<span class="pill p-mut">aguardando</span>':gap>0?`<span class="pill p-warn">gap ${gap}</span>`:'<span class="pill p-ok">ok</span>'}</div>`; }).join("") : '<p class="xs muted">Defina os níveis esperados na aba Matriz cargo × competência.</p>'}</div>`;
    }).join("") : '<div class="empty">Cadastre cargos na aba Cargos e registre avaliações de desempenho para calcular gaps reais.</div>';
  }
  if (tabComp==="cargos") body = `<div class="row" style="margin-bottom:10px"><button class="btn sm primary" data-act="cargo-novo">${ico("plus")} Cargo</button></div>` + tbl(["Cargo","Abrangência / Cliente","Nível","CBO",">Mín",">Médio",">Máx",""], cgs.map(g=>`<tr><td class="b">${esc(g.nome)}</td><td>${g.cliente&&!g.global?esc(cliNome(g.cliente)):'<span class="pill p-acc">Global (todos)</span>'}</td><td>${esc(g.nivel)}</td><td>${esc(g.cbo)}</td><td class="r num">${brl(g.faixaMin)}</td><td class="r num b">${brl(g.faixaMid)}</td><td class="r num">${brl(g.faixaMax)}</td><td><div class="row nowrap" style="gap:4px"><button class="btn sm ghost" data-act="cargo-edit" data-id="${g.id}" title="Editar cargo">${ico("edit")}</button><button class="btn sm ghost" data-act="cargo-del" data-id="${g.id}" title="Remover cargo">${ico("trash")}</button></div></td></tr>`));
  if (tabComp==="sal"){ const rows = S.salarios.filter(s=>!S.clienteSel||(PES(s.colab)||{}).cliente===S.clienteSel).map(s=>({...s,g:S.cargos.find(c=>c.id===s.cargo),p:PES(s.colab)})).filter(x=>x.g&&x.p);
    const abaixo = rows.filter(x=>x.salario<x.g.faixaMin), impacto = sum(abaixo,x=>x.g.faixaMin-x.salario);
    const crs = rows.map(x=>x.g.faixaMid>0?x.salario/x.g.faixaMid:0).filter(v=>v>0);
    body = `<div class="grid g3" style="margin-bottom:14px">${kpi("Compa-ratio médio",crs.length?f1(avg(crs)*100)+"%":"—","salário ÷ ponto médio","target")}${kpi("Abaixo da faixa",abaixo.length,"pessoas abaixo do mínimo","alert",abaixo.length?"warn":"ok")}${kpi("Impacto para enquadrar",brl(impacto)+"/mês",brl(impacto*13.33)+"/ano com encargos simplificados","money")}</div>`
    + tbl(["Pessoa","Cargo",">Salário",">Faixa","Posição na faixa",">Compa-ratio",""], rows.map(x=>{ const span = x.g.faixaMax-x.g.faixaMin; const pos = span>0 ? (x.salario-x.g.faixaMin)/span*100 : (x.salario>=x.g.faixaMin?100:0); const cr = x.g.faixaMid>0 ? x.salario/x.g.faixaMid*100 : 0; return `<tr><td class="b">${esc(x.p.nome)}</td><td>${esc(x.g.nome)}</td><td class="r num">${brl(x.salario)}</td><td class="r small num">${brlK(x.g.faixaMin)}–${brlK(x.g.faixaMax)}</td><td style="min-width:140px"><div class="bar" style="position:relative;overflow:visible"><i style="width:${Math.max(2,Math.min(100,pos))}%;background:${pos<0?"var(--crit)":pos>100?"var(--warn)":"var(--accent)"}"></i></div></td><td class="r num b" style="color:${cr&&cr<90?"var(--crit)":cr>110?"var(--warn)":"inherit"}">${cr?Math.round(cr)+"%":"—"}</td><td><div class="row nowrap" style="gap:4px"><button class="btn sm ghost" data-act="sal-edit" data-id="${esc(x.id)}" title="Editar salário">${ico("edit")}</button><button class="btn sm ghost" data-act="sal-del" data-id="${esc(x.id)}" title="Remover salário">${ico("trash")}</button></div></td></tr>`; })); }
  return head("Competências e cargos","Competências, cargos e salários","Biblioteca, matriz cargo × competência, gaps, descrição de cargos e faixas salariais (compa-ratio).","")
  + tabsBar(tabComp,[["bib","Biblioteca"],["matriz","Matriz cargo × competência"],["gap","Gaps"],["cargos","Cargos"],["sal","Cargos e salários"]],"tabcomp") + body;
}

/* ================= T&D E PDI ================= */
let tabTD = "lnt";
function turmasTbl(L){ return tbl(["Tema","Cliente","Data",">Carga","Modalidade",">Custo","Presença",">Reação","Kirkpatrick"], L.map(t=>`<tr class="click" data-act="tr-edit" data-id="${t.id}"><td class="b">${esc(t.tema)}${t.obrig?' <span class="pill p-warn">Obrigatório</span>':""}</td><td>${esc(cliNome(t.cliente))}</td><td>${fd(t.data)}</td><td class="r num">${t.carga}h</td><td>${esc(t.modalidade)}</td><td class="r num">${brl(t.custo)}</td><td class="num">${t.presentes}/${t.inscritos}</td><td class="r num b">${t.reacao!=null?f1(t.reacao):"—"}</td><td><div class="row nowrap" style="gap:3px">${[t.reacao!=null,t.aprendizagem!=null,t.comportamento!=null,!!t.resultado].map((ok,i)=>`<span class="pill ${ok?"p-ok":"p-mut"}" title="Nível ${i+1}">${i+1}</span>`).join("")}</div></td></tr>`)); }
function pdiTbl(L){ return tbl(["Pessoa","Competência","Objetivo","Ações 70/20/10","Avanço","Revisão",""], L.map(p=>{ const av = p.acoes.length ? p.acoes.filter(a=>a.status==="Concluída").length/p.acoes.length*100 : 0; return `<tr class="click" data-act="pdi-abrir" data-id="${p.id}"><td><span class="row nowrap">${avatar(pesNome(p.colab))}<b>${esc(pesNome(p.colab))}</b></span></td><td>${esc((COMPETENCIAS.find(c=>c.id===p.competencia)||{}).nome||"—")}</td><td class="small">${esc(p.objetivo)}</td><td>${[70,20,10].map(t=>`<span class="tag">${t}: ${p.acoes.filter(a=>a.tipo===t).length}</span>`).join(" ")}</td><td style="min-width:90px"><div class="bar"><i style="width:${av}%;background:var(--accent-2)"></i></div><span class="xs num">${pct(av)}</span></td><td>${fd(p.revisao)} ${dias(p.revisao)<0?'<span class="pill p-crit">vencida</span>':""}</td><td>${ico("arrow")}</td></tr>`; }),{empty:"Nenhum PDI."}); }
function lnt(){
  const N = [];
  S.ciclos.filter(cy=>!S.clienteSel||cy.cliente===S.clienteSel).forEach(cy => { const ok = cy.participantes.map(pid=>idsPessoa(cy,pid)).filter(Boolean); SINAPSE.forEach(d => { const m = avg(ok.map(r=>r.por[d.id])); if (m<3.2) N.push({nec:d.nome,orig:"Avaliação: "+cy.nome,pub:cliNome(cy.cliente)+" · "+ok.filter(r=>r.por[d.id]<3).length+" pessoas",crit:m<2.6?"Alta":"Média",acao:"Trilha de "+d.nome.toLowerCase(),v:m}); }); });
  fc(S.aplicacoes).forEach(a => { const r = apurar(formById(a.form),a.resp); Object.entries(r.por).filter(([d,v])=>v<2.6).forEach(([d,v])=>N.push({nec:d,orig:"Diagnóstico: "+formById(a.form).nome,pub:cliNome(a.cliente),crit:"Alta",acao:r.servs[0]?servNome(r.servs[0]):"Plano da dimensão",v})); });
  fc(S.pdis).forEach(p => { const c = COMPETENCIAS.find(x=>x.id===p.competencia); if (c) N.push({nec:c.nome,orig:"PDI",pub:pesNome(p.colab),crit:"Média",acao:"Curso/mentoria vinculado ao PDI",v:3}); });
  return N.sort((a,b)=>a.v-b.v);
}
function vTD(){
  const T = fc(S.treinamentos), P = fc(S.pdis); let body = "";
  const hc = sum(S.clientes.filter(c=>!S.clienteSel||c.id===S.clienteSel),c=>c.colab), horas = sum(T,t=>t.carga*t.presentes);
  if (tabTD==="lnt"){ const N = lnt(); body = `<p class="small muted" style="margin-bottom:10px">Consolida lacunas de avaliações, diagnósticos e PDIs, priorizadas por criticidade.</p>` + tbl(["Necessidade","Origem","Público","Criticidade","Ação sugerida"], N.map(n=>`<tr><td class="b">${esc(n.nec)}</td><td class="small">${esc(n.orig)}</td><td class="small">${esc(n.pub)}</td><td><span class="pill ${n.crit==="Alta"?"p-crit":"p-warn"}">${n.crit}</span></td><td class="small">${esc(n.acao)}</td></tr>`)); }
  if (tabTD==="turmas") body = `<div class="row" style="margin-bottom:10px"><button class="btn sm primary" data-act="tr-novo">${ico("plus")} Turma / treinamento</button></div>` + turmasTbl(T);
  if (tabTD==="eficacia") body = `<div class="grid g4" style="margin-bottom:14px">${[["1 · Reação","reacao",v=>f1(v)+"/10"],["2 · Aprendizagem","aprendizagem",v=>pct(v)],["3 · Comportamento","comportamento",v=>pct(v)]].map(([l,k,fm])=>{ const vs = T.filter(t=>t[k]!=null).map(t=>t[k]); return kpi(l,vs.length?fm(avg(vs)):"—",`${vs.length} de ${T.length} turmas medidas`,"target"); }).join("")}${kpi("4 · Resultado",T.filter(t=>t.resultado).length,"turmas com indicador de negócio","chart","g")}</div>` + T.filter(t=>t.resultado||t.comportamento!=null).map(t=>`<div class="card flat" style="margin-bottom:8px"><div class="row between"><b>${esc(t.tema)}</b><span class="tag">${esc(cliNome(t.cliente))}</span></div><p class="small" style="margin-top:4px">Aplicação no trabalho: <b>${t.comportamento!=null?pct(t.comportamento):"—"}</b> · Resultado: ${esc(t.resultado||"pesquisa pós 90 dias pendente")}</p></div>`).join("");
  if (tabTD==="pdi") body = `<div class="row" style="margin-bottom:10px"><button class="btn sm primary" data-act="pdi-novo">${ico("plus")} PDI</button><span class="xs muted">Todo PDI tem ao menos uma ação, responsável e prazo; revisão trimestral (RN-11).</span></div>` + pdiTbl(P);
  if (tabTD==="feedback") body = `<div class="row" style="margin-bottom:10px"><button class="btn sm primary" data-act="fb-novo">${ico("plus")} Registro de 1:1</button></div>` + tbl(["Data","Pessoa","Tópicos","Combinados","Humor"], fc(S.feedbacks).map(f=>`<tr><td>${fd(f.data)}</td><td class="b">${esc(pesNome(f.colab))}</td><td class="small">${esc(f.topicos)}</td><td class="small">${esc(f.acoes)}</td><td><span class="pill ${f.humor==="Positivo"?"p-ok":f.humor==="Neutro"?"p-mut":"p-warn"}">${esc(f.humor)}</span></td></tr>`))
    + `<h3 style="margin:16px 0 8px">Mentorias</h3>` + tbl(["Mentor","Mentorado","Cliente","Objetivo","Sessões",">Horas"], fc(S.mentorias).map(m=>`<tr><td>${esc(m.mentor)}</td><td class="b">${esc(m.mentorado)}</td><td>${esc(cliNome(m.cliente))}</td><td class="small">${esc(m.objetivo)}</td><td><div class="bar"><i style="width:${m.realizadas/m.sessoes*100}%"></i></div><span class="xs num">${m.realizadas}/${m.sessoes}</span></td><td class="r num">${m.horas}</td></tr>`));
  return head("T&D, PDI e DHO","Treinamento, desenvolvimento e PDI","Do levantamento de necessidades à eficácia (Kirkpatrick 1-4) e aos PDIs 70/20/10.","")
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Horas de treinamento/colab.",f1(horas/(hc||1)),`${Math.round(horas)}h totais`,"grad")}${kpi("Investimento",brlK(sum(T,t=>t.custo)),`${T.length} turmas`,"money")}${kpi("Cobertura de PDI",pct(P.length/(fc(S.colaboradores).length||1)*100),`${P.length} PDIs ativos`,"route","g")}${kpi("Obrigatórios a vencer",T.filter(t=>t.obrig&&t.validade&&dias(t.validade)<=45).length,"próximos 45 dias","alert","warn")}</div>`
  + tabsBar(tabTD,[["lnt","LNT"],["turmas","Turmas e presença"],["eficacia","Eficácia"],["pdi","PDI"],["feedback","1:1 e mentoria"]],"tabtd") + body;
}

/* ================= NR-01 E CLIMA ================= */
let tabNR = "nr01", nrCli = null;
const riscoV = (dim, v) => dim===0 ? v : 6 - v;
const riscoN = r => r>=3.5?{n:"Alto",c:"var(--crit)",b:"var(--crit-soft)"}:r>=2.75?{n:"Moderado",c:"var(--warn)",b:"var(--warn-soft)"}:{n:"Baixo",c:"var(--ok)",b:"var(--ok-soft)"};
function vNR(){
  let body = "";
  if (tabNR==="nr01"){
    const L = fc(S.nr01); const nr = L.find(x=>x.cliente===nrCli) || L[0];
    if (!nr) body = `<div class="empty">Nenhum inventário NR-01 para este filtro.</div>`;
    else { nrCli = nr.cliente;
      const val = nr.setores.filter(s=>s.n>=5);
      const inv = val.flatMap(s=>s.v.map((v,i)=>({s:s.nome,d:NR01_DIMS[i],r:riscoV(i,v)}))).filter(x=>x.r>=2.75).sort((a,b)=>b.r-a.r);
      body = `<div class="row between" style="margin-bottom:12px"><div class="row">${L.map(x=>`<button class="chip ${x.cliente===nr.cliente?"on":""}" data-act="nr-cli" data-v="${x.cliente}">${esc(cliNome(x.cliente))}</button>`).join("")}</div><div class="row"><span class="small muted">${esc(nr.instrumento)} · v${nr.versao} · ${fd(nr.data)}</span><button class="btn sm" data-act="nr-versao" data-v="${nr.cliente}">${ico("lock")} Emitir versão com hash</button></div></div>
      <div class="banner info"><span>Respostas por token individual, sem vínculo com o nome. Departamentos com menos de 5 respondentes ficam ocultos (k≥5). Valide o texto normativo e prazos vigentes com o MTE.</span></div>
      <div class="card" style="margin-bottom:14px"><h3 style="margin-bottom:10px">Mapa de calor de risco por departamento</h3><div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>Departamento</th><th class="r">n</th>${NR01_DIMS.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody>${nr.setores.map(s=>`<tr><td class="b">${esc(s.nome)}</td><td class="r num">${s.n}</td>${s.n<5?`<td colspan="${NR01_DIMS.length}" class="muted small" style="text-align:center">${ico("lock",13)} Oculto: menos de 5 respondentes (k≥5)</td>`:s.v.map((v,i)=>{ const rk = riscoN(riscoV(i,v)); return `<td class="h num" style="background:${rk.b};color:${rk.c}" title="${rk.n}">${f1(riscoV(i,v))}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div><p class="xs muted" style="margin-top:6px">Índice de risco 1-5 (Demandas: quanto maior, pior; demais dimensões invertidas). ≥3,5 alto · ≥2,75 moderado.</p></div>
      <div class="grid g2"><div class="card"><h3 style="margin-bottom:8px">Inventário de riscos</h3>${inv.slice(0,8).map(x=>{ const rk = riscoN(x.r); return `<div class="row between" style="padding:6px 0;border-top:1px solid var(--line)"><span class="small"><b>${esc(x.d)}</b> · ${esc(x.s)}</span><span class="row"><span class="num small b">${f1(x.r)}</span><span class="pill" style="background:${rk.b};color:${rk.c}">${rk.n}</span><button class="btn sm ghost" data-act="nr-acao" data-v="${nr.cliente}" data-r="${esc(x.d+" — "+x.s)}" style="padding:2px 6px">${ico("plus",13)}</button></span></div>`; }).join("")||'<p class="small muted">Sem riscos moderados ou altos.</p>'}</div>
      <div class="card"><div class="card-h"><h3>Plano de ação</h3><button class="btn sm" data-act="ia-nr" data-v="${nr.cliente}">${ico("spark")} Sugerir com IA</button></div>${tbl(["Risco","Ação","Responsável","Prazo","Status"], nr.acoes.map((a,i)=>`<tr><td class="small b">${esc(a.risco)}</td><td class="small">${esc(a.acao)}</td><td class="small">${esc(a.resp)}</td><td>${fd(a.prazo)}</td><td><select class="mini" data-act="nr-st" data-v="${nr.cliente}" data-i="${i}" aria-label="Status">${["A fazer","Em andamento","Concluída"].map(s=>`<option ${a.status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`),{empty:"Use + no inventário para criar ações."})}${nr.hashes?`<div class="xs muted" style="margin-top:8px">${nr.hashes.map(h=>`v${h.v} · ${fd(h.data)} · SHA-256 ${esc(h.h.slice(0,24))}…`).join("<br>")}</div>`:""}</div></div>`; }
  }
  if (tabNR==="clima"){ const L = fc(S.clima);
    body = `<div class="grid g2">${L.map(c=>{ const e = c.enps.prom-c.enps.detr; return `<div class="card"><div class="card-h"><div><h3>${esc(cliNome(c.cliente))}</h3><div class="xs muted">Ciclo ${esc(c.ciclo)} · ${c.resp}/${c.convidados} respostas (${pct(c.resp/c.convidados*100)})</div></div><button class="btn sm" data-act="aplicar-form" data-f="f_clima" data-c="${c.cliente}">Novo pulso</button></div>
      <div class="row nowrap" style="gap:18px;align-items:center"><div style="text-align:center">${gauge((e+100)/2,{label:(e>0?"+":"")+e,sub:"eNPS",c:e>=30?"var(--ok)":e>=0?"var(--warn)":"var(--crit)",w:140})}<div class="xs muted">${c.enps.prom}% promotores · ${c.enps.detr}% detratores</div></div><div style="flex:1;min-width:0">${Object.entries(c.dims).map(([d,v])=>`<div class="row nowrap small" style="padding:3px 0"><span style="width:110px">${esc(d)}</span><div class="bar" style="flex:1"><i style="width:${v/5*100}%;background:${v<3?"var(--crit)":v<3.5?"var(--warn)":"var(--ok)"}"></i></div><b class="num" style="width:32px;text-align:right">${f1(v)}</b></div>`).join("")}</div></div>
      <div style="margin-top:8px">${chartLine(c.hist.concat([e]).map((v,i,a)=>({l:i===a.length-1?"atual":"t-"+(a.length-1-i),v})),{h:110,min:-50,max:80,labels:true,aria:"Tendência do eNPS"})}</div></div>`; }).join("")}</div>`; }
  return head("DHO, cultura e saúde","NR-01 (riscos psicossociais) e clima","Inventário com matriz de risco, mapa de calor por departamento e plano de ação; clima e eNPS por cliente.","")
  + tabsBar(tabNR,[["nr01","NR-01"],["clima","Clima e eNPS"]],"tabnr") + body;
}

/* ================= ANALYTICS ================= */
function vAnalytics(){
  const pl = pipeline(), hs30 = S.horas.filter(h=>dias(h.data)>=-30), util = sum(hs30.filter(h=>h.faturavel),h=>h.horas)/132*100;
  const enpsM = avg(S.clima.map(c=>c.enps.prom-c.enps.detr)), nps = S.npsConsultor, npsC = (nps.filter(v=>v>=9).length-nps.filter(v=>v<=6).length)/nps.length*100;
  const cyAll = S.ciclos.map(engajCiclo), idsAll = S.ciclos.flatMap(cy=>cy.participantes.map(p=>idsPessoa(cy,p)).filter(Boolean));
  const IND = [
   ["Receita recorrente (MRR)","Soma de contratos recorrentes vigentes",brl(mrr()),"Consultor"],["Pipeline ponderado","Σ valor × probabilidade",brl(pl.pond),"Consultor"],
   ["Taxa de conversão","Ganhos ÷ (ganhos + perdidos)",pct(conversao()),"Consultor"],["Rentabilidade média","(Receita − custo de horas) ÷ receita",pct(avg(S.clientes.map(c=>{const r=receitaCliente(c.id);return r?(r-custoHorasCliente(c.id))/r*100:null;}).filter(v=>v!=null))),"Consultor"],
   ["Utilização de horas","Horas faturáveis ÷ horas disponíveis (30d)",pct(util),"Consultor"],["Engajamento dos ciclos","Respostas recebidas ÷ esperadas",pct(avg(cyAll.map(e=>e.pct))),"Projeto"],
   ["IDS médio (SINAPSE)","Gestor 70% + auto 30%",f1(avg(idsAll.map(r=>r.final))),"Pessoa/Time"],["ICP médio","100 × [1 − média|auto−gestor| ÷ 4]",Math.round(avg(idsAll.filter(r=>r.icp!=null).map(r=>r.icp))),"Pessoa/Time"],
   ["Horas de treinamento/colab.","Horas ÷ headcount",f1(sum(S.treinamentos,t=>t.carga*t.presentes)/sum(S.clientes.filter(c=>c.status==="Ativo"),c=>c.colab)),"Cliente"],["Cobertura de PDI","Pessoas com PDI ativo ÷ avaliadas",pct(S.pdis.length/(idsAll.length||1)*100),"Cliente"],
   ["eNPS médio da carteira","% promotores − % detratores",(enpsM>0?"+":"")+Math.round(enpsM),"Cliente"],["NPS do consultor","NPS pós-projeto",Math.round(npsC),"Consultor"]
  ];
  return head("Financeiro","Indicadores e benchmark","Fórmulas da especificação calculadas sobre os dados da carteira. Benchmark anonimizado entre clientes.",`<button class="btn" data-act="copiar-ind">${ico("copy")} Copiar indicadores</button>`)
  + `<div class="grid g4" style="margin-bottom:14px">${IND.slice(0,8).map(i=>`<div class="card kpi"><span class="small muted b">${esc(i[0])}</span><span class="v num">${esc(String(i[2]))}</span><span class="xs muted">${esc(i[1])}</span></div>`).join("")}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3 style="margin-bottom:10px">Benchmark de eNPS (anonimizado)</h3>${chartBars(S.clima.map((c,i)=>({l:"Cliente "+"ABCDE"[i],v:c.enps.prom-c.enps.detr,c:c.enps.prom-c.enps.detr>=30?"var(--ok)":c.enps.prom-c.enps.detr>=0?"var(--warn)":"var(--crit)"})).map(x=>({...x,v:Math.max(0,x.v+50)})),{fmt:v=>(v-50>0?"+":"")+(v-50),max:120,aria:"Benchmark eNPS"})}<p class="xs muted">Escala deslocada +50 para exibição; rótulos mostram o eNPS real.</p></div>
  <div class="card"><h3 style="margin-bottom:10px">Funil (nº de oportunidades por etapa)</h3>${chartCols(ETAPAS_FUNIL.map(e=>({l:e.split(" ")[0],v:S.oportunidades.filter(o=>o.etapa===e).length,c:e==="Perdido"?"var(--crit)":e==="Ganho"?"var(--ok)":"var(--accent)"})),{h:190,aria:"Funil"})}</div></div>`
  + tbl(["Indicador","Fórmula","Valor","Nível"], IND.map(i=>`<tr><td class="b">${esc(i[0])}</td><td class="small muted">${esc(i[1])}</td><td class="num b">${esc(String(i[2]))}</td><td><span class="tag">${esc(i[3])}</span></td></tr>`));
}

/* ================= IA ================= */
let IAst = {p:0,c:"",out:"",busy:false};
function ctxIA(k, c){
  const cli = CLI(c);
  if (k==="cliente"&&cli) return JSON.stringify({cliente:cli.fantasia,segmento:cli.segmento,porte:cli.porte,colaboradores:cli.colab,dores:cli.dores,contratos:S.contratos.filter(x=>x.cliente===c).map(x=>({servicos:x.servicos.map(servNome),status:x.status}))});
  if (k==="diagnostico"){ const a = S.aplicacoes.filter(x=>!c||x.cliente===c).pop(); if (!a) return "{}"; const r = apurar(formById(a.form),a.resp); return JSON.stringify({cliente:cliNome(a.cliente),instrumento:formById(a.form).nome,dimensoes:Object.fromEntries(Object.entries(r.por).map(([k,v])=>[k,+v.toFixed(2)])),lacunas:r.gaps.slice(0,6).map(g=>g.q.t),respostas_abertas:Object.values(a.resp).filter(v=>typeof v==="string"&&v.length>12)}); }
  if (k==="ciclo"){ const cy = S.ciclos.filter(x=>!c||x.cliente===c)[0]; if (!cy) return "{}"; const rs = cy.participantes.map(p=>idsPessoa(cy,p)).filter(Boolean); return JSON.stringify({ciclo:cy.nome,cliente:cliNome(cy.cliente),engajamento:Math.round(engajCiclo(cy).pct),avaliados:rs.length,media_por_dimensao:Object.fromEntries(SINAPSE.map(d=>[d.nome,+avg(rs.map(r=>r.por[d.id])).toFixed(2)])),classificacoes:rs.map(r=>r.classe.n)}); }
  if (k==="nr01"){ const n = S.nr01.find(x=>!c||x.cliente===c); if (!n) return "{}"; return JSON.stringify({cliente:cliNome(n.cliente),instrumento:n.instrumento,setores:n.setores.filter(s=>s.n>=5).map(s=>({setor:s.nome,risco:Object.fromEntries(s.v.map((v,i)=>[NR01_DIMS[i],+riscoV(i,v).toFixed(1)]))}))}); }
  if (k==="contrato"){ const ct = S.contratos.find(x=>!c||x.cliente===c); return ct ? JSON.stringify({numero:ct.numero,cliente:cliNome(ct.cliente),servicos:ct.servicos.map(servNome),fim:ct.fim,valor:ct.valor}) : "{}"; }
  return "{}";
}
function vIA(){
  const P = PROMPTS_IA[IAst.p];
  return head("Biblioteca de IA","Copiloto da consultoria","Prompts executáveis com os dados da tela. Revisão humana obrigatória; cada uso fica registrado na auditoria.","")
  + `<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)" id="iaGrid"><div class="stack">${PROMPTS_IA.map((p,i)=>`<button class="card flat hov" style="text-align:left;cursor:pointer;padding:13px;${i===IAst.p?"border-color:var(--accent);background:var(--accent-soft)":""}" data-act="ia-p" data-i="${i}"><div class="b small">${esc(p.t)}</div><div class="xs muted">Contexto: ${esc(p.ctx)}</div></button>`).join("")}</div>
  <div class="card stack"><div class="row between"><h3>${esc(P.t)}</h3><select id="iaCli" style="width:auto" aria-label="Cliente do contexto"><option value="">Cliente (contexto)</option>${S.clientes.map(c=>`<option value="${c.id}" ${IAst.c===c.id?"selected":""}>${esc(c.fantasia)}</option>`).join("")}</select></div>
  <div class="field"><label for="iaPrompt">Instrução</label><textarea id="iaPrompt" style="min-height:90px">${esc(P.p)}</textarea></div>
  <details><summary class="small muted" style="cursor:pointer">Dados enviados (contexto)</summary><pre class="ai-out" style="min-height:0;font-size:12px">${esc(ctxIA(P.ctx, IAst.c))}</pre></details>
  <div class="row"><button class="btn primary" data-act="ia-run" ${IAst.busy?"disabled":""}>${ico("spark")} ${IAst.busy?"Gerando…":"Gerar com IA"}</button><button class="btn" data-act="ia-copy-prompt">${ico("copy")} Copiar prompt completo</button></div>
  <div class="field"><label for="iaOut">Resultado (editável · revise antes de usar)</label><textarea id="iaOut" style="min-height:220px">${esc(IAst.out)}</textarea></div>
  <div class="row"><button class="btn sm" data-act="ia-copy-out">${ico("copy")} Copiar resultado</button>${AI?"":'<span class="xs muted">Geração disponível quando a página está aberta no Claude; aqui você pode copiar o prompt completo.</span>'}</div></div></div>`;
}
async function runIA(prompt, ctx){
  const full = `${prompt}\n\nDados (JSON):\n${ctx}\n\nResponda em português do Brasil, texto simples, sem markdown pesado.`;
  if (!AI){ IAst.out = "Copiloto indisponível nesta visualização. Use 'Copiar prompt completo' para executar em outro assistente.\n\n" + full; render(true); return; }
  IAst.busy = true; IAst.out = "Gerando…"; render(true);
  try { const r = await AI(full, {modelTier:"default", onText:({text})=>{ const o = $("#iaOut"); if (o) o.value = text; IAst.out = text; }}); IAst.out = r.text; logA("Usou o copiloto de IA", PROMPTS_IA[IAst.p].t); save(); }
  catch(e){ IAst.out = e && e.code==="rate_limited" ? "Limite de uso atingido. Tente novamente em instantes." : "Não foi possível gerar agora ("+(e&&e.code||"erro")+")."; }
  IAst.busy = false; render(true);
}

/* ================= PORTAL ================= */
function vPortal(){
  const c = CLI(S.clienteSel) || S.clientes[0]; if (!c) return `<div class="empty">Cadastre um cliente para usar o portal.</div>`; const cid = c.id;
  const pjs = S.projetos.filter(p=>p.cliente===cid), ents = S.entregaveis.filter(e=>e.cliente===cid), props = S.propostas.filter(p=>p.cliente===cid), docs = S.documentos.filter(d=>d.cliente===cid&&d.permissao==="Compartilhado");
  const cys = S.ciclos.filter(x=>x.cliente===cid);
  return `<div class="hero" style="margin-bottom:16px;background:linear-gradient(120deg,${c.cor},#0d1320)"><div class="eyebrow">Portal do cliente · visão ${S.perfil==="RH Cliente"?"do RH":"de pré-visualização"}</div><h1>${esc(c.fantasia)}</h1><p>Acompanhe projetos, aprove entregas e propostas e acesse resultados liberados pela consultoria.</p>${S.perfil!=="RH Cliente"?`<div class="row"><select id="portalCli" style="width:auto;background:#fff;color:#0d1320" aria-label="Cliente do portal">${S.clientes.map(x=>`<option value="${x.id}" ${x.id===cid?"selected":""}>${esc(x.fantasia)}</option>`).join("")}</select></div>`:""}</div>
  <div class="grid g3" style="margin-bottom:14px">${pjs.map(p=>`<div class="card"><div class="row between"><span class="pill p-acc">${esc(p.fase)}</span><span class="xs muted">prazo ${fd(p.prazo)}</span></div><h3 style="margin-top:8px">${esc(p.nome)}</h3><div class="bar" style="margin-top:10px"><i style="width:${p.avanco}%"></i></div><div class="row between small" style="margin-top:6px"><span class="num">${p.avanco}% concluído</span><button class="btn sm" data-act="nps-proj" data-id="${p.id}">Avaliar (NPS)</button></div></div>`).join("")||'<div class="empty">Sem projetos.</div>'}</div>
  <div class="grid g2"><div class="card"><h3 style="margin-bottom:8px">Aprovações pendentes</h3>${ents.map(e=>`<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)"><div><div class="small b">${esc(e.nome)} <span class="tag">v${e.versao}</span></div><div class="xs muted">${esc(e.status)}</div></div>${e.status==="Aguardando aprovação"?`<div class="row"><button class="btn sm" data-act="ent-ajuste" data-id="${e.id}">Solicitar ajuste</button><button class="btn sm green" data-act="ent-aprovar" data-id="${e.id}">Aprovar</button></div>`:`<span class="pill ${e.status==="Aprovado"?"p-ok":"p-crit"}">${esc(e.status)}</span>`}</div>`).join("")}${props.map(p=>`<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)"><div><div class="small b">Proposta ${esc(p.numero)} · ${brl(sum(p.itens,i=>i.qtd*i.preco))}</div><div class="xs muted">validade ${fd(p.validade)}</div></div>${p.status==="Enviada"?`<button class="btn sm green" data-act="prop-aprovar" data-id="${p.id}">Aprovar proposta</button>`:`<span class="pill p-ok">${esc(p.status)}</span>`}</div>`).join("")}${!ents.length&&!props.length?'<p class="small muted">Nada pendente.</p>':""}</div>
  <div class="card"><h3 style="margin-bottom:8px">Resultados e documentos</h3>${cys.map(cy=>`<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)"><span class="small"><b>${esc(cy.nome)}</b><br><span class="xs muted">${cy.participantes.filter(p=>cy.av[p].liberado).length} resultados individuais liberados · engajamento ${pct(engajCiclo(cy).pct)}</span></span><span class="pill p-v">${esc(cy.status)}</span></div>`).join("")}${docs.map(d=>`<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)"><span class="row nowrap small">${ico("doc")}${esc(d.nome)}</span><span class="tag">v${d.versao}</span></div>`).join("")||""}${!cys.length&&!docs.length?'<p class="small muted">Nenhum resultado liberado ainda.</p>':""}</div></div>`;
}

/* ================= ADMIN E LGPD ================= */
let tabAdm = "users";
const DOC_MAX_BYTES = 10 * 1024 * 1024;
const DOC_ALLOWED_EXT = ["pdf","png","jpg","jpeg","gif","webp","svg","csv","txt","docx","xlsx","md","markdown"];
const DOC_TIPOS = ["Contrato","Relatório","Entregável","Política","Código de conduta","Manual do colaborador","POP","Ata","Outro"];
const _DOC_BLOBS = {};
function fmtBytes(b){
  if (!b && b !== 0) return "";
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(1).replace(".",",") + " KB";
  return (b / (1024 * 1024)).toFixed(2).replace(".",",") + " MB";
}
function docExt(name){ const m = String(name||"").toLowerCase().match(/\.([a-z0-9]+)$/); return m ? m[1] : ""; }
function isAllowedDocFile(file){
  if (!file) return false;
  const ext = docExt(file.name);
  if (DOC_ALLOWED_EXT.includes(ext)) return true;
  const mt = String(file.type||"").toLowerCase();
  return mt === "application/pdf" || mt.startsWith("image/") || mt === "text/csv" || mt === "text/plain" || mt === "text/markdown"
    || mt === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    || mt === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
}
function detectCloudProvider(url){
  const s = String(url||"").toLowerCase();
  if (s.includes("drive.google.com") || s.includes("docs.google.com")) return "Google Drive";
  if (s.includes("onedrive.live.com") || s.includes("1drv.ms") || s.includes("sharepoint.com")) return "OneDrive";
  return "Link externo";
}
function extractGDriveId(url){
  const s = String(url||"");
  const m1 = s.match(/\/(?:file\/d|d)\/([A-Za-z0-9_-]{10,})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m2 ? m2[1] : "";
}
function probeImgUrl(src, ms=5000){
  return new Promise(res => {
    const img = new Image();
    const t = setTimeout(()=>{ img.onload = img.onerror = null; res(false); }, ms);
    img.onload = () => { clearTimeout(t); res(true); };
    img.onerror = () => { clearTimeout(t); res(false); };
    img.src = src;
  });
}
async function testarLinkPublico(rawUrl){
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return { ok: false, msg: "URL inválida. Informe um link completo começando com https:// ou http://.", provider: "" };
  const provider = detectCloudProvider(safe);
  const gdId = provider === "Google Drive" ? extractGDriveId(safe) : "";
  const previewUrl = gdId ? "https://drive.google.com/file/d/" + gdId + "/preview" : "";
  if (gdId){
    const thumbOk = await probeImgUrl("https://drive.google.com/thumbnail?id=" + encodeURIComponent(gdId) + "&sz=w200");
    if (thumbOk) return { ok: true, msg: "Link do Google Drive público e acessível!", provider, previewUrl };
  }
  try {
    const ctrl = new AbortController();
    const tm = setTimeout(()=>ctrl.abort(), 6000);
    const r = await fetch(safe, { method: "GET", mode: "cors", redirect: "follow", signal: ctrl.signal });
    clearTimeout(tm);
    const finalUrl = String(r.url || "").toLowerCase();
    if (finalUrl.includes("accounts.google.com") || finalUrl.includes("login.microsoftonline.com") || finalUrl.includes("login.live.com")){
      return { ok: false, msg: "O link redireciona para tela de login (acesso privado). Altere para 'Qualquer pessoa com o link'.", provider, previewUrl };
    }
    if (r.ok) return { ok: true, msg: "Link público e acessível!", provider, previewUrl };
    if (r.status === 401 || r.status === 403) return { ok: false, msg: "Acesso negado (HTTP " + r.status + "). Libere a permissão pública do link.", provider, previewUrl };
    return { ok: "warn", msg: "Servidor retornou HTTP " + r.status + ". Verifique se o link está correto.", provider, previewUrl };
  } catch(e){
    try {
      const ctrl2 = new AbortController();
      const tm2 = setTimeout(()=>ctrl2.abort(), 6000);
      await fetch(safe, { method: "GET", mode: "no-cors", signal: ctrl2.signal });
      clearTimeout(tm2);
      const hasShareHint = /1drv\.ms|usp=sharing|redeem=|guestaccess|\?e=/i.test(safe);
      if (provider === "Google Drive" && gdId){
        return { ok: "warn", msg: "Link alcançável, mas não foi possível confirmar acesso público automaticamente. Certifique-se de que está como 'Qualquer pessoa com o link'.", provider, previewUrl };
      }
      return { ok: hasShareHint ? true : "warn", msg: hasShareHint ? "Link de compartilhamento (" + provider + ") válido e alcançável!" : "Link alcançável (verificação direta bloqueada por CORS). Confirme que o acesso público está ativo.", provider, previewUrl };
    } catch(e2){
      return { ok: false, msg: "Não foi possível acessar o link informado. Verifique a URL e sua conexão.", provider, previewUrl };
    }
  }
}
function docBlobData(d){ return (d && (d.arquivoData || _DOC_BLOBS[d.id])) || ""; }
function docsView(cid){
  const L = S.documentos.filter(d=>!cid||d.cliente===cid);
  return `<div class="row between" style="margin-bottom:10px"><h3>Cofre de documentos</h3><button class="btn sm primary" data-act="doc-novo" data-c="${cid||""}">${ico("plus")} Documento</button></div>`
  + tbl(["Documento","Cliente","Tipo","Origem / Tam.","Versão","Permissão","Data","Hash",""], L.map(d=>{
    const orig = d.linkUrl ? `<span class="tag">${esc(d.linkProvider||detectCloudProvider(d.linkUrl))}</span>` : (d.arquivoTamanho ? `<span class="xs muted">${esc((docExt(d.arquivoNome||d.nome)||"ARQ").toUpperCase())} · ${esc(fmtBytes(d.arquivoTamanho))}</span>` : '<span class="xs muted">—</span>');
    return `<tr>
      <td><button type="button" class="btn sm ghost" style="padding:2px 4px;font-weight:700;text-align:left" data-act="doc-ver" data-id="${d.id}">${ico("doc")} ${esc(d.nome)}</button></td>
      <td>${esc(d.cliente?cliNome(d.cliente):"Consultoria")}</td>
      <td><span class="tag">${esc(d.tipo)}</span></td>
      <td>${orig}</td>
      <td>v${d.versao||1}</td>
      <td><span class="pill ${d.permissao==="Compartilhado"?"p-acc":"p-mut"}">${esc(d.permissao)}</span></td>
      <td>${fd(d.data)}</td>
      <td class="xs muted">${d.hash?esc(d.hash.slice(0,12))+"…":"—"}</td>
      <td class="nowrap"><div class="row nowrap" style="gap:4px">
        <button type="button" class="btn sm ghost" data-act="doc-ver" data-id="${d.id}" title="Visualizar documento">Ver</button>
        <button type="button" class="btn sm ghost" data-act="doc-edit" data-id="${d.id}" title="Editar documento">${ico("edit",14)}</button>
        <button type="button" class="btn sm ghost" data-act="doc-del" data-id="${d.id}" title="Excluir documento">${ico("trash",14)}</button>
      </div></td>
    </tr>`;
  }));
}
function abrirModalVerDocumento(id){
  const d = S.documentos.find(x=>x.id===id); if (!d) return;
  const blob = docBlobData(d);
  const ext = docExt(d.arquivoNome || d.nome);
  const mime = String(d.arquivoTipo || "").toLowerCase();
  const safeLink = safeHttpUrl(d.linkUrl || "");
  let previewHtml = "";
  if (blob){
    if (mime.startsWith("image/") || ["png","jpg","jpeg","gif","webp","svg"].includes(ext)){
      previewHtml = `<div style="text-align:center;background:var(--surface-2);padding:12px;border-radius:12px;border:1px solid var(--line)"><img src="${esc(blob)}" alt="${esc(d.nome)}" style="max-width:100%;max-height:60vh;border-radius:8px"></div>`;
    } else if (mime === "application/pdf" || ext === "pdf"){
      previewHtml = `<iframe src="${esc(blob)}" title="${esc(d.nome)}" style="width:100%;height:60vh;border:1px solid var(--line);border-radius:10px;background:#fff"></iframe>`;
    } else if (mime.startsWith("text/") || ["txt","csv","md","markdown"].includes(ext)){
      let txt = "";
      try {
        const b64 = blob.split(",")[1] || "";
        txt = decodeURIComponent(escape(atob(b64)));
      } catch(e){ txt = "(Pré-visualização indisponível para esta codificação)"; }
      previewHtml = `<pre style="max-height:55vh;overflow:auto;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap">${esc(txt)}</pre>`;
    } else {
      previewHtml = `<div class="card flat row between" style="padding:14px"><div><b>${esc(d.arquivoNome||d.nome)}</b><div class="xs muted">${esc(fmtBytes(d.arquivoTamanho))} · Formato ${esc(ext.toUpperCase())}</div></div><a class="btn sm primary" href="${esc(blob)}" download="${esc(d.arquivoNome||d.nome)}">Baixar arquivo</a></div>`;
    }
  } else if (safeLink){
    const gdId = (d.linkProvider === "Google Drive" || detectCloudProvider(safeLink) === "Google Drive") ? extractGDriveId(safeLink) : "";
    const gdPrev = gdId ? "https://drive.google.com/file/d/" + gdId + "/preview" : "";
    previewHtml = `<div class="card flat stack" style="padding:14px;gap:10px">
      <div class="row between"><div><span class="tag">${esc(d.linkProvider||detectCloudProvider(safeLink))}</span> <span class="pill ${d.linkPublico===true?"p-ok":d.linkPublico===false?"p-crit":"p-warn"}">${d.linkPublico===true?"Público":d.linkPublico===false?"Restrito":"Não verificado"}</span></div>
      <div class="row"><button type="button" class="btn sm" id="docReTestBtn">Testar acesso</button><a class="btn sm primary" href="${esc(safeLink)}" target="_blank" rel="noopener">Abrir link</a></div></div>
      <div class="xs muted" style="word-break:break-all">${esc(safeLink)}</div>
      <div id="docReTestMsg" class="xs muted"></div>
      ${gdPrev?`<iframe src="${esc(gdPrev)}" style="width:100%;height:52vh;border:1px solid var(--line);border-radius:10px;background:#fff" allow="autoplay"></iframe>`:""}
    </div>`;
  } else {
    previewHtml = `<div class="card flat" style="padding:14px"><p class="small muted">Registro documental sem arquivo anexado ou link externo.</p></div>`;
  }
  modal(`<div class="row between"><div><div class="eyebrow">Documento · v${d.versao||1}</div><h2>${esc(d.nome)}</h2></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  <div class="grid g4 small" style="margin:10px 0;padding:10px;border-radius:10px;background:var(--surface-2)">
    <div><div class="xs muted">Cliente</div><b>${esc(d.cliente?cliNome(d.cliente):"Consultoria")}</b></div>
    <div><div class="xs muted">Tipo</div><b>${esc(d.tipo)}</b></div>
    <div><div class="xs muted">Permissão</div><b>${esc(d.permissao)}</b></div>
    <div><div class="xs muted">Data</div><b>${fd(d.data)}</b></div>
  </div>
  ${d.obs?`<p class="small muted" style="margin-bottom:10px"><b>Observações:</b> ${esc(d.obs)}</p>`:""}
  ${previewHtml}
  ${d.hash?`<p class="xs muted" style="margin-top:8px;word-break:break-all">SHA-256: ${esc(d.hash)}</p>`:""}
  <div class="row between" style="margin-top:14px">
    <div class="row"><button type="button" class="btn sm" data-act="doc-edit" data-id="${d.id}">${ico("edit")} Editar</button><button type="button" class="btn sm danger" data-act="doc-del" data-id="${d.id}">${ico("trash")} Excluir</button></div>
    <div class="row">${blob?`<a class="btn sm" href="${esc(blob)}" download="${esc(d.arquivoNome||d.nome)}">Baixar</a>`:""}<button type="button" class="btn" data-act="close">Fechar</button></div>
  </div>`, true);
  const rtBtn = $("#docReTestBtn");
  if (rtBtn && safeLink){
    rtBtn.addEventListener("click", async () => {
      const msgEl = $("#docReTestMsg");
      msgEl.textContent = "Testando acesso público...";
      const res = await testarLinkPublico(safeLink);
      msgEl.textContent = res.msg;
      msgEl.style.color = res.ok === true ? "var(--ok)" : res.ok === false ? "var(--crit)" : "var(--warn)";
      d.linkPublico = res.ok === true ? true : res.ok === false ? false : null;
      save();
    });
  }
}
function abrirModalNovoDocumento(cid){
  let queuedFiles = [];
  let linkTestRes = null;
  modal(`<div class="row between"><h2>Novo documento</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  <form id="docNewForm" class="stack" novalidate>
    <div id="docDropZone" style="border:2px dashed var(--line);border-radius:12px;padding:20px;text-align:center;cursor:pointer;background:var(--surface-2);transition:border-color .15s">
      <div class="b small">Arraste e solte arquivos aqui, ou clique para selecionar</div>
      <div class="xs muted" style="margin-top:4px">PDF, Imagens, CSV, TXT, DOCX, XLSX, Markdown · Máximo 10MB por arquivo · Envio múltiplo</div>
      <input type="file" id="docFilesInput" multiple accept=".pdf,image/*,.csv,.txt,.docx,.xlsx,.md,.markdown" style="display:none">
    </div>
    <div id="docUploadErr" class="xs" style="color:var(--crit);display:none"></div>
    <div id="docFilesQueue" class="stack" style="gap:6px"></div>
    <div class="field"><label for="docLinkUrl">Ou informe um link (Google Drive ou OneDrive)</label>
      <div class="row nowrap" style="gap:8px"><input type="url" id="docLinkUrl" placeholder="https://drive.google.com/file/d/... ou https://1drv.ms/..."><button type="button" class="btn sm" id="docTestLinkBtn">Testar acesso</button></div>
      <span id="docLinkStatus" class="xs muted"></span>
    </div>
    <div class="fgrid">
      <div class="field full"><label for="docNome">Nome do documento</label><input type="text" id="docNome" placeholder="Opcional ao enviar múltiplos arquivos (usa o nome de cada arquivo)"></div>
      <div class="field"><label for="docCliente">Cliente</label><select id="docCliente"><option value="">Consultoria (interno)</option>${CLI_OPTS().map(([id,n])=>`<option value="${esc(id)}" ${(cid||S.clienteSel)===id?"selected":""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="field"><label for="docTipo">Tipo</label><select id="docTipo">${DOC_TIPOS.map(t=>`<option>${esc(t)}</option>`).join("")}</select></div>
      <div class="field"><label for="docVersao">Versão</label><input type="number" id="docVersao" value="1" min="1"></div>
      <div class="field"><label for="docPerm">Permissão</label><select id="docPerm"><option>Interno</option><option>Compartilhado</option></select></div>
      <div class="field full"><label for="docObs">Observações</label><textarea id="docObs" placeholder="Notas sobre o documento"></textarea></div>
    </div>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit" id="docSaveBtn">Salvar</button></div></div>
  </form>`, true);

  const $m = $("#modal"), dz = $m.querySelector("#docDropZone"), fi = $m.querySelector("#docFilesInput");
  const qEl = $m.querySelector("#docFilesQueue"), errEl = $m.querySelector("#docUploadErr");
  const linkEl = $m.querySelector("#docLinkUrl"), linkSt = $m.querySelector("#docLinkStatus");

  function renderQueue(){
    qEl.innerHTML = queuedFiles.map((f,i)=>`<div class="card flat row between" style="padding:8px 12px">
      <div class="small"><b>${esc(f.name)}</b> <span class="xs muted">(${esc((docExt(f.name)||"ARQ").toUpperCase())} · ${esc(fmtBytes(f.size))})</span></div>
      <button type="button" class="btn sm ghost doc-q-rm" data-i="${i}">✕</button>
    </div>`).join("");
    qEl.querySelectorAll(".doc-q-rm").forEach(b=>b.onclick=()=>{ queuedFiles.splice(+b.dataset.i,1); renderQueue(); });
    if (queuedFiles.length === 1 && !$m.querySelector("#docNome").value.trim()){
      $m.querySelector("#docNome").value = queuedFiles[0].name;
    }
  }
  function addFiles(fileList){
    const errs = [];
    for (const f of [...fileList]){
      if (!isAllowedDocFile(f)){ errs.push(`${f.name}: formato não permitido (use PDF, imagem, CSV, TXT, DOCX, XLSX ou Markdown).`); continue; }
      if (f.size > DOC_MAX_BYTES){ errs.push(`${f.name}: ultrapassa o limite máximo de 10MB (${fmtBytes(f.size)}) e não pode ser enviado.`); continue; }
      if (!queuedFiles.some(x=>x.name===f.name && x.size===f.size)) queuedFiles.push(f);
    }
    if (errs.length){ errEl.textContent = errs.join(" "); errEl.style.display = "block"; toast("Alguns arquivos não puderam ser adicionados"); }
    else { errEl.style.display = "none"; }
    renderQueue();
  }
  dz.addEventListener("click", () => fi.click());
  fi.addEventListener("change", () => { addFiles(fi.files); fi.value = ""; });
  dz.addEventListener("dragover", e => { e.preventDefault(); dz.style.borderColor = "var(--accent)"; });
  dz.addEventListener("dragleave", () => { dz.style.borderColor = "var(--line)"; });
  dz.addEventListener("drop", e => { e.preventDefault(); dz.style.borderColor = "var(--line)"; if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

  async function runLinkTest(){
    const u = linkEl.value.trim();
    if (!u){ linkSt.textContent = ""; linkTestRes = null; return null; }
    linkSt.textContent = "Testando se o link está público para acesso...";
    linkSt.style.color = "var(--muted)";
    const res = await testarLinkPublico(u);
    linkTestRes = res;
    linkSt.textContent = res.msg;
    linkSt.style.color = res.ok === true ? "var(--ok)" : res.ok === false ? "var(--crit)" : "var(--warn)";
    return res;
  }
  $m.querySelector("#docTestLinkBtn").addEventListener("click", runLinkTest);
  linkEl.addEventListener("blur", () => { if (linkEl.value.trim()) runLinkTest(); });

  $m.querySelector("#docNewForm").addEventListener("submit", async e => {
    e.preventDefault();
    const nomeInput = $m.querySelector("#docNome").value.trim();
    const linkVal = linkEl.value.trim();
    const cliente = $m.querySelector("#docCliente").value;
    const tipo = $m.querySelector("#docTipo").value;
    const versao = Math.max(1, Number($m.querySelector("#docVersao").value || 1));
    const permissao = $m.querySelector("#docPerm").value;
    const obs = $m.querySelector("#docObs").value.trim();

    if (!queuedFiles.length && !linkVal && !nomeInput){
      toast("Selecione ao menos um arquivo, informe um link ou digite o nome do documento.");
      return;
    }
    if (linkVal && !safeHttpUrl(linkVal)){
      toast("Informe um link válido começando com https:// ou http://.");
      linkEl.focus();
      return;
    }
    const btn = $m.querySelector("#docSaveBtn"); btn.disabled = true; btn.textContent = "Salvando...";
    if (linkVal && !linkTestRes) await runLinkTest();

    if (queuedFiles.length){
      const readDataUrl = f => new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result||"")); rd.onerror = rej; rd.readAsDataURL(f); });
      for (let i=0; i<queuedFiles.length; i++){
        const f = queuedFiles[i];
        const dataUrl = await readDataUrl(f);
        const docNome = (queuedFiles.length === 1 && nomeInput) ? nomeInput : f.name;
        const id = uid("doc");
        _DOC_BLOBS[id] = dataUrl;
        const d = {
          id, cliente, nome: docNome, tipo, versao, permissao, obs, data: iso(HOJE),
          arquivoNome: f.name, arquivoTipo: f.type, arquivoTamanho: f.size,
          arquivoData: f.size <= 2 * 1024 * 1024 ? dataUrl : "",
          linkUrl: linkVal || "", linkProvider: linkVal ? detectCloudProvider(linkVal) : "",
          linkPublico: linkTestRes ? (linkTestRes.ok === true ? true : linkTestRes.ok === false ? false : null) : null
        };
        d.hash = await sha256(JSON.stringify({n:d.nome,t:d.tipo,s:d.arquivoTamanho,d:d.data}));
        S.documentos.unshift(d);
        if (typeof DB!=="undefined"&&DB.upsertDocument) DB.upsertDocument(d);
      }
      toast(queuedFiles.length + (queuedFiles.length>1?" documentos adicionados":" documento adicionado"));
    } else {
      const id = uid("doc");
      const d = {
        id, cliente, nome: nomeInput || (detectCloudProvider(linkVal) + " · Documento"),
        tipo, versao, permissao, obs, data: iso(HOJE),
        linkUrl: linkVal, linkProvider: linkVal ? detectCloudProvider(linkVal) : "",
        linkPublico: linkTestRes ? (linkTestRes.ok === true ? true : linkTestRes.ok === false ? false : null) : null
      };
      d.hash = await sha256(JSON.stringify(d));
      S.documentos.unshift(d);
      if (typeof DB!=="undefined"&&DB.upsertDocument) DB.upsertDocument(d);
      toast("Documento salvo");
    }
    closeModal(); save(); render(true);
  });
}
function abrirModalEditarDocumento(id){
  const d = S.documentos.find(x=>x.id===id); if (!d) return;
  let newFile = null, linkTestRes = null;
  modal(`<div class="row between"><h2>Editar documento</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  <form id="docEditForm" class="stack" novalidate>
    <div class="fgrid">
      <div class="field full"><label for="edDocNome">Nome do documento *</label><input type="text" id="edDocNome" value="${esc(d.nome||"")}" required></div>
      <div class="field"><label for="edDocCliente">Cliente</label><select id="edDocCliente"><option value="">Consultoria (interno)</option>${CLI_OPTS().map(([cid,n])=>`<option value="${esc(cid)}" ${d.cliente===cid?"selected":""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="field"><label for="edDocTipo">Tipo</label><select id="edDocTipo">${DOC_TIPOS.map(t=>`<option ${d.tipo===t?"selected":""}>${esc(t)}</option>`).join("")}</select></div>
      <div class="field"><label for="edDocVersao">Versão</label><input type="number" id="edDocVersao" value="${d.versao||1}" min="1"></div>
      <div class="field"><label for="edDocPerm">Permissão</label><select id="edDocPerm"><option ${d.permissao==="Interno"?"selected":""}>Interno</option><option ${d.permissao==="Compartilhado"?"selected":""}>Compartilhado</option></select></div>
      <div class="field full"><label for="edDocLink">Link (Google Drive ou OneDrive)</label>
        <div class="row nowrap" style="gap:8px"><input type="url" id="edDocLink" value="${esc(d.linkUrl||"")}" placeholder="https://..."><button type="button" class="btn sm" id="edDocTestBtn">Testar acesso</button></div>
        <span id="edDocLinkSt" class="xs muted"></span>
      </div>
      <div class="field full"><label for="edDocFile">Substituir arquivo (máx. 10MB)</label><input type="file" id="edDocFile" accept=".pdf,image/*,.csv,.txt,.docx,.xlsx,.md,.markdown"><span id="edDocFileInfo" class="xs muted">${d.arquivoNome?"Atual: "+esc(d.arquivoNome)+" ("+esc(fmtBytes(d.arquivoTamanho))+")":"Nenhum arquivo anexado"}</span></div>
      <div class="field full"><label for="edDocObs">Observações</label><textarea id="edDocObs">${esc(d.obs||"")}</textarea></div>
    </div>
    <div class="row between"><button type="button" class="btn danger sm" data-act="doc-del" data-id="${d.id}">${ico("trash")} Excluir</button><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar alterações</button></div></div>
  </form>`, true);

  const $m = $("#modal"), linkEl = $m.querySelector("#edDocLink"), linkSt = $m.querySelector("#edDocLinkSt"), fileEl = $m.querySelector("#edDocFile"), fileInfo = $m.querySelector("#edDocFileInfo");
  $m.querySelector("#edDocTestBtn").addEventListener("click", async () => {
    const u = linkEl.value.trim(); if (!u) return;
    linkSt.textContent = "Testando acesso público...";
    const res = await testarLinkPublico(u);
    linkTestRes = res;
    linkSt.textContent = res.msg;
    linkSt.style.color = res.ok === true ? "var(--ok)" : res.ok === false ? "var(--crit)" : "var(--warn)";
  });
  fileEl.addEventListener("change", () => {
    const f = fileEl.files && fileEl.files[0]; if (!f) return;
    if (!isAllowedDocFile(f)){ toast("Formato não permitido."); fileEl.value = ""; newFile = null; return; }
    if (f.size > DOC_MAX_BYTES){ toast(`${f.name} ultrapassa 10MB e não pode ser enviado.`); fileEl.value = ""; newFile = null; return; }
    newFile = f;
    fileInfo.textContent = "Novo arquivo: " + f.name + " (" + fmtBytes(f.size) + ")";
  });
  $m.querySelector("#docEditForm").addEventListener("submit", async e => {
    e.preventDefault();
    const nome = $m.querySelector("#edDocNome").value.trim();
    if (!nome){ toast("Preencha o nome do documento."); return; }
    const linkVal = linkEl.value.trim();
    if (linkVal && !safeHttpUrl(linkVal)){ toast("Link inválido."); return; }
    d.nome = nome;
    d.cliente = $m.querySelector("#edDocCliente").value;
    d.tipo = $m.querySelector("#edDocTipo").value;
    d.versao = Math.max(1, Number($m.querySelector("#edDocVersao").value || 1));
    d.permissao = $m.querySelector("#edDocPerm").value;
    d.obs = $m.querySelector("#edDocObs").value.trim();
    d.linkUrl = linkVal;
    d.linkProvider = linkVal ? detectCloudProvider(linkVal) : "";
    if (linkTestRes) d.linkPublico = linkTestRes.ok === true ? true : linkTestRes.ok === false ? false : null;
    if (newFile){
      const dataUrl = await new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result||"")); rd.onerror = rej; rd.readAsDataURL(newFile); });
      _DOC_BLOBS[d.id] = dataUrl;
      d.arquivoNome = newFile.name; d.arquivoTipo = newFile.type; d.arquivoTamanho = newFile.size;
      d.arquivoData = newFile.size <= 2 * 1024 * 1024 ? dataUrl : "";
    }
    d.hash = await sha256(JSON.stringify({n:d.nome,t:d.tipo,v:d.versao,d:d.data}));
    if (typeof DB!=="undefined"&&DB.upsertDocument) DB.upsertDocument(d);
    logA("Editou documento", d.nome);
    closeModal(); save(); render(true); toast("Documento atualizado");
  });
}
function vAdmin(){
  let body = "";
  if (tabAdm==="users") body = `<div class="row" style="margin-bottom:10px"><button class="btn sm primary" data-act="user-novo">${ico("plus")} Convidar usuário</button></div>` + tbl(["Nome","E-mail","Perfil","Clientes permitidos","MFA","Último acesso"], S.usuarios.map(u=>`<tr><td><span class="row nowrap">${avatar(u.nome)}<b>${esc(u.nome)}</b></span></td><td>${esc(u.email)}</td><td><span class="pill p-acc">${esc(u.perfil)}</span></td><td class="small">${esc(u.clientes)}</td><td>${u.mfa?'<span class="pill p-ok">Ativo</span>':'<span class="pill p-warn">Pendente</span>'}</td><td>${fd(u.ultimo)}</td></tr>`));
  if (tabAdm==="perm") body = tbl(["Recurso",...PERFIS], PERMISSOES.map(r=>`<tr><td class="b">${esc(r[0])}</td>${r.slice(1).map(v=>`<td class="small">${v==="—"?'<span class="muted">—</span>':esc(v)}</td>`).join("")}</tr>`)) + `<div class="grid g2" style="margin-top:14px">${[["R-P1","Dados nunca cruzam clientes."],["R-P2","Resultado individual só é liberado após ação explícita do consultor."],["R-P3","Acesso a respostas identificadas exige perfil e justificativa registrada."],["R-P4","Toda visualização sensível gera log."]].map(([k,v])=>`<div class="stripe acc"><b class="small">${k}</b><p class="small">${v}</p></div>`).join("")}</div>`;
  if (tabAdm==="regras") body = tbl(["ID","Regra de negócio"], REGRAS.map(r=>`<tr><td class="b">${r[0]}</td><td class="small">${esc(r[1])}</td></tr>`));
  if (tabAdm==="lgpd") body = `<div class="grid g3" style="margin-bottom:14px">${kpi("Consentimentos registrados",S.consentimentos.length,"com data, IP e versão do texto","shield","ok")}${kpi("Papéis LGPD","Operador / Controlador","consultoria / cliente, definido em contrato","file")}${kpi("Retenção padrão","5 anos","configurável por tratamento","clock")}</div>` + tbl(["Titular","Cliente","Finalidade","Base legal","Termo","Data","IP",""], S.consentimentos.map((c,i)=>`<tr><td class="b">${esc(c.titular)}</td><td>${esc(cliNome(c.cliente))}</td><td class="small">${esc(c.finalidade)}</td><td class="small">${esc(c.base)}</td><td>${esc(c.versao)}</td><td>${fd(c.data)}</td><td class="xs muted">${esc(c.ip)}</td><td><button class="btn sm ghost" data-act="anonimizar" data-i="${i}" title="Exclusão de titular: anonimiza e preserva agregados (RN-13)">Anonimizar</button></td></tr>`));
  if (tabAdm==="audit") body = tbl(["Data/hora","Usuário","Ação","Objeto","Justificativa"], S.auditoria.map(a=>`<tr><td class="small num">${new Date(a.data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</td><td class="small">${esc(a.user)}</td><td class="b small">${esc(a.acao)}</td><td class="small">${esc(a.obj)}</td><td class="small muted">${esc(a.just||"—")}</td></tr>`));
  if (tabAdm==="docs") body = docsView("");
  if (tabAdm==="dados") body = `<div class="grid g2"><div class="card stack"><h3>Backup e exportação</h3><p class="small muted">Copie todos os dados em JSON para backup ou migração para o backend (Supabase/PostgreSQL com RLS por tenant).</p><button class="btn" data-act="export-json">${ico("copy")} Copiar dados (JSON)</button></div><div class="card stack"><h3>Dados de exemplo</h3><p class="small muted">${S.exemplo?"A plataforma está com dados fictícios de demonstração.":"Você já está usando seus próprios dados."}</p><div class="row"><button class="btn" data-act="limpar-exemplo">Começar com base vazia</button><button class="btn danger" data-act="reset-demo">Restaurar exemplo</button></div></div></div>`;
  return head("Administração","Administração, LGPD e auditoria","Usuários, perfis, regras, consentimentos, trilha de auditoria e documentos.","")
  + tabsBar(tabAdm,[["users","Usuários"],["perm","Perfis e permissões"],["regras","Regras de negócio"],["lgpd","LGPD"],["audit","Auditoria"],["docs","Documentos"],["dados","Dados"]],"tabadm") + body;
}
function vMais(){ return head("Menu","Todos os módulos","","") + NAV.map(([g,items])=>`<h3 style="margin:14px 0 8px">${g}</h3><div class="grid g2">${items.map(([k,l,i])=>`<a class="card flat hov row nowrap" href="#${k}" style="text-decoration:none;color:inherit;padding:14px"><span class="kpi"><span class="ic" style="position:static">${ico(i)}</span></span><b>${l}</b></a>`).join("")}</div>`).join(""); }
