
/* =====================================================================
   COLETA E ANÁLISE — Painel, Campanhas, Respondente, Resultados, Relatórios
   ===================================================================== */
const ST_CAMP = ["Rascunho","Revisão","Ativa","Pausada","Encerrada"];
const campPill = s => `<span class="pill ${s==="Ativa"?"p-ok":s==="Pausada"?"p-warn":s==="Encerrada"?"p-mut":s==="Revisão"?"p-v":"p-acc"}">${s}</span>`;
const CAMP = id => (S.campanhas||[]).find(c=>c.id===id);
function instVer(f, v){ const x = (f.versoes||[]).find(y=>y.v===+v); return x ? {...x.snap, id:f.id, anon:f.anon} : f; }
const temContrato = cid => S.contratos.some(c=>c.cliente===cid && contratoVigente(c));
function qrSvg(seed, size=168){
  let s = String(seed).split("").reduce((a,c)=>a+c.charCodeAt(0),7), r = "";
  for (let y=0;y<25;y++) for (let x=0;x<25;x++){ const fin = (x<7&&y<7)||(x>17&&y<7)||(x<7&&y>17); s = (s*9301+49297)%233280;
    const on = fin ? ((x%18===0||x%18===6||y%18===0||y%18===6)||((x%18>=2&&x%18<=4)&&(y%18>=2&&y%18<=4))) : s/233280>.52; if (on) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }
  return `<svg viewBox="-1 -1 27 27" width="${size}" height="${size}" style="background:#fff;border-radius:8px" fill="#101828" role="img" aria-label="QR Code da campanha">${r}</svg>`;
}
let DL = null; try { if (window.claude && window.claude.use) window.claude.use("downloads").then(d=>{ DL = d; }).catch(()=>{}); } catch(e){}
function baixar(nome, conteudo, mime){
  if (!can("exportar")){ toast("Seu perfil não pode exportar (permissão Exportar)"); return false; }
  const b = new Blob([conteudo],{type:mime||"text/plain;charset=utf-8"});
  const viaLink = () => { try { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 800); toast("Arquivo gerado: "+nome); } catch(e){ copiar(conteudo); } };
  if (DL) DL.save({filename:nome, data:b}).then(()=>toast("Arquivo salvo: "+nome)).catch(()=>toast("Download cancelado"));
  else viaLink();
  logX("Exportou arquivo","Exportação",nome); save(); return true;
}
const csvL = arr => arr.map(r=>r.map(c=>`"${String(c??"").replace(/"/g,'""')}"`).join(";")).join("\n");

/* ---------- cálculo de resultados ---------- */
const TEMAS = [["Liderança e feedback",/lider|gestor|feedback/i],["Remuneração",/sal[aá]rio|remunera/i],["Carga de trabalho",/carga|prazo|fechamento|volume|press/i],["Reconhecimento",/reconhec/i],["Flexibilidade",/flexib|hor[aá]rio/i],["Crescimento e carreira",/crescimento|carreira|oportunidade/i],["Comunicação",/comunica/i],["Ferramentas e sistemas",/ferrament|sistema/i],["Treinamento",/treina/i]];
function calcCamp(c){
  const f = formById(c.form), I = instVer(f, c.versao), k = c.k || S.politicas.k;
  const R = c.respostas.filter(r=>r.ok), qs = qsDe(I), qp = qs.filter(q=>pontua(q)&&q.tipo!=="nps"), qn = qs.find(q=>q.tipo==="nps");
  const dims = {}, porQ = qp.map(q => { const v = R.map(r=>score2(q,r.resp[q.id])).filter(x=>x!=null); const key = I.secoes[q.si].dim||q.secNome; (dims[key] = dims[key] || []).push(...v); return {q, n:v.length, med:avg(v), fav:v.length?v.filter(x=>x>=4).length/v.length*100:0}; });
  const dimL = Object.entries(dims).filter(([d,v])=>v.length).map(([d,v])=>({d, pct:(avg(v)-1)/4*100, fav:v.filter(x=>x>=4).length/v.length*100, n:v.length}));
  const todos = porQ.flatMap(x=>R.map(r=>score2(x.q,r.resp[x.q.id])).filter(y=>y!=null));
  let enps = null; if (qn){ const v = R.map(r=>r.resp[qn.id]).filter(x=>x!=null&&x!==""&&x!=="N/A").map(Number); if (v.length) enps = (v.filter(x=>x>=9).length - v.filter(x=>x<=6).length)/v.length*100; }
  const setores = (c.setores&&c.setores.length?c.setores:[...new Set(R.map(r=>r.setor))]);
  const nSet = Object.fromEntries(setores.map(s=>[s, R.filter(r=>r.setor===s).length]));
  const heat = porQ.map(x=>({q:x.q, cells:setores.map(s=>{ const rr = R.filter(r=>r.setor===s); if (rr.length<k) return null; const v = rr.map(r=>score2(x.q,r.resp[x.q.id])).filter(y=>y!=null); return v.length ? (avg(v)-1)/4*100 : null; })}));
  const textos = qs.filter(q=>q.tipo==="texto").flatMap(q=>R.map(r=>r.resp[q.id]).filter(t=>t&&String(t).trim().length>3));
  const temas = TEMAS.map(([n,re])=>({n, c:textos.filter(t=>re.test(t)), })).filter(t=>t.c.length).sort((a,b)=>b.c.length-a.c.length);
  const ades = c.volume ? R.length/c.volume*100 : 0;
  const alertas = [];
  if (ades < 50) alertas.push({t:"warn",m:`Adesão de ${pct(ades)}: base frágil para conclusões${porQ.length&&todos.filter(x=>x>=4).length/Math.max(1,todos.length)>.7?" (favorabilidade alta com baixa adesão)":""}.`});
  setores.filter(s=>nSet[s]<k).forEach(s=>alertas.push({t:"acc",m:`${s}: ${nSet[s]} resposta(s) — abaixo do limiar k=${k}, recorte oculto (RN-04).`}));
  const ant = (S.campanhas||[]).filter(x=>x.id!==c.id && x.form===c.form && x.cliente===c.cliente && x.criada<c.criada).sort((a,b)=>b.criada.localeCompare(a.criada))[0];
  if (ant && ant.versao!==c.versao) alertas.push({t:"acc",m:`Ciclo anterior (${ant.nome}) usou a v${ant.versao}: comparação apenas por dimensão.`});
  return {f, I, R, k, porQ, dimL, indice:avg(dimL.filter(d=>d.d!=="eNPS").map(d=>d.pct)), fav:todos.length?todos.filter(x=>x>=4).length/todos.length*100:0, enps, setores, nSet, heat, textos, temas, ades, alertas, ant};
}
const heatCor = v => v==null ? "var(--surface-2)" : v>=75 ? "rgba(18,183,106,.85)" : v>=60 ? "rgba(18,183,106,.45)" : v>=45 ? "rgba(247,144,9,.55)" : "rgba(240,68,56,.7)";

/* ---------------- TEL-01 PAINEL DE DIAGNÓSTICOS ---------------- */
function vDashDiag(){
  const C = S.campanhas||[], ativas = C.filter(c=>c.status==="Ativa"), resp = sum(C,c=>c.respostas.filter(r=>r.ok).length);
  const r7 = sum(C,c=>c.respostas.filter(r=>r.ok&&dias(r.data)>=-7).length);
  const suites = S.formularios.map(prepInst).filter(f=>f.testes.length).map(suite), tOk = sum(suites,s=>s.ok), tTot = sum(suites,s=>s.ok+s.fail);
  const pr = prontidao(), abertas = S.planos.filter(p=>p.status!=="Concluído"), atr = abertas.filter(atrasado), alv = alertasValidade();
  const D = []; for (let i=-13;i<=0;i++){ const d = addD(i); D.push({l:fd(d).slice(0,6),v:sum(C,c=>c.respostas.filter(r=>r.ok&&r.data===d).length)}); }
  const pubs = S.formularios.filter(isPub).length;
  const metric = (icn,l,v,b,r) => `<a href="#${r}" class="card kpi fade-up" style="text-decoration:none"><div class="ic">${ico(icn,24)}</div><div class="row between" style="align-items:flex-end"><div><span class="small muted">${l}</span><span class="v num" style="display:block">${v}</span></div>${b}</div></a>`;
  const bdg = (t,c) => `<span class="pill ${c}">${t}</span>`;
  return head("Diagnósticos","Diagnósticos e conformidade",`${ativas.length} campanha(s) em coleta, ${abertas.length} ação(ões) abertas e prontidão de ${pct(pr)}.`,
    `<button class="btn" data-act="go" data-r="biblioteca">${ico("form")} Novo Diagnóstico</button>${can("editar")?`<button class="btn primary" data-act="criar-diag">${ico("plus")} Criar</button>`:""}`)
  + `<div class="grid g3" style="margin-bottom:24px">
     ${metric("form","Instrumentos publicados",pubs,bdg(S.formularios.length-pubs+" rascunho(s)","p-acc"),"biblioteca")}
     ${metric("send","Campanhas ativas",ativas.length,bdg(C.filter(c=>c.status==="Rascunho"||c.status==="Revisão").length+" em preparo","p-v"),"campanhas")}
     ${metric("users","Respostas válidas",`<span data-count="${resp}">${resp}</span>`,bdg("+"+r7+" em 7 dias","p-ok"),"resultados")}
     ${metric("check","Testes aprovados",tTot?pct(tOk/tTot*100):"—",bdg(tTot-tOk?(tTot-tOk)+" falha(s)":"sem falhas",tTot-tOk?"p-crit":"p-ok"),"testes")}
     ${metric("shield","Prontidão de conformidade",pct(pr),bdg(alv.length+" alerta(s) de validade",alv.length?"p-warn":"p-ok"),"conformidade")}
     ${metric("kanban","Ações abertas",abertas.length,bdg(atr.length+" atrasada(s)",atr.length?"p-crit":"p-ok"),"planos")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6">
   <div class="col-span-12 xl:col-span-7"><div class="card h-full fade-up"><div class="card-h"><div><h3>Respostas por dia</h3><p class="xs muted">Últimos 14 dias, todas as campanhas</p></div></div>${chartCols(D,{h:230,name:"Respostas"})}</div></div>
   <div class="col-span-12 xl:col-span-5"><div class="card h-full fade-up"><div class="card-h"><h3>Saúde das campanhas</h3><a class="small" href="#campanhas">Ver todas</a></div>
    ${ativas.map(c=>{ const n = c.respostas.filter(r=>r.ok).length, a = c.volume?n/c.volume*100:0, ok = a>=70 || (dias(c.prazo)>7 && a>=40); return `<a href="#camp-${c.id}" class="block" style="text-decoration:none;padding:12px 0;border-top:1px solid var(--line)"><div class="row between"><b class="small" style="color:var(--ink)">${esc(c.nome)}</b><span class="pill ${ok?"p-ok":"p-warn"}">${ok?"Dentro da meta":"Exige ação"}</span></div><div class="row between xs muted" style="margin:6px 0 4px"><span>${n}/${c.volume} respostas · prazo ${fd(c.prazo)}</span><span class="num">${pct(a)}</span></div><div class="bar"><i style="width:${Math.min(100,a)}%;background:${ok?"var(--ok)":"var(--warn)"}"></i></div></a>`; }).join("")||'<p class="small muted">Nenhuma campanha ativa.</p>'}</div></div>
   <div class="col-span-12 xl:col-span-6"><div class="card h-full fade-up"><div class="card-h"><h3>Sinais de atenção</h3><span class="pill p-crit">${alv.filter(x=>x.d<0).length+atr.length} críticos</span></div>
    ${[...alv.map(x=>({t:x.d<0?"crit":"warn",i:"shield",m:`${x.c.id} · ${x.c.nome} — ${x.d<0?"vencido há "+(-x.d)+" dia(s)":"vence em "+x.d+" dia(s)"}`,r:"conformidade"})),...atr.map(p=>({t:"crit",i:"kanban",m:`${p.id} · ${p.titulo} — atrasada há ${-dias(p.prazo)} dia(s)`,r:"planos"})),...S.formularios.map(prepInst).filter(f=>!isPub(f)&&!isArq(f)&&validarRegras(f).some(e=>e.t==="crit")).map(f=>({t:"warn",i:"route",m:`${f.nome}: regras com referência quebrada`,r:"regras",sel:f.id}))].slice(0,8).map(a=>`<div class="alert"><span class="ai" style="background:var(--${a.t}-soft);color:var(--${a.t})">${ico(a.i)}</span><div style="flex:1;min-width:0"><div class="small" style="font-weight:500;color:var(--ink)">${esc(a.m)}</div><a class="xs" href="#${a.r}" ${a.sel?`data-act="stu-abrir" data-id="${a.sel}" data-r="${a.r}"`:""}>Abrir</a></div></div>`).join("")||'<p class="small muted">Nada pendente. 🎉</p>'}</div></div>
   <div class="col-span-12 xl:col-span-6"><div class="card h-full fade-up"><div class="card-h"><h3>Últimos resultados</h3><a class="small" href="#resultados">Resultados</a></div>
    ${C.filter(c=>c.respostas.length).slice(0,4).map(c=>{ const x = calcCamp(c); return `<a href="#res-${c.id}" class="flex items-center gap-4" style="text-decoration:none;padding:12px 0;border-top:1px solid var(--line)"><div class="grid h-12 w-12 flex-none place-items-center rounded-xl text-sm font-semibold" style="background:var(--accent-soft);color:var(--accent)">${Math.round(x.indice)}</div><div style="flex:1;min-width:0"><p class="small b truncate" style="color:var(--ink)">${esc(c.nome)}</p><p class="xs muted">${esc(cliNome(c.cliente))} · ${x.R.length} respostas · favorabilidade ${pct(x.fav)}${x.enps!=null?" · eNPS "+Math.round(x.enps):""}</p></div>${campPill(c.status)}</a>`; }).join("")}</div></div>
  </div>`;
}

/* ---------------- TEL-04 CAMPANHAS ---------------- */
function vCampanhas(){
  const C = fc(S.campanhas||[]);
  return head("Diagnósticos","Campanhas de coleta","Aplique um instrumento publicado a um público e período. Contrato vencido bloqueia novas campanhas (RN-10).",
    can("editar")||S.perfil==="Analista"?`<button class="btn primary" data-act="camp-nova">${ico("plus")} Nova campanha</button>`:"")
  + `<div class="grid g4" style="margin-bottom:20px">${ST_CAMP.slice(0,4).map((s,i)=>kpi(s,C.filter(c=>c.status===s).length,i===2?sum(C.filter(c=>c.status==="Ativa"),c=>c.respostas.length)+" respostas em coleta":"",["edit","search","play","stop"][i],["acc","","ok","warn"][i])).join("")}</div>`
  + `<div class="grid g3">${C.map(c=>{ const f = formById(c.form), n = c.respostas.filter(r=>r.ok).length, a = c.volume?n/c.volume*100:0; return `<div class="card hov stack fade-up" data-act="go" data-r="camp-${c.id}" style="gap:10px">
     <div class="row between">${campPill(c.status)}<span class="tag">${esc(c.acesso)}</span></div><h3>${esc(c.nome)}</h3>
     <div class="xs muted">${esc(cliNome(c.cliente))} · ${esc(f.nome)} v${c.versao}</div>
     <div class="row between xs muted"><span>${n} de ${c.volume} respostas</span><span class="num">${pct(a)}</span></div><div class="bar"><i style="width:${Math.min(100,a)}%"></i></div>
     <div class="row between xs muted"><span>Prazo ${fd(c.prazo)}${c.status==="Ativa"&&dias(c.prazo)>=0?" ("+dias(c.prazo)+" dias)":""}</span><span>k ≥ ${c.k}</span></div></div>`; }).join("") || '<div class="empty">Nenhuma campanha.</div>'}</div>`;
}
function vCamp(){
  const id = rota().slice(5), c = CAMP(id); if (!c) return `<div class="empty">Campanha não encontrada. <a href="#campanhas">Voltar</a></div>`;
  const f = formById(c.form), R = c.respostas.filter(r=>r.ok), a = c.volume?R.length/c.volume*100:0, k = c.k;
  const baseUrl = typeof PUB_BASE !== "undefined" ? PUB_BASE : (location.origin + location.pathname);
  const url = f && f.link && f.link.slug ? baseUrl + "#pub-" + f.link.slug : baseUrl + "#r-" + c.id;
  const realQr = typeof qrDataUrl === "function" ? qrDataUrl(url, 5) : "";
  const D = []; for (let i=-13;i<=0;i++){ const d = addD(i); D.push({l:fd(d).slice(0,6),v:R.filter(r=>r.data===d).length}); }
  const prox = {Rascunho:"Revisão",Revisão:"Ativa",Ativa:"Pausada",Pausada:"Ativa"}[c.status];
  return head(`Campanha · ${esc(cliNome(c.cliente))}`, esc(c.nome), `${esc(f.nome)} v${c.versao} · ${esc(c.publico)} · prazo ${fd(c.prazo)}`,
    `${campPill(c.status)}${prox&&c.status!=="Encerrada"?`<button class="btn primary" data-act="camp-st" data-id="${c.id}" data-v="${prox}">${{Revisão:"Enviar para revisão",Ativa:c.status==="Pausada"?"Retomar":"Ativar coleta",Pausada:"Pausar"}[prox]}</button>`:""}${c.status==="Ativa"||c.status==="Pausada"?`<button class="btn" data-act="camp-st" data-id="${c.id}" data-v="Encerrada">Encerrar</button>`:""}<button class="btn" data-act="camp-edit" data-id="${c.id}" ${c.status==="Encerrada"?"disabled":""}>${ico("edit")} Editar</button><a class="btn" href="#r-${c.id}">${ico("play")} Abrir como respondente</a><a class="btn" href="#res-${c.id}">${ico("chart")} Resultados</a>`)
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Convidados",c.volume,esc(c.acesso),"users")}${kpi("Concluídas",R.length,`${c.respostas.length-R.length} em andamento`,"check","ok")}${kpi("Adesão",pct(a),a>=70?"meta de 70% atingida":"meta: 70%","target",a>=70?"ok":"warn")}${kpi("Anonimato",`k ≥ ${k}`,f.anon?"respostas por token, sem vínculo ao nome":"instrumento identificado","shield","acc")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6">
   <div class="col-span-12 xl:col-span-8"><div class="card fade-up" style="margin-bottom:20px"><div class="card-h"><h3>Respostas por dia</h3><span class="xs muted">14 dias</span></div>${chartCols(D,{h:200,name:"Respostas"})}</div>
    <div class="card fade-up"><div class="card-h"><h3>Adesão por departamento</h3><span class="xs muted">contagens abaixo de k aparecem como "&lt;${k}"</span></div>
     ${(c.setores||[]).map(s=>{ const n = R.filter(r=>r.setor===s).length, vol = Math.max(n, Math.round(c.volume/(c.setores.length||1))); return `<div style="padding:10px 0;border-top:1px solid var(--line)"><div class="row between small"><b>${esc(s)}</b><span class="num">${n<k?"&lt;"+k:n} respostas</span></div><div class="bar" style="margin-top:6px"><i style="width:${n<k?4:Math.min(100,n/vol*100)}%;background:${n<k?"var(--muted)":"var(--accent)"}"></i></div></div>`; }).join("")}</div></div>
   <div class="col-span-12 xl:col-span-4"><div class="card fade-up" style="text-align:center;margin-bottom:20px"><h3 style="margin-bottom:12px">Acesso e QR Code</h3><div style="display:grid;place-items:center">${realQr?`<img src="${realQr}" alt="QR Code da campanha" width="168" height="168" style="image-rendering:pixelated;border-radius:10px;border:1px solid var(--line);background:#fff;padding:6px">`:qrSvg(c.id)}</div>
     <div class="xs muted" style="margin:10px 0;word-break:break-all">${esc(url)}</div><div class="row" style="justify-content:center;gap:8px"><button class="btn sm" data-act="copy-txt" data-v="${esc(url)}">${ico("link")} Copiar link</button><button class="btn sm" data-act="camp-tokens" data-id="${c.id}">${ico("users")} Convites</button></div>
     <a class="btn sm" style="margin-top:8px" href="https://wa.me/?text=${encodeURIComponent("Sua opinião importa! Responda a pesquisa: "+url)}" target="_blank" rel="noopener">${ico("whats")} WhatsApp</a></div>
    <div class="card fade-up"><div class="card-h"><h3>Lembretes</h3><span class="pill ${c.lembretes?"p-ok":"p-mut"}">${c.lembretes?"Automáticos":"Desligados"}</span></div><p class="xs muted">Enviados a quem ainda não concluiu, a cada 3 dias até o prazo.</p>
     <button class="btn sm primary" data-act="camp-lembrete" data-id="${c.id}" style="margin-top:10px" ${c.status!=="Ativa"?"disabled":""}>${ico("bell")} Enviar lembrete agora</button>
     <div class="xs muted" style="margin-top:10px">${(c.lembLog||[]).slice(0,3).map(l=>`${fd(l.data)} · ${l.n} pessoas`).join("<br>")||"Nenhum lembrete manual enviado."}</div></div></div></div>`;
}

/* ---------------- TEL-05 EXPERIÊNCIA DO RESPONDENTE ---------------- */
let RUNC = null;
function runCtx(cid){
  if (!RUNC || RUNC.cid!==cid){ const sv = (S.rascCamp||{})[cid]; RUNC = {cid, resp:sv?{...sv.resp}:{}, mem:{}, tmp:{}, consent:sv?sv.consent:false, fim:false, preview:false}; }
  return RUNC;
}
function vRunner(){
  const cid = rota().slice(2), c = CAMP(cid);
  if (!c) return `<div class="empty">Pesquisa não encontrada.</div>`;
  const X = runCtx(cid), f = formById(c.form), I = instVer(f, c.versao);
  const shell = inner => `<div class="runner"><div class="row between" style="margin-bottom:14px"><div class="row nowrap" style="gap:10px">${monoCli(CLI(c.cliente)||{fantasia:"?"},"width:36px;height:36px;border-radius:10px")}<div><b class="small">${esc(c.nome)}</b><div class="xs muted">${esc(cliNome(c.cliente))}${X.preview?" · pré-visualização (não conta na base)":""}</div></div></div>${S.perfil!=="Respondente"?`<a class="btn sm ghost" href="#camp-${c.id}">Sair</a>`:`<a class="btn sm ghost" href="#minhas">Minhas pesquisas</a>`}</div>${inner}</div>`;
  if (c.status!=="Ativa" && !X.preview) return shell(`<div class="card" style="text-align:center;padding:32px"><h2>Pesquisa ${c.status==="Encerrada"?"encerrada":"indisponível"}</h2><p class="small muted" style="margin-top:6px">Esta campanha está com status "${esc(c.status)}" e não está recebendo respostas.</p>${can("editar")?`<button class="btn primary" data-act="run-preview" style="margin-top:14px">${ico("play")} Pré-visualizar</button>`:""}</div>`);
  if (X.fim) return shell(`<div class="card fade-up" style="text-align:center;padding:40px"><span class="grid h-16 w-16 place-items-center rounded-full bg-success-50 text-success-600" style="margin:0 auto 14px">${ico("check",30)}</span><h2>Obrigado pela sua participação!</h2><p class="small muted" style="margin-top:8px">${f.anon?`Suas respostas são anônimas e só aparecem em grupos com pelo menos ${c.k} pessoas.`:"Suas respostas foram registradas."}</p>${/QR|quiosque/i.test(c.acesso)||X.preview?`<button class="btn primary" data-act="run-novo" style="margin-top:16px">Nova resposta (modo quiosque)</button>`:""}</div>`);
  if (!X.consent) return shell(`<div class="card fade-up" style="padding:28px"><span class="pill p-acc">${esc(I.nome||f.nome)}</span><h2 style="margin:12px 0 8px">Antes de começar</h2>
    <ul class="small" style="margin:0 0 14px 18px;line-height:1.8"><li>Tempo estimado: ${esc(f.tempo||"10 min")} · uma pergunta por tela</li><li>${f.anon?`Participação anônima: resultados só são exibidos em grupos com ${c.k} ou mais respostas`:"Participação identificada para devolutiva individual"}</li><li>Seu progresso é salvo automaticamente — você pode voltar depois</li><li>Finalidade: ${esc(S.politicas.finalidade)} · retenção de ${S.politicas.retencao} meses</li></ul>
    <label class="row nowrap small" style="gap:10px;padding:14px;border:1px solid var(--line);border-radius:12px"><input type="checkbox" id="runConsent"> Li e concordo com o tratamento dos meus dados conforme o termo ${esc(S.politicas.termo)} (LGPD).</label>
    <div class="row between" style="margin-top:16px"><span class="xs muted">Atalhos: números escolhem, Enter avança, ← volta</span><button class="btn primary" data-act="run-start">Começar ${ico("arrow")}</button></div></div>`);
  const m = motor(I, X.resp), qs = qsDe(I), q = m.atual ? qs.find(x=>x.id===m.atual) : null;
  if (!q) return shell(`<div class="card fade-up" style="text-align:center;padding:32px"><h2>Tudo pronto!</h2><p class="small muted" style="margin-top:6px">Você respondeu ${Object.keys(X.resp).length} pergunta(s). Revise ou envie.</p><div class="row" style="justify-content:center;margin-top:16px;gap:10px"><button class="btn" data-act="run-back">${ico("back")} Revisar</button><button class="btn green" data-act="run-enviar">Enviar respostas ${ico("check")}</button></div></div>`);
  const pos = m.path.indexOf(q.id)+1, tot = Math.max(pos, m.visiveis);
  return shell(`<div class="bar" style="margin-bottom:6px"><i style="width:${(pos-1)/tot*100}%;animation:none;transition:width .35s"></i></div><div class="row between xs muted" style="margin-bottom:16px"><span class="num">Pergunta ${pos} de ${tot} · ${esc(q.secNome)}</span><span>${ico("check",12)} salvo automaticamente</span></div>
   <div class="card fade-up" style="padding:26px"><h2 style="margin-bottom:18px">${esc(q.t)}${q.obrig?"":' <span class="xs muted">(opcional)</span>'}</h2>${qInput(q, X.resp[q.id] ?? X.mem[q.id], "run", X.tmp[q.id])}</div>
   <div class="row between" style="margin-top:14px"><button class="btn" data-act="run-back" ${pos<=1?"disabled":""}>${ico("back")} Anterior</button><button class="btn primary" data-act="run-next">Próxima ${ico("arrow")}</button></div>`);
}
let minhasPesId = null;
function vMinhas(){
  const cliIds = new Set((S.clientes||[]).map(c => c.id));
  const colabs = fc(S.colaboradores).filter(p => p.status !== "Inativo" && p.cliente && cliIds.has(p.cliente));
  if (!minhasPesId || !colabs.some(p => p.id === minhasPesId)) minhasPesId = colabs[0] ? colabs[0].id : "";
  const pes = PES(minhasPesId) || null;
  const C = (S.campanhas||[]).filter(c => c.status==="Ativa" && (!pes || c.cliente===pes.cliente));
  const cys = (S.ciclos||[]).filter(cy => cy.status!=="Encerrado" && (!pes || cy.cliente===pes.cliente));

  const guiaFluxo = `<div class="banner info" style="margin-bottom:14px">
    <span><b>Como funciona o fluxo completo:</b> <b>1)</b> Cadastre o Cliente → <b>2)</b> Crie o Contrato e selecione os Serviços → <b>3)</b> Cadastre os Profissionais → <b>4)</b> Crie e envie a Pesquisa, Avaliação de Desempenho ou DISC → <b>5)</b> O profissional responde aqui (ou pelo link público) → <b>6)</b> Você visualiza os resultados em <b>Resultados</b> ou <b>Avaliações</b>.</span>
  </div>`;

  const previewBar = can("editar") ? `<div class="card flat row between" style="padding:12px 14px;margin-bottom:14px;gap:10px;flex-wrap:wrap">
    <div class="small"><b>Pré-visualização do respondente:</b> escolha um profissional para ver e responder exatamente o que ele recebe.</div>
    ${colabs.length ? `<select id="minhasPesSel" style="width:auto;min-width:240px">${colabs.map(p=>`<option value="${esc(p.id)}" ${p.id===minhasPesId?"selected":""}>${esc(p.nome)} · ${esc(cliNome(p.cliente))}</option>`).join("")}</select>` : `<button class="btn sm primary" data-act="pes-novo">${ico("plus",14)} Cadastrar profissional</button>`}
  </div>` : "";

  const cards = [];
  C.forEach(c => {
    const f = formById(c.form), d = (S.rascCamp||{})[c.id];
    cards.push(`<div class="card stack fade-up" style="gap:10px">
      <div class="row between"><span class="pill ${d&&d.done?"p-ok":d?"p-warn":"p-acc"}">${d&&d.done?"Respondida":d?"Em andamento":"Pesquisa ativa"}</span><span class="xs muted">Pesquisa</span></div>
      <h3>${esc(c.nome)}</h3>
      <p class="xs muted">${esc(cliNome(c.cliente))} · ${esc(f.tempo||"10 min")} · prazo ${fd(c.prazo)}</p>
      <a class="btn primary" href="#r-${c.id}" style="margin-top:auto;justify-content:center">${d&&!d.done?"Continuar":"Responder pesquisa"} ${ico("arrow")}</a>
    </div>`);
  });

  cys.forEach(cy => {
    const av = (pes && cy.av && cy.av[pes.id]) || {};
    const doneAuto = !!av.auto, doneGest = !!av.gestor;
    cards.push(`<div class="card stack fade-up" style="gap:10px">
      <div class="row between"><span class="pill ${doneAuto&&doneGest?"p-ok":"p-acc"}">${doneAuto&&doneGest?"Concluída":"Avaliação de desempenho"}</span><span class="xs muted">${esc(cy.modelo||"180°")}</span></div>
      <h3>${esc(cy.nome)}</h3>
      <p class="xs muted">${esc(cliNome(cy.cliente))} · prazo ${fd(cy.prazo)} · Auto: <b>${doneAuto?"OK":"Pendente"}</b> · Gestor: <b>${doneGest?"OK":"Pendente"}</b></p>
      <div class="row" style="margin-top:auto;gap:6px;flex-wrap:wrap">
        <button class="btn sm primary" data-act="aval-registrar" data-id="${esc(cy.id)}" data-p="${esc(pes?pes.id:"")}" data-papel="auto">${doneAuto?"Editar Autoavaliação":"Responder Autoavaliação"}</button>
        ${can("editar")?`<button class="btn sm" data-act="aval-registrar" data-id="${esc(cy.id)}" data-p="${esc(pes?pes.id:"")}" data-papel="gestor">${doneGest?"Editar Gestor":"Responder como Gestor"}</button>`:""}
        ${doneGest?`<a class="btn sm ghost" href="#aval-${esc(cy.id)}-${esc(pes?pes.id:"")}">Ver resultado</a>`:""}
      </div>
    </div>`);
  });

  if (pes){
    const jaDisc = (S.disc||[]).find(d => d.colab === pes.id);
    cards.push(`<div class="card stack fade-up" style="gap:10px">
      <div class="row between"><span class="pill ${jaDisc?"p-ok":"p-v"}">${jaDisc?"DISC concluído":"Teste comportamental"}</span><span class="xs muted">DISC · ~6 min</span></div>
      <h3>Perfil Comportamental DISC</h3>
      <p class="xs muted">${esc(pes.nome)} · 12 blocos de escolha forçada para autoconhecimento e comunicação.</p>
      <div class="row" style="margin-top:auto;gap:6px">
        <button class="btn sm primary" data-act="disc-start-pes" data-id="${esc(pes.id)}">${jaDisc?"Responder novamente":"Responder DISC"} ${ico("arrow",14)}</button>
        ${jaDisc?`<a class="btn sm ghost" href="#disc">Ver perfil</a>`:""}
      </div>
    </div>`);
  }

  const emptyGuide = `<div class="card" style="padding:24px;text-align:center">
    <h3>Nenhuma pesquisa ou avaliação aberta ainda</h3>
    <p class="small muted" style="margin:6px auto 14px;max-width:560px">Siga o passo a passo para enviar uma pesquisa ou avaliação ao profissional e visualizar os resultados:</p>
    <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
      ${!(S.clientes||[]).length ? `<button class="btn sm primary" data-act="cli-novo">1. Cadastrar Cliente</button>` : ""}
      ${!(S.contratos||[]).length ? `<button class="btn sm primary" data-act="contrato-novo">2. Cadastrar Contrato e Serviços</button>` : ""}
      ${!colabs.length ? `<button class="btn sm primary" data-act="pes-novo">3. Cadastrar Profissionais</button>` : ""}
      <a class="btn sm primary" href="#assistente-diag">Criar e enviar Pesquisa</a>
      <button class="btn sm" data-act="ciclo-novo">Criar Ciclo de Desempenho</button>
      <a class="btn sm ghost" href="#resultados">Visualizar Resultados</a>
    </div>
  </div>`;

  return head("Respondente","Minhas pesquisas", pes ? `Olá, ${esc(pes.nome)}! Aqui estão as pesquisas, avaliações de desempenho e testes abertos para responder.` : "Pesquisas e avaliações abertas para responder.","")
  + guiaFluxo + previewBar
  + (cards.length ? `<div class="grid g3">${cards.join("")}</div>` : emptyGuide);
}

/* ---------------- TEL-06 RESULTADOS ---------------- */
function vResultados(){
  const L = fc(S.campanhas||[]).filter(c=>c.respostas.length);
  return head("Diagnósticos","Resultados","Índice geral, favorabilidade, eNPS, dimensões e mapa de calor por unidade — sempre respeitando o limiar de anonimato.","")
  + tbl(["Campanha","Cliente","Status",">Base válida",">Índice",">Favorabilidade",">eNPS",""], L.map(c=>{ const x = calcCamp(c); return `<tr class="click" data-act="go" data-r="res-${c.id}"><td class="b">${esc(c.nome)}<div class="xs muted">${esc(x.f.nome)} v${c.versao}</div></td><td>${esc(cliNome(c.cliente))}</td><td>${campPill(c.status)}</td><td class="r num">${x.R.length} <span class="xs muted">(${pct(x.ades)})</span></td><td class="r num b">${Math.round(x.indice)}</td><td class="r num">${pct(x.fav)}</td><td class="r num">${x.enps==null?"—":Math.round(x.enps)}</td><td>${ico("arrow")}</td></tr>`; }),{empty:"Nenhuma campanha com respostas."})
  + `<div class="grid g2" style="margin-top:20px">${S.aplicacoes.length?`<div class="card"><div class="card-h"><h3>Diagnósticos organizacionais aplicados</h3><a class="small" href="#diagnosticos">Abrir</a></div><p class="xs muted">Mapa de maturidade, lacunas e proposta automática ficam em Diagnósticos aplicados.</p></div>`:""}<div class="card"><div class="card-h"><h3>Avaliações 180/360</h3><a class="small" href="#avaliacoes">Abrir</a></div><p class="xs muted">IDS, ICP, calibragem e relatórios individuais ficam no módulo Pessoas.</p></div></div>`;
}
function vRes(){
  const c = CAMP(rota().slice(4)); if (!c) return `<div class="empty">Campanha não encontrada.</div>`;
  const x = calcCamp(c);
  const antX = x.ant ? calcCamp(x.ant) : null;
  const delta = d => { if (!antX) return ""; const o = antX.dimL.find(y=>y.d===d.d); if (!o) return ""; const v = d.pct-o.pct; return `<span class="${v>=0?"trend-up":"trend-dn"} xs">${v>=0?"↑":"↓"} ${Math.abs(v).toFixed(0)}</span>`; };
  const dims = x.dimL.filter(d=>d.d!=="eNPS");
  return head(`Resultados · ${esc(cliNome(c.cliente))}`, esc(c.nome), `${esc(x.f.nome)} v${c.versao} · ${x.R.length} respostas válidas de ${c.volume} · limiar k=${x.k}`,
     `<a class="btn" href="#camp-${c.id}">${ico("send")} Campanha</a><button class="btn" data-act="res-ia" data-id="${c.id}">${ico("spark")} Leitura com IA</button><button class="btn primary" data-act="rel-de" data-c="${c.id}">${ico("doc")} Relatório</button>`)
  + (x.alertas.length?`<div class="card flat" style="margin-bottom:20px">${x.alertas.map(a=>`<div class="row nowrap small" style="gap:8px;padding:4px 0;color:var(--${a.t==="acc"?"accent":a.t})">${ico("alert",14)}<span>${esc(a.m)}</span></div>`).join("")}</div>`:"")
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Índice geral",Math.round(x.indice),"0–100, média das dimensões","chart",x.indice>=70?"ok":x.indice>=55?"warn":"crit")}${kpi("Favorabilidade",pct(x.fav),"respostas 4–5 na escala","heart","acc")}${kpi("eNPS",x.enps==null?"—":Math.round(x.enps),"% promotores − % detratores","star",x.enps==null?"":x.enps>=30?"ok":x.enps>=0?"warn":"crit")}${kpi("Base válida",x.R.length,`adesão ${pct(x.ades)}`,"users",x.ades>=60?"ok":"warn")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6" style="margin-bottom:20px">
   <div class="col-span-12 xl:col-span-7"><div class="card h-full fade-up"><div class="card-h"><h3>Dimensões (0–100)</h3>${antX?`<span class="xs muted">vs ${esc(x.ant.nome)}</span>`:""}</div>
    ${dims.map(d=>`<div style="padding:9px 0"><div class="row between small"><b>${esc(d.d)}</b><span class="row nowrap" style="gap:8px">${delta(d)}<b class="num">${Math.round(d.pct)}</b></span></div><div class="bar" style="margin-top:6px"><i style="width:${d.pct}%;background:${d.pct>=70?"var(--ok)":d.pct>=55?"var(--warn)":"var(--crit)"}"></i></div><div class="xs muted" style="margin-top:3px">Favorabilidade ${pct(d.fav)} · ${d.n} respostas</div></div>`).join("")}</div></div>
   <div class="col-span-12 xl:col-span-5"><div class="card h-full fade-up"><div class="card-h"><h3>Perfil das dimensões</h3></div>${dims.length>=3?chartRadar(dims.map(d=>d.d),[{name:"Atual",vals:dims.map(d=>Math.round(d.pct)),c:"#465fff"}].concat(antX?[{name:"Ciclo anterior",vals:dims.map(d=>{ const o = antX.dimL.find(y=>y.d===d.d); return o?Math.round(o.pct):0; }),c:"#98a2b3",dash:true}]:[]),{max:100}):'<p class="small muted">Poucas dimensões para o radar.</p>'}</div></div></div>
  <div class="card fade-up" style="margin-bottom:20px"><div class="card-h"><div><h3>Mapa de calor · pergunta × unidade</h3><p class="xs muted">Células cinza: unidade com menos de ${x.k} respostas (oculta para proteger o anonimato)</p></div>
    <div class="row xs muted" style="gap:10px">${[["≥75","rgba(18,183,106,.85)"],["60–74","rgba(18,183,106,.45)"],["45–59","rgba(247,144,9,.55)"],["<45","rgba(240,68,56,.7)"]].map(([l,c])=>`<span class="row nowrap" style="gap:4px"><i style="width:12px;height:12px;border-radius:3px;background:${c};display:inline-block"></i>${l}</span>`).join("")}</div></div>
   <div class="tbl-wrap" style="padding:0"><table class="tbl heat"><thead><tr><th>Pergunta</th>${x.setores.map(s=>`<th class="r">${esc(s)}<div class="xs muted" style="font-weight:400">n=${x.nSet[s]<x.k?"&lt;"+x.k:x.nSet[s]}</div></th>`).join("")}</tr></thead><tbody>
   ${x.heat.map(h=>`<tr><td class="small" style="min-width:240px">${esc(h.q.t)}</td>${h.cells.map(v=>`<td class="r"><span class="hcell" style="background:${heatCor(v)}">${v==null?"—":Math.round(v)}</span></td>`).join("")}</tr>`).join("")}</tbody></table></div></div>
  <div class="grid g2"><div class="card fade-up"><div class="card-h"><div><h3>Temas dos comentários</h3><p class="xs muted">Agrupamento automático — revise antes de compartilhar (revisão humana)</p></div><span class="pill p-acc">${x.textos.length} comentários</span></div>
    ${x.temas.map(t=>`<div style="padding:10px 0;border-top:1px solid var(--line)"><div class="row between small"><b>${esc(t.n)}</b><span class="num">${t.c.length}</span></div><div class="bar" style="margin:6px 0"><i style="width:${t.c.length/Math.max(1,x.textos.length)*100}%;background:var(--violet)"></i></div><div class="xs muted">“${esc(t.c[0])}”</div></div>`).join("")||'<p class="small muted">Sem comentários abertos.</p>'}</div>
   <div class="card fade-up"><div class="card-h"><h3>Perguntas críticas</h3><span class="xs muted">menor favorabilidade</span></div>
    ${x.porQ.slice().sort((a,b)=>a.fav-b.fav).slice(0,6).map(p=>`<div class="row nowrap" style="gap:10px;padding:9px 0;border-top:1px solid var(--line)"><span class="pill ${p.fav<50?"p-crit":p.fav<65?"p-warn":"p-ok"} num">${pct(p.fav)}</span><span class="small" style="flex:1">${esc(p.q.t)}</span>${can("editar")||S.perfil==="Gestor"?`<button class="btn sm ghost" data-act="plano-de-res" data-c="${c.id}" data-t="${esc(p.q.t)}" title="Criar plano de ação">${ico("plus",14)}</button>`:""}</div>`).join("")}</div></div>`;
}

/* ---------------- TEL-07 RELATÓRIOS ---------------- */
const RELST = {c:null, modelo:"exec", setor:"", tok:""};
function relHtml(c, x, modelo){
  const wm = S.politicas.marcaDagua ? `<div class="wm">CONFIDENCIAL · ${esc(S.tenant.nome)} · ${esc(S.perfil)} · ${new Date().toLocaleDateString("pt-BR")}</div>` : "";
  const dims = x.dimL.filter(d=>d.d!=="eNPS"), forc = dims.slice().sort((a,b)=>b.pct-a.pct).slice(0,2), risc = dims.slice().sort((a,b)=>a.pct-b.pct).slice(0,2);
  const antCalc = x.ant ? calcCamp(x.ant) : null;
  const planos = S.planos.filter(p=>p.origem===c.id);
  const bar = d => `<tr><td>${esc(d.d)}</td><td style="width:55%"><div style="height:8px;border-radius:9px;background:#eef1f5"><div style="height:8px;border-radius:9px;width:${d.pct}%;background:${d.pct>=70?"#12b76a":d.pct>=55?"#f79009":"#f04438"}"></div></div></td><td style="text-align:right"><b>${Math.round(d.pct)}</b></td></tr>`;
  const cab = (t) => `<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #465fff;padding-bottom:12px;margin-bottom:16px"><div><div style="font-size:11px;color:#667085;text-transform:uppercase;letter-spacing:.06em">${esc(t)}</div><h2 style="margin:4px 0 0;font-size:22px">${esc(c.nome)}</h2><div style="font-size:12px;color:#667085">${esc(cliNome(c.cliente))} · ${esc(x.f.nome)} v${c.versao} · ${x.R.length} respostas · k=${x.k}</div></div><div style="text-align:right;font-size:12px;color:#667085"><b style="color:#465fff">${esc(S.tenant.nome)}</b><br>${new Date().toLocaleDateString("pt-BR")}</div></div>`;
  if (modelo==="exec") return `<div class="relpage">${wm}${cab("Relatório executivo")}
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px">${[["Índice geral",Math.round(x.indice)],["Favorabilidade",pct(x.fav)],["eNPS",x.enps==null?"—":Math.round(x.enps)],["Adesão",pct(x.ades)]].map(([l,v])=>`<div style="border:1px solid #e4e7ec;border-radius:12px;padding:12px"><div style="font-size:11px;color:#667085">${l}</div><div style="font-size:22px;font-weight:700">${v}</div></div>`).join("")}</div>
    <h3 style="font-size:14px">Dimensões</h3><table style="width:100%;font-size:13px;border-collapse:collapse">${dims.map(bar).join("")}</table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px"><div><h3 style="font-size:14px;color:#039855">Forças</h3><ul style="font-size:13px">${forc.map(d=>`<li>${esc(d.d)} (${Math.round(d.pct)})</li>`).join("")}</ul></div><div><h3 style="font-size:14px;color:#d92d20">Riscos</h3><ul style="font-size:13px">${risc.map(d=>`<li>${esc(d.d)} (${Math.round(d.pct)})</li>`).join("")}${x.alertas.map(a=>`<li>${esc(a.m)}</li>`).join("")}</ul></div></div>
    ${antCalc?`<h3 style="font-size:14px">Comparação com ${esc(x.ant.nome)}</h3><p style="font-size:13px">${x.ant.versao!==c.versao?"Versões diferentes do instrumento: comparação apenas por dimensão. ":""}${dims.map(d=>{ const o = antCalc.dimL.find(y=>y.d===d.d); return o?`${esc(d.d)} ${d.pct-o.pct>=0?"+":""}${Math.round(d.pct-o.pct)}`:""; }).filter(Boolean).join(" · ")}</p>`:""}
    <h3 style="font-size:14px">Plano de ação</h3>${planos.length?`<ul style="font-size:13px">${planos.map(p=>`<li>${esc(p.titulo)} — ${esc(p.resp)}, prazo ${fd(p.prazo)} (${esc(p.status)})</li>`).join("")}</ul>`:`<p style="font-size:13px;color:#667085">Nenhuma ação vinculada a esta campanha. Crie ações a partir das perguntas críticas.</p>`}
    <p style="font-size:11px;color:#98a2b3;margin-top:18px">Resultados de grupos com menos de ${x.k} respostas foram omitidos. Questionários não substituem processos técnicos nem revisão profissional.</p></div>`;
  if (modelo==="gestor"){ const s = RELST.setor || x.setores[0], n = x.nSet[s]||0;
    if (n < x.k) return `<div class="relpage">${wm}${cab("Relatório do gestor · "+s)}<p style="font-size:14px">O recorte <b>${esc(s)}</b> tem ${n} resposta(s), abaixo do limiar de anonimato (k=${x.k}). Para proteger os respondentes, este relatório não pode ser gerado. Use o relatório executivo agregado.</p></div>`;
    const rr = x.R.filter(r=>r.setor===s), dd = dims.map(d=>{ const qs = x.porQ.filter(p=>(x.I.secoes[p.q.si].dim||p.q.secNome)===d.d); const v = qs.flatMap(p=>rr.map(r=>score2(p.q,r.resp[p.q.id])).filter(y=>y!=null)); return {d:d.d, pct:v.length?(avg(v)-1)/4*100:0, geral:d.pct}; });
    return `<div class="relpage">${wm}${cab("Relatório do gestor · "+s)}<p style="font-size:13px">${rr.length} respostas no recorte autorizado. Comentários individuais não são exibidos; temas aparecem só quando citados por 3 ou mais pessoas.</p>
     <table style="width:100%;font-size:13px;border-collapse:collapse"><tr><th style="text-align:left">Dimensão</th><th style="text-align:right">Seu time</th><th style="text-align:right">Empresa</th></tr>${dd.map(d=>`<tr><td>${esc(d.d)}</td><td style="text-align:right"><b>${Math.round(d.pct)}</b></td><td style="text-align:right">${Math.round(d.geral)}</td></tr>`).join("")}</table>
     <h3 style="font-size:14px">Ações sugeridas</h3><ul style="font-size:13px">${dd.slice().sort((a,b)=>a.pct-b.pct).slice(0,2).map(d=>`<li>Conversar com o time sobre ${esc(d.d.toLowerCase())} e combinar uma ação de 30 dias.</li>`).join("")}</ul></div>`; }
  /* individual */
  if (x.f.anon) return `<div class="relpage">${wm}${cab("Relatório individual")}<p style="font-size:14px">Este instrumento é <b>anônimo</b>: respostas não têm vínculo com pessoas, então a devolutiva individual não está disponível (R-P2). Para devolutivas individuais, use a Avaliação 180/360 ou um instrumento identificado.</p></div>`;
  const r = x.R.find(y=>y.token===RELST.tok) || x.R[0]; if (!r) return `<div class="relpage">${wm}<p>Sem respostas.</p></div>`;
  return `<div class="relpage">${wm}${cab("Devolutiva individual · token "+r.token)}<table style="width:100%;font-size:13px;border-collapse:collapse">${qsDe(x.I).map(q=>`<tr><td style="padding:6px 0;border-bottom:1px solid #f2f4f7">${esc(q.t)}</td><td style="text-align:right;border-bottom:1px solid #f2f4f7"><b>${esc(respTxt(r.resp[q.id]))}</b></td></tr>`).join("")}</table><p style="font-size:11px;color:#98a2b3;margin-top:14px">Devolutiva liberada mediante aprovação do consultor (RN-07). Limites: o resultado apoia a conversa de desenvolvimento e não é critério único de decisão.</p></div>`;
}
function vRelatorios(){
  const L = (S.campanhas||[]).filter(c=>c.respostas.length);
  const c = CAMP(RELST.c) || L[0]; if (!c) return head("Diagnósticos","Relatórios","","")+'<div class="empty">Sem campanhas com respostas.</div>';
  RELST.c = c.id; const x = calcCamp(c);
  const priv = c.status==="Ativa" ? '<span class="pill p-warn">Coleta em andamento: resultado parcial</span>' : "";
  return head("Diagnósticos","Relatórios e exportações","Modelos executivo, do gestor e individual, com marca d'água e proteção por perfil. Toda exportação é registrada na auditoria.",
    `<button class="btn" data-act="rel-print" ${can("exportar")?"":"disabled"}>${ico("doc")} PDF</button><button class="btn" data-act="rel-html" ${can("exportar")?"":"disabled"}>HTML</button><button class="btn" data-act="rel-csv" ${can("exportar")?"":"disabled"}>CSV</button><button class="btn" data-act="rel-json" ${can("exportar")?"":"disabled"}>JSON</button>`)
  + `<div class="card" style="padding:14px 16px;margin-bottom:20px"><div class="row" style="gap:12px"><select id="relC" style="width:auto;min-width:240px">${L.map(y=>`<option value="${y.id}" ${y.id===c.id?"selected":""}>${esc(y.nome)}</option>`).join("")}</select>
     <div class="tabs" style="margin:0">${[["exec","Executivo"],["gestor","Gestor"],["ind","Individual"]].map(([k,l])=>`<button class="${RELST.modelo===k?"on":""}" data-act="rel-mod" data-v="${k}">${l}</button>`).join("")}</div>
     ${RELST.modelo==="gestor"?`<select id="relSetor" style="width:auto">${x.setores.map(s=>`<option ${RELST.setor===s?"selected":""}>${esc(s)}</option>`).join("")}</select>`:""}${priv}
     <span class="xs muted" style="margin-left:auto">${S.politicas.marcaDagua?"Marca d'água ativa":"Sem marca d'água"} · perfil ${esc(S.perfil)}</span></div></div>`
  + `<div id="relPrev" class="card fade-up" style="padding:28px;background:#fff;color:#101828">${relHtml(c, x, RELST.modelo)}</div>`
  + `<div class="grid g3" style="margin-top:20px"><div class="card"><h3>Backup do workspace</h3><p class="xs muted" style="margin:6px 0 10px">JSON completo com instrumentos, versões, campanhas, respostas, controles e auditoria (CA-13).</p><button class="btn sm" data-act="exp-backup">${ico("doc")} Baixar backup JSON</button></div>
     <div class="card"><h3>Trilha de auditoria</h3><p class="xs muted" style="margin:6px 0 10px">Eventos com usuário, perfil, ação, entidade e antes/depois.</p><button class="btn sm" data-act="exp-audit">${ico("doc")} Baixar CSV</button></div>
     <div class="card"><h3>Evidências de conformidade</h3><p class="xs muted" style="margin:6px 0 10px">Controles, evidências anexadas, validade e hash.</p><button class="btn sm" data-act="exp-evid">${ico("doc")} Baixar CSV</button></div></div>`;
}
