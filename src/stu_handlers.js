
/* =====================================================================
   NEXUSCONSULTING — integração: menu, rotas, ações, eventos e estilos
   ===================================================================== */
/* ---------- menu ---------- */
MENU.length = 0;
MENU.push(
 ["Gestão",[
  {n:"Painel",i:"home",r:"painel"},
  {n:"Diagnósticos",i:"pulse",sub:[["dashdiag","Visão geral"],["biblioteca","Biblioteca"],["resultados","Resultados"],["relatorios","Relatórios"],["diagnosticos","Aplicados (SINAPSE)"],["conformidade","Conformidade"]]},
  {n:"Jornadas",i:"route",sub:[["jornadas","Jornadas"],["campanhas","Campanhas"]]}
 ]],
 ["Comercial",[
  {n:"Comercial (CRM)",i:"funnel",r:"crm"},
  {n:"Contratos",i:"file",r:"contratos"},
  {n:"Financeiro",i:"money",sub:[["financeiro","Financeiro"],["analytics","Indicadores"]]},
  {n:"Serviços",i:"box",r:"catalogo"}
 ]],
 ["Clientes",[
  {n:"Clientes",i:"users",sub:[["clientes","Clientes"],["avaliacoes","Avaliação 180/360"],["aprovacoes","Aprovações"],["gestao-acessos","Gestão de acessos"],["ninebox","9 Box"],["disc","DISC"],["competencias","Competências e Cargos"],["td","T&D e PDI"]]}
 ]],
 ["Outros",[
  {n:"Copiloto IA",i:"spark",r:"ia",badge:"IA"},
  {n:"Minhas pesquisas",i:"form",r:"minhas"},
  {n:"Portal do Cliente",i:"portal",r:"portal"},
  {n:"Admin",i:"cog",sub:[["admin","Usuários e LGPD"],["permissoes","Perfis e permissões"],["governanca","Governança"],["auditoria","Auditoria"],["banco","Banco de dados"]]}
 ]]
);
function menuVisivel(){
  return MENU.map(([g,items]) => [g, items.map(it => it.sub ? {...it, sub:it.sub.filter(s=>podeVer(s[0]))} : it).filter(it => it.sub ? it.sub.length : podeVer(it.r) && (it.r!=="minhas" || ["Respondente","Gestor"].includes(S.perfil)))]).filter(([g,i])=>i.length);
}
function navBadge(n){
  if (n==="Painel") return alertas().filter(a=>a.t==="crit").length;
  if (n==="Conformidade") return alertasValidade(0).length + S.planos.filter(atrasado).length;
  if (n==="Diagnósticos") return S.formularios.filter(f=>!isPub(f)&&!isArq(f)&&f.regras&&validarRegras(f).some(e=>e.t==="crit")).length + alertasValidade(0).length + S.planos.filter(atrasado).length;
  return 0;
}
Object.assign(ALIAS, {andamento:"clientes", form:"biblioteca", builder:"biblioteca", importar:"biblioteca", regras:"biblioteca", testes:"biblioteca", simulador:"biblioteca", versoes:"biblioteca", diagdash:"biblioteca", assistente:"biblioteca", "assistente-diag":"biblioteca", camp:"campanhas", res:"resultados", r:"campanhas"});
Object.assign(ROUTES, {
  formularios:vBiblioteca, biblioteca:vBiblioteca, builder:()=>{ const f = instSel(); return f ? vForm(f.id) : vBiblioteca(); },
  regras:vRegras, testes:vTestes, simulador:vSimulador, versoes:vVersoes,
  campanhas:vCampanhas, camp:vCamp, r:vRunner, minhas:vMinhas, resultados:vResultados, res:vRes, relatorios:vRelatorios,
  dashdiag:vDashDiag, conformidade:vConformidade, planos:vPlanos, notificacoes:vNotificacoes,
  governanca:vGovernanca, permissoes:vPermissoes, auditoria:vAuditoria
});

/* ---------- utilitários de ação ---------- */
const autosaveT = {};
function autosave(){ save(); const a = $("#autosave"); if (a){ a.innerHTML = `${ico("check",13)} Salvo às ${new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`; } }
function marcaSalvando(){ const a = $("#autosave"); if (a) a.textContent = "Salvando…"; clearTimeout(autosaveT.t); autosaveT.t = setTimeout(autosave, 600); }
const editInst = () => { const f = instSel(); if (!f || bloqueado(f)){ toast(nativoF(f)?"Modelo nativo: duplique para editar":isPub(f)?"Versão publicada é imutável — derive uma nova versão":"Seu perfil não pode editar"); return null; } return f; };
const fForm = id => S.formularios.find(x=>x.id===id) || FORMS_NATIVOS.find(x=>x.id===id);
function localizarQ(f, qid){ for (const s of f.secoes){ const i = s.perguntas.findIndex(q=>q.id===qid); if (i>=0) return {s, i, q:s.perguntas[i]}; } return null; }
function confirmar(titulo, texto, act, extra="", ok="Confirmar", danger=true){ modal(`<h2>${esc(titulo)}</h2><p class="small muted" style="margin:8px 0 16px">${texto}</p><div class="row between"><button class="btn" data-act="close">Cancelar</button><div class="row">${extra}<button class="btn ${danger?"danger":"primary"}" data-act="${act}">${esc(ok)}</button></div></div>`); }
let PEND = null;
function ctxDe(ctx){
  if (ctx==="sim"){ const f = instSel(); return {X:simCtx(), I:f}; }
  if (ctx==="run"){ const c = CAMP(RUNC.cid); return {X:RUNC, I:instVer(formById(c.form), c.versao), c}; }
  return null;
}
function persistRun(){ if (!RUNC || RUNC.preview) return; S.rascCamp = S.rascCamp||{}; S.rascCamp[RUNC.cid] = {resp:RUNC.resp, consent:RUNC.consent, done:false}; save(); }
function commitAtual(ctx){
  const C = ctxDe(ctx); if (!C) return false; const m = motor(C.I, C.X.resp); if (!m.atual) return true;
  const q = qById(C.I, m.atual); let v = C.X.resp[q.id];
  if (v===undefined) v = C.X.tmp[q.id] !== undefined ? C.X.tmp[q.id] : C.X.mem[q.id];
  const t = $("#qTxt"); if (t && ["texto","data"].includes(q.tipo)) v = t.value.trim();
  if (q.tipo==="ordenacao" && (v===undefined||!v.length)) v = (q.opcoes||[]).slice();
  const vazio = v==null || v==="" || (Array.isArray(v)&&!v.length) || (q.tipo==="palavras"&&(!v||!v.mais||!v.menos)) || (q.tipo==="combinar"&&(!v||Object.values(v).filter(Boolean).length<(q.opcoes||[]).length));
  if (q.obrig && vazio){ toast(q.tipo==="palavras"?"Escolha uma palavra MAIS e outra MENOS":"Resposta obrigatória"); return false; }
  C.X.resp[q.id] = vazio ? "" : v; delete C.X.tmp[q.id]; delete C.X.mem[q.id];
  return true;
}
function voltar(ctx){
  const C = ctxDe(ctx); const m = motor(C.I, C.X.resp);
  const alvo = m.atual ? m.path[m.path.indexOf(m.atual)-1] : m.path[m.path.length-1];
  if (!alvo) return; C.X.mem[alvo] = C.X.resp[alvo]; delete C.X.resp[alvo];
}
function printHtml(html){
  let el = $("#printArea"); if (!el){ el = document.createElement("div"); el.id = "printArea"; document.body.appendChild(el); }
  el.innerHTML = html; document.body.classList.add("printing");
  setTimeout(() => { try { window.print(); } catch(e){ toast("Impressão bloqueada neste ambiente — use a exportação HTML"); } setTimeout(()=>document.body.classList.remove("printing"), 600); }, 80);
}
const htmlDoc = (titulo, corpo) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Outfit,Arial,sans-serif;color:#101828;max-width:900px;margin:32px auto;padding:0 20px}table{width:100%;border-collapse:collapse}td,th{padding:6px 4px;font-size:13px;text-align:left}.wm{position:fixed;top:40%;left:0;right:0;text-align:center;font-size:40px;color:rgba(70,95,255,.07);transform:rotate(-18deg);pointer-events:none}</style></head><body>${corpo}</body></html>`;
function painelConfHtml(){
  const wm = S.politicas.marcaDagua ? `<div class="wm">CONFIDENCIAL · ${esc(S.tenant.nome)}</div>` : "";
  return `<div class="relpage">${wm}<h2 style="margin:0">Painel de conformidade</h2><p style="font-size:12px;color:#667085">${esc(S.tenant.nome)} · ${new Date().toLocaleString("pt-BR")} · prontidão ${pct(prontidao())}</p>
   <h3 style="font-size:14px">Controles</h3><table><tr><th>ID</th><th>Controle</th><th>Domínio</th><th>Responsável</th><th>Validade</th><th>Status</th><th>Evidências</th></tr>${S.controles.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.nome)}</td><td>${esc(c.dominio)}</td><td>${esc(c.resp)}</td><td>${fd(c.validade)}</td><td>${stControle(c)}</td><td>${c.evid.map(e=>esc(e.nome)).join(", ")||"—"}</td></tr>`).join("")}</table>
   <h3 style="font-size:14px;margin-top:18px">Planos de ação</h3><table><tr><th>ID</th><th>Ação</th><th>Controle</th><th>Responsável</th><th>Prazo</th><th>Status</th><th>Progresso</th><th>Evidência</th></tr>${S.planos.map(p=>`<tr><td>${esc(p.id)}</td><td>${esc(p.titulo)}</td><td>${esc(p.controle||"—")}</td><td>${esc(p.resp)}</td><td>${fd(p.prazo)}${atrasado(p)?" (atrasada)":""}</td><td>${esc(p.status)}</td><td>${p.prog}%</td><td>${esc(p.evid||"—")}</td></tr>`).join("")}</table></div>`;
}
const userOpts = () => [...new Set([S.tenant.consultor, ...S.usuarios.filter(u=>!u.convite).map(u=>u.nome)].filter(Boolean))];
const PLANO_FIELDS = () => [{k:"titulo",l:"Título",req:1,full:1},{k:"desc",l:"Descrição",t:"textarea"},{k:"controle",l:"Controle de origem",t:"select",o:[["","Ação independente"],...S.controles.map(c=>[c.id,c.id+" · "+c.nome])],blank:false},{k:"prior",l:"Prioridade",t:"select",o:PRIOR,blank:false},{k:"resp",l:"Responsável",t:"select",o:userOpts(),req:1},{k:"esc",l:"Responsável de escalonamento",t:"select",o:userOpts()},{k:"limite",l:"Escalonar após atraso de",t:"select",o:[["1","1 dia"],["3","3 dias"],["5","5 dias"],["7","7 dias"],["15","15 dias"]],blank:false},{k:"prazo",l:"Prazo",t:"date",req:1},{k:"status",l:"Status",t:"select",o:ST_PLANO,blank:false},{k:"prog",l:"Progresso (%)",t:"number"},{k:"evid",l:"Evidência (arquivo, link ou registro)",full:1,help:"Obrigatória para concluir (CA-08)"},{k:"criterio",l:"Critério de conclusão",full:1}];
function salvarPlano(p, v, novo){
  v.prog = Math.max(0, Math.min(100, +v.prog||0)); v.limite = +v.limite||3;
  if (v.status==="Concluído" && !podeConcluir(v)){ toast("Anexe uma evidência para concluir a ação"); return false; }
  if (v.status==="Concluído") v.prog = 100;
  const antes = novo ? "" : p.status+" · "+p.prog+"%";
  Object.assign(p, v);
  if (novo){ p.id = "PA-"+String(S.planos.length+1).padStart(2,"0"); while (S.planos.some(x=>x.id===p.id)) p.id = "PA-"+Math.floor(Math.random()*900+100); S.planos.push(p); }
  logX(novo?"Criou plano de ação":"Atualizou plano de ação","Plano de ação",p.id+" · "+p.titulo,antes,p.status+" · "+p.prog+"%");
  if (typeof DB!=="undefined" && DB.upsertActionPlan) DB.upsertActionPlan(p);
}
function novoPlano(base){ openForm("Nova ação", PLANO_FIELDS(), {status:"Planejado",prior:"Média",limite:"3",prazo:addD(15),prog:0,resp:S.tenant.consultor,esc:"Administrador",criterio:"Evidência anexada e validada pelo responsável",...base}, v => salvarPlano({origem:base&&base.origem||""}, v, true), {wide:true}); }
function moverPlano(id, st){
  const p = S.planos.find(x=>x.id===id); if (!p || p.status===st) return;
  if (st==="Concluído" && !podeConcluir(p)){
    openForm("Evidência para concluir",[{k:"evid",l:"Evidência (arquivo, link ou registro)",req:1,full:1}],{},v=>{ const a = p.status; p.evid = v.evid; p.status = "Concluído"; p.prog = 100; logX("Concluiu plano de ação","Plano de ação",p.id,a,"Concluído"); if (typeof DB!=="undefined" && DB.upsertActionPlan) DB.upsertActionPlan(p); },{intro:"Concluir exige evidência (CA-08). Informe o comprovante da ação.",ok:"Concluir ação"}); return;
  }
  const a = p.status; p.status = st; if (st==="Concluído") p.prog = 100; logX("Moveu plano de ação","Plano de ação",p.id,a,st); if (typeof DB!=="undefined" && DB.upsertActionPlan) DB.upsertActionPlan(p); save(); render(true);
}

/* ---------- ações ---------- */
Object.assign(HANDLERS, {
 /* biblioteca */
 "lib-f": el => { STU.libF = el.dataset.v; render(true); },
 "lib-det": el => { const m = metodById(el.dataset.m); modal(`<div class="row between"><h2>${esc(m.nome)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small" style="margin:8px 0 14px">${esc(m.escopo)}</p>
   <div class="grid g2"><div><b class="xs muted">MÓDULOS</b><ul class="small" style="margin:6px 0 0 18px">${m.mod.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div><b class="xs muted">KPIs</b><ul class="small" style="margin:6px 0 0 18px">${m.kpi.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div>
   <div class="card flat small" style="margin-top:14px;border-color:var(--warn)"><b>Limitações e condição de uso</b><p class="xs" style="margin-top:4px">${esc(m.lim)}</p><p class="xs muted" style="margin-top:4px">Licença: ${esc(m.lic)}</p></div>
   <div class="row between" style="margin-top:16px"><button class="btn" data-act="close">Fechar</button>${can("editar")?`<button class="btn primary" data-act="lib-usar" data-m="${m.id}">Usar este modelo</button>`:""}</div>`, true); },
 "lib-usar": el => { if (!can("editar")){ toast("Seu perfil não pode criar diagnósticos"); return; } const m = metodById(el.dataset.m);
   const b = m.build(); const f = prepInst({id:uid("f_"),nome:m.id==="branco"?"Novo diagnóstico":m.nome+" — "+(cliNome(S.clienteSel)!=="—"?cliNome(S.clienteSel):"novo"),descricao:"",tempoMin:10,tipo:m.nome,metodologia:m.id,versao:1,status:"Rascunho",anon:["nr01","clima"].includes(m.id),secoes:b.secoes,regras:b.regras,testes:[],versoes:[]});
   S.formularios.push(f); S.stuSel = f.id; STU.q = null; logX("Criou diagnóstico a partir do modelo","Instrumento",f.nome,"",m.nome+" · rascunho v1"); if (typeof DB!=="undefined" && DB.saveInstrument) DB.saveInstrument(f); closeModal(); save(); setTimeout(()=>go("form-"+f.id),30); },
 "criar-diag": () => modal(`<div class="row between"><h2>Criar</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><div class="grid g2">${[["go-close","biblioteca","form","Novo Diagnóstico"],["go-close","assistente","spark","Assistente passo a passo"],["camp-nova","","send","Campanha"],["plano-novo","","kanban","Plano de ação"],["ctl-novo","","shield","Controle de conformidade"]].map(([a,r,i,l])=>`<button class="card flat hov row nowrap" style="cursor:pointer;gap:12px" data-act="${a}" ${r?`data-r="${r}"`:""}><span class="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">${ico(i,18)}</span><b class="small">${l}</b></button>`).join("")}</div>`),
 "go-close": el => { closeModal(); go(el.dataset.r); },
 "stu-abrir": el => { S.stuSel = el.dataset.id; go(el.dataset.r); },
 /* builder */
 "q-sel": (el, ev) => { if (STU.q===el.dataset.id) return; STU.q = el.dataset.id; const t = ev && ev.target, foc = t && t.dataset && t.dataset.qb ? t.dataset.q : null; render(true); if (foc){ const n = document.querySelector(`[data-qb="t"][data-q="${foc}"]`); if (n){ n.focus(); } } },
 "inst-props": el => { const f = fForm(el.dataset.id); if (bloqueado(f)) return; openForm("Propriedades do instrumento",[{k:"nome",l:"Nome",req:1,full:1},{k:"tipo",l:"Metodologia / tipo"},{k:"tempo",l:"Tempo estimado"},{k:"anon",l:"Anônimo (k mínimo de respostas por recorte)",t:"check"}],f,v=>{ const a = f.nome; Object.assign(f,v); logX("Editou propriedades do instrumento","Instrumento",f.nome,a,v.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); }); },
 "q-novo": el => { if (!editInst()) return; modal(`<div class="row between"><h2>Nova pergunta</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin-bottom:12px">Escolha o tipo. Você ajusta enunciado e propriedades no painel lateral.</p><div class="grid g3">${TIPOS2.map(([k,l])=>`<button class="opt" style="padding:12px" data-act="q-add-tipo" data-t="${k}" data-s="${el.dataset.s}">${esc(l)}</button>`).join("")}</div>`, true); },
 "q-add-tipo": el => { const f = editInst(); if (!f) return; const s = secById(f, el.dataset.s); const t = el.dataset.t;
   const q = {id:uid("q"),t:"Nova pergunta",tipo:t,obrig:t!=="texto"}; if (COM_OPCOES.includes(t)) q.opcoes = t==="combinar"?["Item A = Opção 1","Item B = Opção 2"]:t==="palavras"?["Decidido","Entusiasmado","Paciente","Preciso"]:["Opção 1","Opção 2","Opção 3"]; if (t==="escala"){ q.min = 1; q.max = 7; q.rotMin = "Discordo"; q.rotMax = "Concordo"; }
   s.perguntas.push(q); STU.q = q.id; logX("Adicionou pergunta","Pergunta",f.nome+" · "+tipoNome(t)); closeModal(); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); setTimeout(()=>{ const n = document.querySelector(`[data-qb="t"][data-q="${q.id}"]`); if (n){ n.focus(); n.select(); n.scrollIntoView({block:"center",behavior:"smooth"}); } }, 60); },
 "q-dup": el => { const f = editInst(); if (!f) return; const L = localizarQ(f, el.dataset.id); const c = JSON.parse(JSON.stringify(L.q)); c.id = uid("q"); c.t = L.q.t+" (cópia)"; L.s.perguntas.splice(L.i+1,0,c); STU.q = c.id; logX("Duplicou pergunta","Pergunta",c.t); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "q-rm": el => { const f = editInst(); if (!f) return; const id = el.dataset.id, refs = f.regras.filter(r=>r.src===id||r.alvo===id); PEND = id;
   confirmar("Excluir pergunta?", refs.length ? `<b style="color:var(--crit)">Atenção:</b> esta pergunta é usada por ${refs.length} regra(s). Se excluir só a pergunta, as regras ficarão com referência quebrada e a publicação será bloqueada.` : "A pergunta será removida do rascunho. Versões publicadas não são afetadas.", "q-rm-ok", refs.length?`<button class="btn" data-act="q-rm-all">Excluir pergunta e regras</button>`:"", refs.length?"Excluir só a pergunta":"Excluir"); },
 "q-rm-ok": () => { const f = editInst(); const L = localizarQ(f, PEND); if (L){ L.s.perguntas.splice(L.i,1); logX("Excluiu pergunta","Pergunta",L.q.t,L.q.t,""); } STU.q = null; closeModal(); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "q-rm-all": () => { const f = editInst(); const L = localizarQ(f, PEND); if (L){ L.s.perguntas.splice(L.i,1); const n = f.regras.length; f.regras = f.regras.filter(r=>r.src!==PEND&&r.alvo!==PEND); logX("Excluiu pergunta e regras vinculadas","Pergunta",L.q.t,n+" regras",f.regras.length+" regras"); } STU.q = null; closeModal(); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "sec-nova": () => { const f = editInst(); if (!f) return; f.secoes.push({id:uid("sec"),nome:"Nova seção",dim:"Nova dimensão",peso:1,perguntas:[]}); logX("Adicionou seção","Seção",f.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "sec-up": el => { const f = editInst(); if (!f) return; const i = f.secoes.findIndex(s=>s.id===el.dataset.s); if (i>0){ const [s] = f.secoes.splice(i,1); f.secoes.splice(i-1,0,s); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); } },
 "sec-rm": el => { const f = editInst(); if (!f) return; PEND = el.dataset.s; const s = secById(f, PEND); confirmar("Excluir seção?", `A seção "${esc(s.nome)}" e suas ${s.perguntas.length} pergunta(s) serão removidas do rascunho.`, "sec-rm-ok"); },
 "sec-rm-ok": () => { const f = editInst(); const i = f.secoes.findIndex(s=>s.id===PEND); if (i>=0){ const [s] = f.secoes.splice(i,1); logX("Excluiu seção","Seção",s.nome,s.nome,""); } closeModal(); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "regra-de-q": el => { const f = editInst(); if (!f) return; f.regras.push({id:uid("r"),src:el.dataset.id,op:"eq",val:"",acao:"",alvo:""}); logX("Criou regra","Regra",f.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); go("regras"); },
 /* publicação e versões */
 "pub-abrir": el => { const f = fForm(el.dataset.id); const E = camposObrigatorios(f), V = validarRegras(f).filter(e=>e.t==="crit"), st = suite(f), perm = can("publicar");
   const ok = perm && !E.length && !V.length && !st.fail;
   const it = (b, t, d) => `<div class="row nowrap" style="gap:10px;padding:8px 0;border-top:1px solid var(--line);align-items:flex-start"><span style="color:var(--${b?"ok":"crit"})">${ico(b?"check":"alert",16)}</span><div><b class="small">${t}</b>${d?`<div class="xs muted">${d}</div>`:""}</div></div>`;
   modal(`<div class="row between"><h2>Publicar v${f.versao}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin:6px 0 10px">A publicação cria um snapshot imutável com hash SHA-256. A versão publicada anterior é arquivada.</p>
    ${it(perm,"Permissão para publicar",perm?"Perfil "+S.perfil:"O perfil "+S.perfil+" não pode publicar")}${it(!E.length,"Campos obrigatórios",E.slice(0,3).map(esc).join("<br>"))}${it(!V.length,"Referências das regras",V.slice(0,3).map(v=>esc(v.m)).join("<br>"))}${it(!st.fail,"Suíte de testes",`${st.ok} aprovados, ${st.fail} falha(s), cobertura ${pct(st.cob)}`+(f.testes.length?"":" — recomendado criar testes"))}
    <div class="field" style="margin-top:12px"><label>Observação da versão</label><textarea id="pubNota" placeholder="O que mudou nesta versão">${esc(f.notaRasc||"")}</textarea></div>
    <div class="row between" style="margin-top:14px"><a class="btn" href="#testes" data-act="close">Abrir testes</a><button class="btn green" data-act="pub-ok" data-id="${f.id}" ${ok?"":"disabled"}>${ico("send")} Publicar versão</button></div>`); },
 "pub-ok": async el => { const f = fForm(el.dataset.id); if (!can("publicar")) return; const nota = ($("#pubNota")||{}).value||""; const snap = snapDe(f); const h = await sha256(JSON.stringify(snap)+f.versao);
   f.versoes.forEach(v=>{ if (v.status==="Publicado") v.status = "Arquivado"; });
   f.versoes.push({v:f.versao,status:"Publicado",data:iso(HOJE),autor:S.tenant.consultor,nota,hash:h,snap}); f.status = "Publicado"; delete f.notaRasc;
   if (typeof DB!=="undefined" && DB.publishInstrument) await DB.publishInstrument(f, nota);
   logX("Publicou versão","Versão",f.nome+" v"+f.versao,"Rascunho","Publicada · "+h.slice(0,16)); closeModal(); save(); render(true); toast("Versão publicada e congelada (RN-09)"); },
 "ver-derivar": el => { const f = fForm(el.dataset.id); if (!can("editar")) return; const a = f.versao; f.versao = Math.max(f.versao, ...f.versoes.map(v=>v.v))+1; f.status = "Rascunho"; STU.edit = true; logX("Derivou nova versão","Versão",f.nome,"v"+a+" publicada","v"+f.versao+" rascunho"); if (typeof DB!=="undefined" && DB.saveInstrument) DB.saveInstrument(f); save(); go("form-"+f.id); toast("Rascunho v"+f.versao+" criado a partir da versão publicada"); },
 "ver-arquivar": el => { const f = fForm(el.dataset.id); PEND = f.id; confirmar("Arquivar instrumento?","A versão publicada será arquivada e não poderá ser usada em novas campanhas. Campanhas existentes mantêm o snapshot.","ver-arq-ok"); },
 "ver-arq-ok": () => { const f = fForm(PEND); f.versoes.forEach(v=>{ if (v.status==="Publicado") v.status = "Arquivado"; }); f.status = "Arquivado"; logX("Arquivou instrumento","Versão",f.nome+" v"+f.versao,"Publicada","Arquivada"); if (typeof DB!=="undefined" && DB.saveInstrument) DB.saveInstrument(f); closeModal(); save(); render(true); },
 "ver-ver": el => { const f = instSel(), v = f.versoes.find(x=>x.v===+el.dataset.v); modal(`<div class="row between"><h2>v${v.v} · ${esc(f.nome)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><div class="xs muted" style="margin-bottom:10px">${fd(v.data)} · ${esc(v.autor)} · SHA-256 ${esc(v.hash)}</div>${v.snap.secoes.map((s,i)=>`<div style="margin-bottom:10px"><b class="small">${i+1}. ${esc(s.nome)}</b><ul class="small" style="margin:4px 0 0 18px">${s.perguntas.map(q=>`<li>${esc(q.t)} <span class="xs muted">(${esc(tipoNome(q.tipo))})</span></li>`).join("")}</ul></div>`).join("")}<p class="xs muted">${v.snap.regras.length} regra(s) no snapshot.</p>`, true); },
 "ver-restaurar": el => { PEND = +el.dataset.v; confirmar(`Restaurar v${PEND} como rascunho?`, "O conteúdo da versão escolhida vira um novo rascunho. O histórico é preservado e nada publicado é alterado.", "ver-rest-ok", "", "Restaurar", false); },
 "ver-rest-ok": () => { const f = instSel(), v = f.versoes.find(x=>x.v===PEND); const a = "v"+f.versao+" "+f.status; f.secoes = JSON.parse(JSON.stringify(v.snap.secoes)); f.regras = JSON.parse(JSON.stringify(v.snap.regras)); f.versao = Math.max(f.versao,...f.versoes.map(x=>x.v))+1; f.status = "Rascunho"; f.notaRasc = "Restaurada a partir da v"+v.v; logX("Restaurou versão como rascunho","Versão",f.nome,a,"v"+f.versao+" rascunho (base v"+v.v+")"); if (typeof DB!=="undefined" && DB.saveInstrument) DB.saveInstrument(f); closeModal(); save(); go("form-"+f.id); },
 "ver-cmp": el => { const f = instSel(); STU.cmpA = el.dataset.v; const outras = f.versoes.map(v=>v.v).filter(v=>v!==+el.dataset.v); STU.cmpB = !isPub(f)&&!isArq(f) ? "atual" : String(outras.length?Math.max(...outras):el.dataset.v); logX("Comparou versões","Versão",f.nome+" v"+STU.cmpA+" × "+STU.cmpB); save(); render(true); },
 /* regras */
 "regra-nova": el => { const f = editInst(); if (!f) return; const a = el.dataset.a, qs = qsDe(f); const r = {id:uid("r"),src:(qs[0]||{}).id||"",op:"eq",val:"",acao:a==="cond"?"":a,alvo:"",pts:1,terminal:a==="encerrar"}; f.regras.push(r); logX("Criou regra","Regra",f.nome+" · "+(a==="cond"?"condição":acNome(a))); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "regra-dup": el => { const f = editInst(); if (!f) return; const i = f.regras.findIndex(r=>r.id===el.dataset.id); const c = {...f.regras[i], id:uid("r")}; f.regras.splice(i+1,0,c); logX("Duplicou regra","Regra",f.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "regra-rm": el => { const f = editInst(); if (!f) return; const r = f.regras.find(x=>x.id===el.dataset.id); f.regras = f.regras.filter(x=>x!==r); logX("Excluiu regra","Regra",f.nome,`${opNome(r.op)} ${r.val} → ${acNome(r.acao)}`,""); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "rs-run": () => { STU.simQ = ($("#rsQ")||{}).value||""; STU.simV = ($("#rsV")||{}).value||""; render(true); },
 /* testes */
 "tab-t": el => { STU.tabT = el.dataset.v; render(true); },
 "teste-novo": () => { const f = editInst(); if (!f) return; if (!f.regras.length){ toast("Crie uma regra antes"); return; } openForm("Novo caso de teste",[{k:"nome",l:"Nome do caso",req:1,full:1},{k:"regra",l:"Regra",t:"select",o:f.regras.map((r,i)=>[r.id,`Regra ${i+1} · ${opNome(r.op)} ${r.val||""} → ${acNome(r.acao)}`]),req:1,full:1},{k:"entrada",l:"Entrada (resposta simulada)",help:"Para múltipla escolha, separe valores com ;"},{k:"esperado",l:"Resultado esperado da condição",t:"select",o:["verdadeiro","falso"],blank:false}],{esperado:"verdadeiro"},v=>{ f.testes.push({...v,id:uid("t")}); logX("Criou caso de teste","Teste",f.nome+" · "+v.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); }); },
 "teste-edit": el => { const f = editInst(); if (!f) return; const t = f.testes.find(x=>x.id===el.dataset.id); openForm("Editar caso de teste",[{k:"nome",l:"Nome do caso",req:1,full:1},{k:"regra",l:"Regra",t:"select",o:f.regras.map((r,i)=>[r.id,`Regra ${i+1} · ${opNome(r.op)} ${r.val||""} → ${acNome(r.acao)}`]),full:1},{k:"entrada",l:"Entrada"},{k:"esperado",l:"Esperado",t:"select",o:["verdadeiro","falso"],blank:false}],t,v=>{ Object.assign(t,v); logX("Editou caso de teste","Teste",t.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); }); },
 "teste-rm": el => { const f = editInst(); if (!f) return; f.testes = f.testes.filter(t=>t.id!==el.dataset.id); logX("Excluiu caso de teste","Teste",f.nome); if (typeof DB!=="undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); },
 "suite-run": () => { const f = instSel(), st = suite(f); logX("Executou suíte de testes","Teste",f.nome,"",`${st.ok} aprovados, ${st.fail} falhas, cobertura ${pct(st.cob)}`); save(); render(true); toast(st.fail?`${st.fail} falha(s) — publicação bloqueada`:`Suíte aprovada: ${st.ok} caso(s)`); },
 "cen-run": () => { S.cenRes = {}; CENARIOS.forEach((c,i) => { let real; try { real = c.run(); } catch(e){ real = "erro"; } S.cenRes[i] = {real, ok:real===c.esp, data:iso(HOJE)}; }); const ok = Object.values(S.cenRes).filter(x=>x.ok).length; logX("Executou suíte metodológica","Cenário","",`${ok}/${CENARIOS.length} aprovados`); save(); render(true); toast(`${ok} de ${CENARIOS.length} cenários aprovados`); },
 /* simulador */
 "sim-modo": el => { const C = simCtx(); C.modo = el.dataset.v; render(true); },
 "sim-auto": () => { const f = instSel(), C = simCtx(); simAuto(f, C); render(true); },
 "sim-reset": () => { SIM = null; render(true); },
 "sim-next": () => { if (commitAtual("sim")) render(true); },
 "sim-back": () => { voltar("sim"); render(true); },
 "sim-evid": () => { const f = instSel(), C = simCtx(), m = motor(f, C.resp); const av = new Set(m.trace.map(t=>t.regra)); const e = {f:f.id, data:new Date().toISOString(), modo:{manual:"Manual",fav:"Favorável",aten:"Atenção"}[C.modo], resp:Object.keys(C.resp).length, cob:f.regras.length?av.size/f.regras.length*100:100, score:scoreProvisorio(f,C.resp), trace:m.trace.length, fim:m.ended?"Regra terminal":"Concluído"};
   (S.simEvid = S.simEvid||[]).unshift(e); logX("Salvou simulação como evidência","Simulação",f.nome+" v"+f.versao,"",`${e.modo} · ${e.resp} respostas · ${e.trace} eventos · cobertura ${pct(e.cob)}`); save(); render(true); toast("Evidência registrada na auditoria"); },
 /* resposta (simulador e respondente) */
 qa: el => { const ctx = el.dataset.ctx; if (ctx==="prev") return; const C = ctxDe(ctx); if (!C) return; const m = motor(C.I, C.X.resp); if (!m.atual) return; const q = qById(C.I, m.atual), k = el.dataset.k; let v = el.dataset.v;
   if (k==="tog"){ const a = Array.isArray(C.X.tmp[q.id]) ? C.X.tmp[q.id] : Array.isArray(C.X.mem[q.id]) ? C.X.mem[q.id].slice() : []; C.X.tmp[q.id] = a.includes(v) ? a.filter(x=>x!==v) : a.concat(v); render(true); return; }
   if (k==="ord"){ const a = Array.isArray(C.X.tmp[q.id]) ? C.X.tmp[q.id] : Array.isArray(C.X.mem[q.id]) ? C.X.mem[q.id].slice() : (q.opcoes||[]).slice(); const i = +el.dataset.i, j = i + +el.dataset.d; [a[i],a[j]] = [a[j],a[i]]; C.X.tmp[q.id] = a; render(true); return; }
   if (k==="pal"){ const o = {...(C.X.tmp[q.id]||C.X.mem[q.id]||{})}; const t = el.dataset.t, other = t==="mais"?"menos":"mais"; o[t] = v; if (o[other]===v) delete o[other]; C.X.tmp[q.id] = o; render(true); return; }
   if (["escala5","escala10","nps","escala"].includes(q.tipo) && v!=="N/A") v = +v;
   C.X.resp[q.id] = v; delete C.X.mem[q.id]; delete C.X.tmp[q.id]; if (ctx==="run") persistRun(); render(true); },
 /* respondente */
 "run-preview": () => { RUNC.preview = true; render(true); },
 "run-start": () => { if (!$("#runConsent").checked){ toast("É preciso aceitar o termo para continuar (RN-12)"); return; } RUNC.consent = true; persistRun(); render(true); },
  "run-next": () => { if (typeof RUN!=="undefined" && RUN && rota().startsWith("aplicar-")){ runTxt(); RUN.i++; render(true); return; } if (commitAtual("run")){ persistRun(); render(true); } },
 "run-back": () => { voltar("run"); persistRun(); render(true); },
 "run-enviar": () => { const c = CAMP(RUNC.cid), f = formById(c.form), I = instVer(f, c.versao); const tok = Math.random().toString(36).slice(2,9);
   const qSet = qsDe(I).find(q=>q.tipo==="unica" && (q.opcoes||[]).some(o=>(c.setores||[]).includes(o)));
   if (!RUNC.preview){ c.respostas.push({id:uid("rs"),token:tok,setor:qSet&&RUNC.resp[qSet.id]||"Geral",data:iso(HOJE),resp:{...RUNC.resp},ok:true,versao:c.versao});
     S.consentimentos.unshift({titular:f.anon?"Respondente anônimo (token "+tok+")":"Respondente "+tok,cliente:c.cliente,finalidade:c.nome,versao:"Termo "+S.politicas.termo,data:iso(HOJE),ip:"dispositivo local",base:"Consentimento"});
     S.rascCamp[c.id] = {resp:{}, consent:false, done:true}; logX("Recebeu resposta de campanha","Resposta",c.nome+" · token "+tok); marcarReal(); save(); }
   RUNC.fim = true; render(true); },
 "run-novo": () => { const cid = RUNC.cid, pv = RUNC.preview; RUNC = null; runCtx(cid); RUNC.resp = {}; RUNC.consent = false; RUNC.preview = pv; render(true); },
 /* campanhas */
 "camp-nova": () => { const pubs = FORMS_NATIVOS.filter(isPub).concat(S.formularios.filter(isPub)); if (!pubs.length){ toast("Publique um instrumento antes"); return; }
   openForm("Nova campanha",[{k:"nome",l:"Nome da campanha",req:1,full:1},{k:"cliente",l:"Cliente",t:"select",o:CLI_OPTS(),req:1},{k:"form",l:"Instrumento publicado",t:"select",o:pubs.map(f=>[f.id,f.nome+" · v"+f.versao]),req:1},{k:"acesso",l:"Modo de acesso",t:"select",o:["Lista específica","Link público","QR Code / quiosque","Grupo"],blank:false},{k:"publico",l:"Público",ph:"Ex.: todos os colaboradores ativos"},{k:"setores",l:"Unidades / departamentos (separados por vírgula)",full:1},{k:"volume",l:"Volume esperado",t:"number",req:1},{k:"prazo",l:"Prazo",t:"date",req:1},{k:"k",l:"Limiar de anonimato (k)",t:"number"},{k:"lembretes",l:"Lembretes automáticos",t:"check"}],
    {cliente:S.clienteSel,acesso:"Lista específica",volume:50,prazo:addD(15),k:S.politicas.k,lembretes:true,setores:"Operação, Administrativo, Comercial, Liderança"},v=>{ const f = formById(v.form);
      const c = {...v,id:uid("cp"),versao:f.versao,setores:String(v.setores||"").split(",").map(s=>s.trim()).filter(Boolean),k:Math.max(3,+v.k||S.politicas.k),volume:+v.volume,status:"Rascunho",criada:iso(HOJE),respostas:[]};
      S.campanhas.push(c); logX("Criou campanha","Campanha",c.nome,"","Rascunho · "+f.nome+" v"+f.versao); if (typeof DB!=="undefined"&&DB.upsertCampaign) DB.upsertCampaign(c); setTimeout(()=>go("camp-"+c.id),50); }, {wide:true}); },
 "camp-edit": el => { const c = CAMP(el.dataset.id); openForm("Editar campanha",[{k:"nome",l:"Nome",req:1,full:1},{k:"acesso",l:"Modo de acesso",t:"select",o:["Lista específica","Link público","QR Code / quiosque","Grupo"],blank:false},{k:"publico",l:"Público"},{k:"volume",l:"Volume esperado",t:"number"},{k:"prazo",l:"Prazo",t:"date"},{k:"k",l:"Limiar de anonimato (k)",t:"number"},{k:"lembretes",l:"Lembretes automáticos",t:"check"}],c,v=>{ const a = c.prazo; Object.assign(c,v,{k:Math.max(3,+v.k||5),volume:+v.volume}); logX("Editou campanha","Campanha",c.nome,a,c.prazo); if (typeof DB!=="undefined"&&DB.upsertCampaign) DB.upsertCampaign(c); }); },
 "camp-st": el => { const c = CAMP(el.dataset.id), v = el.dataset.v, f = formById(c.form);
   if (v==="Ativa"){ if (!temContrato(c.cliente) && S.contratos.length){ logX("Bloqueou ativação de campanha (RN-10)","Campanha",c.nome); save(); toast("Cliente sem contrato vigente: ativação bloqueada (RN-10)"); render(true); return; } if (!isPub(f) && !(f.versoes||[]).some(x=>x.v===c.versao)){ toast("Instrumento não publicado"); return; } }
   const a = c.status; c.status = v; logX("Alterou status de campanha","Campanha",c.nome,a,v); if (typeof DB!=="undefined"&&DB.upsertCampaign) DB.upsertCampaign(c); save(); render(true); toast("Campanha: "+v); },
 "camp-tokens": el => { const c = CAMP(el.dataset.id), f = formById(c.form), P = S.colaboradores.filter(p=>p.cliente===c.cliente&&p.status==="Ativo").slice(0,40);
   const baseUrl = typeof PUB_BASE !== "undefined" ? PUB_BASE : (location.origin + location.pathname);
   const linkOf = t => (f && f.link && f.link.slug) ? `${baseUrl}#pub-${f.link.slug}` : `${baseUrl}#r-${c.id}`;
   const L = P.map(p=>({p, t:(p.id+c.id).split("").reduce((a,ch)=>(a*31+ch.charCodeAt(0))>>>0,7).toString(36).slice(0,8)}));
   modal(`<div class="row between"><h2>Convites individuais</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="small muted" style="margin:6px 0 12px">${f.anon?"Cada pessoa recebe um token único. O token controla o acesso, mas a resposta não guarda vínculo com o nome (anonimato).":"Instrumento identificado: o token vincula a resposta à pessoa."} ${P.length} colaboradores ativos (RN-02).</p>
    <div class="tbl-wrap" style="padding:0;max-height:360px;overflow:auto"><table class="tbl"><thead><tr><th>Pessoa</th><th>E-mail</th><th>Link</th></tr></thead><tbody>${L.map(x=>`<tr><td class="small">${esc(x.p.nome)}</td><td class="xs">${esc(x.p.email)}</td><td class="xs mono-h">${esc(linkOf(x.t))}</td></tr>`).join("")}</tbody></table></div>
    <div class="row between" style="margin-top:12px"><button class="btn" data-act="close">Fechar</button><button class="btn primary" data-act="copy-txt" data-v="${esc(L.map(x=>x.p.nome+";"+x.p.email+";"+linkOf(x.t)).join("\n"))}">${ico("copy")} Copiar lista</button></div>`, true); },
 "camp-lembrete": el => { const c = CAMP(el.dataset.id), n = Math.max(0, c.volume - c.respostas.filter(r=>r.ok).length); (c.lembLog = c.lembLog||[]).unshift({data:iso(HOJE),n});
   S.notifs.unshift({id:uid("nt"),chave:"lemb|"+c.id+"|"+Date.now(),data:new Date().toISOString(),plano:"",regra:"",canal:"E-mail",dest:n+" pendentes",tipo:"Lembrete",msg:`Lembrete da campanha ${c.nome} enviado a ${n} pessoa(s)`}); logX("Enviou lembrete de campanha","Campanha",c.nome,"",n+" pessoas"); save(); render(true); toast(`Lembrete registrado para ${n} pessoa(s)`); },
 "copy-txt": el => copiar(el.dataset.v || el.dataset.t || ""),
 /* resultados e relatórios */
 "res-ia": async el => { const c = CAMP(el.dataset.id), x = calcCamp(c);
   const dados = {campanha:c.nome,cliente:cliNome(c.cliente),base:x.R.length,adesao:Math.round(x.ades),indice:Math.round(x.indice),favorabilidade:Math.round(x.fav),enps:x.enps==null?null:Math.round(x.enps),dimensoes:Object.fromEntries(x.dimL.map(d=>[d.d,Math.round(d.pct)])),temas:x.temas.map(t=>[t.n,t.c.length]),alertas:x.alertas.map(a=>a.m)};
   const local = () => { const d = x.dimL.filter(y=>y.d!=="eNPS").sort((a,b)=>b.pct-a.pct); return `Leitura geral: índice ${Math.round(x.indice)} com ${x.R.length} respostas (adesão ${pct(x.ades)}).\n\nForças: ${d.slice(0,2).map(y=>y.d+" ("+Math.round(y.pct)+")").join(", ")}.\nPrioridades: ${d.slice(-2).map(y=>y.d+" ("+Math.round(y.pct)+")").join(", ")}.\nTemas mais citados: ${x.temas.slice(0,3).map(t=>t.n).join(", ")||"—"}.\n\nPróximos passos sugeridos:\n1. Devolutiva com a liderança em até 15 dias.\n2. Plano de ação para as duas dimensões prioritárias, com responsável e prazo.\n3. Novo pulso em 90 dias com a mesma versão do instrumento.\n\n(Rascunho — revisão humana obrigatória antes de compartilhar.)`; };
   modal(`<div class="row between"><h2>Leitura assistida · ${esc(c.nome)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div><p class="xs muted" style="margin:4px 0 10px">Somente dados agregados (n ≥ k) são enviados. O texto é um rascunho editável.</p><textarea id="resIa" style="min-height:300px">${AI?"Gerando…":esc(local())}</textarea><div class="row between" style="margin-top:12px"><button class="btn" data-act="close">Cancelar</button><button class="btn primary" data-act="copy-ia">${ico("copy")} Copiar</button></div>`, true);
   logX("Usou leitura assistida de resultados","IA",c.nome); save();
   if (AI){ try { const r = await AI(`Você é consultor sênior de RH. Escreva em português do Brasil uma leitura executiva (máx. 220 palavras) dos resultados abaixo: leitura geral, 2 forças, 2 prioridades, temas dos comentários e 3 próximos passos. Termine lembrando que é um rascunho para revisão humana.\n\n${JSON.stringify(dados)}`, {modelTier:"default", onText:({text})=>{ const o = $("#resIa"); if (o) o.value = text; }}); const o = $("#resIa"); if (o) o.value = r.text; } catch(e){ const o = $("#resIa"); if (o) o.value = local(); } } },
 "copy-ia": () => copiar(($("#resIa")||{}).value||""),
 "plano-de-res": el => novoPlano({titulo:"Ação: "+el.dataset.t.slice(0,70),desc:"Originada dos resultados "+(CAMP(el.dataset.c)?("da campanha "+CAMP(el.dataset.c).nome):"do diagnóstico"),origem:el.dataset.c||""}),
 "rel-de": el => { RELST.c = el.dataset.c; go("relatorios"); },
 "rel-mod": el => { RELST.modelo = el.dataset.v; render(true); },
 "rel-print": () => { if (!can("exportar")) return; logX("Exportou relatório em PDF","Exportação",(CAMP(RELST.c)||{}).nome||"Relatório"); save(); printHtml($("#relPrev").innerHTML); },
 "rel-html": () => { const c = CAMP(RELST.c); baixar(`relatorio-${RELST.modelo}-${c?c.id:"diag"}.html`, htmlDoc(c?c.nome:"Relatório", $("#relPrev").innerHTML), "text/html;charset=utf-8"); },
 "rel-csv": () => { const c = CAMP(RELST.c), x = calcCamp(c); baixar(`indicadores-${c.id}.csv`, "﻿"+csvL([["Tipo","Item","Valor 0-100","Favorabilidade %","n"],...x.dimL.map(d=>["Dimensão",d.d,Math.round(d.pct),Math.round(d.fav),d.n]),...x.porQ.map(p=>["Pergunta",p.q.t,Math.round((p.med-1)/4*100),Math.round(p.fav),p.n]),["Indicador","Índice geral",Math.round(x.indice),Math.round(x.fav),x.R.length],["Indicador","eNPS",x.enps==null?"":Math.round(x.enps),"",""]]), "text/csv;charset=utf-8"); },
 "rel-json": () => { const c = CAMP(RELST.c), x = calcCamp(c), f = formById(c.form), v = (f.versoes||[]).find(y=>y.v===c.versao); baixar(`resultado-${c.id}.json`, JSON.stringify({gerado:new Date().toISOString(),consultoria:S.tenant.nome,perfil:S.perfil,campanha:{id:c.id,nome:c.nome,cliente:cliNome(c.cliente),status:c.status,k:x.k},instrumento:{id:f.id,nome:f.nome,versao:c.versao,hash:v?v.hash:null},base:{validas:x.R.length,volume:c.volume,adesao:+x.ades.toFixed(1)},indicadores:{indice:+x.indice.toFixed(1),favorabilidade:+x.fav.toFixed(1),enps:x.enps==null?null:+x.enps.toFixed(1)},dimensoes:x.dimL.map(d=>({dimensao:d.d,valor:+d.pct.toFixed(1),favorabilidade:+d.fav.toFixed(1),n:d.n})),unidades:x.setores.map(s=>({unidade:s,n:x.nSet[s]<x.k?"<"+x.k:x.nSet[s]})),alertas:x.alertas.map(a=>a.m)},null,2), "application/json"); },
 "exp-backup": () => baixar(`nexusconsulting-backup-${iso(HOJE)}.json`, JSON.stringify(S,null,1), "application/json"),
 "exp-audit": () => baixar(`auditoria-${iso(HOJE)}.csv`, "﻿"+csvL([["Data/hora","Usuário","Perfil","Ação","Entidade","Resumo","Justificativa","Antes","Depois"],...audFiltrada().map(a=>[a.data,a.user,a.perfil||"",a.acao,a.ent||"",a.obj,a.just||"",a.antes||"",a.depois||""])]), "text/csv;charset=utf-8"),
 "exp-evid": () => baixar(`evidencias-${iso(HOJE)}.csv`, "﻿"+csvL([["Controle","Nome","Domínio","Metodologia","Responsável","Validade","Status","Evidência","Data","Hash"],...S.controles.flatMap(c=>(c.evid.length?c.evid:[{nome:"",data:"",hash:""}]).map(e=>[c.id,c.nome,c.dominio,c.metodologia,c.resp,c.validade,stControle(c),e.nome,e.data,e.hash]))]), "text/csv;charset=utf-8"),
 /* conformidade */
 "cf-jan": el => { CF.janela = +el.dataset.v; render(true); },
 "cf-meses": el => { CF.meses = +el.dataset.v; render(true); },
 "cf-pdf": () => { if (!can("exportar")){ toast("Seu perfil não pode exportar"); return; } logX("Exportou painel de conformidade em PDF","Exportação","Controles + planos"); save(); printHtml(painelConfHtml()); },
 "cf-auto": () => { let n = 0; S.controles.filter(c=>c.ativo&&dias(c.validade)<0&&!S.planos.some(p=>p.controle===c.id&&p.status!=="Concluído")).forEach(c=>{ salvarPlano({}, {titulo:"Regularizar: "+c.nome,desc:"Plano criado automaticamente para controle vencido em "+fd(c.validade)+".",controle:c.id,prior:"Alta",resp:c.resp,esc:S.tenant.consultor,limite:3,prazo:addD(15),status:"Planejado",prog:0,evid:"",criterio:"Nova evidência anexada ao controle"}, true); n++; }); save(); render(true); toast(n?`${n} plano(s) de regularização criado(s)`:"Todos os controles vencidos já têm plano aberto"); },
 "plano-regular": el => { const c = S.controles.find(x=>x.id===el.dataset.id); novoPlano({titulo:"Regularizar: "+c.nome,desc:`Controle ${c.id} ${dias(c.validade)<0?"vencido em":"vence em"} ${fd(c.validade)}.`,controle:c.id,prior:dias(c.validade)<0?"Alta":"Média",resp:c.resp}); },
 "ctl-novo": () => openForm("Novo controle",[{k:"nome",l:"Controle / evidência esperada",req:1,full:1},{k:"dominio",l:"Domínio",t:"select",o:DOMINIOS,blank:false},{k:"metodologia",l:"Metodologia",t:"select",o:["Todas","NR-01","Clima","360°","9 Box","DISC","Competências","T&D/PDI"],blank:false},{k:"resp",l:"Responsável",t:"select",o:userOpts(),req:1},{k:"validade",l:"Validade",t:"date",req:1},{k:"status",l:"Status",t:"select",o:["Conforme","Atenção","Pendente"],blank:false},{k:"ativo",l:"Ativo",t:"check"}],{dominio:"Privacidade",metodologia:"Todas",validade:addD(180),status:"Pendente",ativo:true,resp:S.tenant.consultor},v=>{ let n = S.controles.length+1, id; do { id = "CT-"+String(n++).padStart(2,"0"); } while (S.controles.some(c=>c.id===id)); const ctl = {...v,id,evid:[]}; S.controles.push(ctl); logX("Criou controle","Controle",id+" · "+v.nome); if (typeof DB!=="undefined"&&DB.upsertControl) DB.upsertControl(ctl); }),
 "ctl-edit": el => { const c = S.controles.find(x=>x.id===el.dataset.id); openForm("Editar controle "+c.id,[{k:"nome",l:"Controle",req:1,full:1},{k:"dominio",l:"Domínio",t:"select",o:DOMINIOS,blank:false},{k:"metodologia",l:"Metodologia"},{k:"resp",l:"Responsável",t:"select",o:userOpts()},{k:"validade",l:"Validade",t:"date"},{k:"status",l:"Status",t:"select",o:["Conforme","Atenção","Pendente"],blank:false},{k:"ativo",l:"Ativo",t:"check"}],c,v=>{ const a = c.status+" · "+c.validade; Object.assign(c,v); logX("Editou controle","Controle",c.id,a,c.status+" · "+c.validade); if (typeof DB!=="undefined"&&DB.upsertControl) DB.upsertControl(c); }); },
 "ctl-evid": el => { const c = S.controles.find(x=>x.id===el.dataset.id); openForm("Anexar evidência · "+c.id,[{k:"nome",l:"Arquivo ou link da evidência",req:1,full:1},{k:"validade",l:"Nova validade do controle",t:"date"},{k:"conf",l:"Marcar controle como Conforme",t:"check"}],{validade:addD(365),conf:true},v=>{ const a = stControle(c); sha256(v.nome+Date.now()).then(h=>{ c.evid.unshift({nome:v.nome,data:iso(HOJE),hash:h}); if (typeof DB!=="undefined"&&DB.upsertControl) DB.upsertControl(c); save(); }); if (v.validade) c.validade = v.validade; if (v.conf) c.status = "Conforme"; logX("Anexou evidência ao controle","Controle",c.id+" · "+v.nome,a,stControle(c)); }); },
 "plano-novo": () => novoPlano({}),
 "plano-edit": el => { const p = S.planos.find(x=>x.id===el.dataset.id); openForm(p.id+" · "+p.titulo, PLANO_FIELDS(), {...p, limite:String(p.limite)}, v => salvarPlano(p, v, false), {wide:true, intro:`${p.controle?"Controle "+esc(p.controle)+" · ":""}${p.ultNotif?"último aviso em "+fd(p.ultNotif):"sem avisos enviados"}${atrasado(p)?` · <b style="color:var(--crit)">atrasada há ${-dias(p.prazo)} dia(s)</b>`:""}`}); },
 "rn-nova": () => openForm("Nova regra de notificação",[{k:"prazo",l:"Prazo relativo",t:"select",o:PRAZOS_NOTIF.map(x=>[String(x[0]),x[1]]),blank:false},{k:"canal",l:"Canal",t:"select",o:["No app","E-mail","WhatsApp","Escalonamento"],blank:false},{k:"dest",l:"Destinatário",t:"select",o:[["responsavel","Responsável"],["admin","Administrador"],["escalonamento","Responsável de escalonamento"],["ambos","Responsável + escalonamento"]],blank:false},{k:"ativo",l:"Ativa",t:"check"}],{prazo:"-3",ativo:true},v=>{ const rn = {...v,prazo:+v.prazo,id:uid("rn")}; S.regrasNotif.push(rn); logX("Criou regra de notificação","Notificação",prazoNome(v.prazo)+" · "+v.canal); if (typeof DB!=="undefined"&&DB.upsertNotifRule) DB.upsertNotifRule(rn); }),
 "rn-rm": el => { const id = el.dataset.id; S.regrasNotif = S.regrasNotif.filter(r=>r.id!==id); if (typeof DB!=="undefined"&&DB.delRow) DB.delRow("notification_rules", id); logX("Excluiu regra de notificação","Notificação",id); save(); render(true); },
 "ntf-proc": () => { const r = processarNotificacoes(true); save(); render(true); toast(`${r.n} notificação(ões) e ${r.esc} escalonamento(s) gerados — sem duplicidade`); },
 /* admin */
 "perfil-set": el => { if (typeof podeSimularPerfil==="function" && !podeSimularPerfil()){ toast("Seu perfil é definido pelo administrador da empresa."); return; } const v = el.dataset.v; const a = S.perfil; S.perfil = v; logX("Pré-visualizou perfil","Perfil","",a,v); if (v==="RH Cliente"){ if (!S.clienteSel && S.clientes[0]) S.clienteSel = S.clientes[0].id; location.hash = "portal"; } else if (v==="Respondente") location.hash = "minhas"; else if (v==="Gestor") location.hash = "dashdiag"; render(); },
 "aud-limpar": () => { CF.aud = {q:"",u:"",a:"",e:"",de:"",ate:""}; render(true); }
});
const _resetOk = HANDLERS["reset-ok"];
HANDLERS["reset-ok"] = () => { if (typeof EXIGE_LOGIN !== "undefined" && EXIGE_LOGIN){ closeModal(); return toast("No ambiente conectado não há dados de demonstração."); } S = seedState(); ensureStudio(); save(); closeModal(); go("painel"); };
void _resetOk;

/* ---------- eventos de formulário ---------- */
document.addEventListener("change", ev => {
  const t = ev.target, d = t.dataset || {};
  if (t.id==="stuSel"){ S.stuSel = t.value; STU.q = null; save(); if (rota().startsWith("form-")) go("form-"+t.value); else render(true); return; }
  if (d.act==="stu-edit"){ STU.edit = t.checked; render(true); return; }
  if (d.sb){ const f = editInst(); if (!f) return; const s = secById(f, d.s); const a = s[d.sb]; s[d.sb] = d.sb==="peso" ? (+t.value||1) : t.value; logX("Editou seção","Seção",f.nome,a,s[d.sb]); marcaSalvando(); return; }
  if (d.qp){ const f = editInst(); if (!f) return; const L = localizarQ(f, STU.q); if (!L) return; const q = L.q, k = d.qp, a = String(q[k]??"");
    if (k==="secao"){ L.s.perguntas.splice(L.i,1); secById(f,t.value).perguntas.push(q); }
    else if (t.type==="checkbox") q[k] = t.checked;
    else if (k==="opcoes"||k==="ancoras") q[k] = t.value.split("\n").map(x=>x.trim()).filter(Boolean);
    else if (["min","max"].includes(k)) q[k] = +t.value;
    else if (k==="tipo"){ q.tipo = t.value; if (COM_OPCOES.includes(q.tipo) && !(q.opcoes||[]).length) q.opcoes = ["Opção 1","Opção 2"]; if (q.tipo==="escala"&&q.max==null){ q.min = 1; q.max = 7; } }
    else q[k] = t.value;
    logX("Editou pergunta","Pergunta",q.t.slice(0,60)+" · "+k,a,String(q[k]??(k==="secao"?t.value:"")).slice(0,80)); if (typeof DB!=="undefined"&&DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); return; }
  if (d.rf){ const f = editInst(); if (!f) return; const r = f.regras.find(x=>x.id===d.id); const a = `${r.src}|${r.op}|${r.val}|${r.acao}|${r.alvo}`;
    if (d.rf==="terminal") r.terminal = t.checked; else if (d.rf==="pts") r.pts = +t.value; else r[d.rf] = t.value;
    if (d.rf==="acao"){ r.alvo = ""; if (r.acao==="encerrar") r.terminal = true; } if (d.rf==="src") r.val = "";
    logX("Editou regra","Regra",f.nome,a,`${r.src}|${r.op}|${r.val}|${r.acao}|${r.alvo}`); if (typeof DB!=="undefined"&&DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); render(true); return; }
  if (t.id==="rsQ"){ STU.simQ = t.value; STU.simV = ""; render(true); return; }
  if (t.id==="rsV"){ STU.simV = t.value; render(true); return; }
  if (t.id==="cmpA"||t.id==="cmpB"){ STU[t.id] = t.value; if (STU.cmpA&&STU.cmpB){ logX("Comparou versões","Versão",instSel().nome+" "+STU.cmpA+" × "+STU.cmpB); save(); } render(true); return; }
  if (d.comb){ const C = ctxDe(d.ctx); if (!C) return; const m = motor(C.I, C.X.resp); const o = {...(C.X.tmp[m.atual]||C.X.mem[m.atual]||{})}; o[d.comb] = t.value; C.X.tmp[m.atual] = o; return; }
  if (t.id==="relC"){ RELST.c = t.value; RELST.setor = ""; render(true); return; }
  if (t.id==="relSetor"){ RELST.setor = t.value; render(true); return; }
  if (d.pol){ if (!can("acessos")) return; const k = d.pol, a = String(S.politicas[k]); S.politicas[k] = t.type==="checkbox" ? t.checked : ["k","retencao","janela"].includes(k) ? +t.value : t.value; if (k==="k") S.politicas.k = Math.max(3, S.politicas.k); logX("Alterou política de governança","Política",k,a,String(S.politicas[k])); if (typeof DB!=="undefined"&&DB.updatePoliticas) DB.updatePoliticas(S.politicas); save(); render(true); toast("Política atualizada"); return; }
  if (d.perm){ if (!can("acessos")) return; const p = d.perm, k = d.cap; S.permissoes[p] = S.permissoes[p]||{}; const a = S.permissoes[p][k]?"Sim":"Não"; S.permissoes[p][k] = t.checked?1:0; logX("Alterou permissão","Permissão",p+" · "+(CAPS.find(c=>c[0]===k)||[k,k])[1],a,t.checked?"Sim":"Não"); if (typeof DB!=="undefined"&&DB.updatePermissao) DB.updatePermissao(p, k, t.checked); save(); render(true); toast("Matriz atualizada — menu recalculado"); return; }
  if (d.rn){ const r = S.regrasNotif.find(x=>x.id===d.rn); r.ativo = t.checked; logX("Alterou regra de notificação","Notificação",prazoNome(r.prazo),t.checked?"Inativa":"Ativa",t.checked?"Ativa":"Inativa"); if (typeof DB!=="undefined"&&DB.upsertNotifRule) DB.upsertNotifRule(r); save(); return; }
  if (t.id==="ntfF"){ CF.ntf = t.value; render(true); return; }
  if (d.aud){ CF.aud[d.aud] = t.value; render(true); return; }
});
const _debAudQ = debounce(() => { const el = $("#audQ"); const pos = el ? el.selectionStart : 0; render(true); const n = $("#audQ"); if (n){ n.focus(); n.setSelectionRange(pos,pos); } }, 180);
document.addEventListener("input", ev => {
  const t = ev.target, d = t.dataset || {};
  if (d.qb){ const f = instSel(); if (!f || bloqueado(f)) return; const L = localizarQ(f, d.q); if (L){ L.q.t = t.value; const pa = document.querySelector('[data-qp="t"]'); if (pa && STU.q===d.q) pa.value = t.value; marcaSalvando(); } return; }
  if (d.qp==="t"){ const f = instSel(); if (!f || bloqueado(f)) return; const L = localizarQ(f, STU.q); if (L){ L.q.t = t.value; const n = document.querySelector(`[data-qb="t"][data-q="${STU.q}"]`); if (n) n.value = t.value; marcaSalvando(); } return; }
  if (t.id==="qTxt"){ const C = ctxDe(d.ctx); if (!C) return; const m = motor(C.I, C.X.resp); if (m.atual) C.X.tmp[m.atual] = t.value; return; }
  if (t.id==="audQ"){ CF.aud.q = t.value; _debAudQ(); }
});
/* teclado no respondente e no simulador */
document.addEventListener("keydown", ev => {
  const r = rota(); const ctx = r.startsWith("r-") ? "run" : r==="simulador" ? "sim" : null; if (!ctx || $("#modalBg").classList.contains("show")) return;
  const tag = (ev.target.tagName||"").toLowerCase(), typing = tag==="textarea" || (tag==="input" && ev.target.type!=="checkbox") || tag==="select";
  if (ev.key==="Enter" && !(tag==="textarea" && !ev.ctrlKey && !ev.metaKey)){ const b = $(`[data-act="${ctx}-next"]`) || (ctx==="run"?$('[data-act="run-start"]')||$('[data-act="run-enviar"]'):null); if (b){ ev.preventDefault(); b.click(); } return; }
  if (typing) return;
  if (ev.key==="ArrowLeft"||ev.key==="Backspace"){ const b = $(`[data-act="${ctx}-back"]`); if (b && !b.disabled){ ev.preventDefault(); b.click(); } return; }
  if (/^[0-9]$/.test(ev.key)){ const B = $$(`#view [data-act="qa"][data-ctx="${ctx}"]:not([data-k])`); const i = ev.key==="0" ? 9 : +ev.key-1; if (B[i]){ ev.preventDefault(); B[i].click(); } }
});
/* arrastar e soltar: perguntas do builder e planos de ação */
let qDrag = null, pDrag = null;
document.addEventListener("dragstart", e => { const q = e.target.closest && e.target.closest("[data-qdrag]"), p = e.target.closest && e.target.closest("[data-pdrag]");
  if (q){ qDrag = q.dataset.qdrag; q.classList.add("dragging"); try { e.dataTransfer.setData("text/plain", qDrag); } catch(_){} }
  if (p){ pDrag = p.dataset.pdrag; p.classList.add("dragging"); try { e.dataTransfer.setData("text/plain", pDrag); } catch(_){} } });
document.addEventListener("dragover", e => {
  if (qDrag){ const t = e.target.closest && (e.target.closest("[data-qdrag]") || e.target.closest("[data-secdrop]")); if (t){ e.preventDefault(); $$(".qdrop").forEach(x=>x!==t&&x.classList.remove("qdrop")); t.classList.add("qdrop"); } }
  if (pDrag){ const c = e.target.closest && e.target.closest("[data-pdrop]"); if (c){ e.preventDefault(); $$(".col.drop").forEach(x=>x!==c&&x.classList.remove("drop")); c.classList.add("drop"); } } });
document.addEventListener("dragend", () => { qDrag = null; pDrag = null; $$(".qdrop").forEach(x=>x.classList.remove("qdrop")); $$(".dragging").forEach(x=>x.classList.remove("dragging")); });
document.addEventListener("drop", e => {
  if (qDrag){ const f = editInst(); const id = qDrag; qDrag = null; if (!f) return; const tq = e.target.closest("[data-qdrag]"), ts = e.target.closest("[data-secdrop]"); const L = localizarQ(f, id); if (!L) return; e.preventDefault();
    if (tq && tq.dataset.qdrag===id) return; L.s.perguntas.splice(L.i,1);
    if (tq){ const T = localizarQ(f, tq.dataset.qdrag); T.s.perguntas.splice(T.i,0,L.q); } else if (ts){ secById(f, ts.dataset.secdrop).perguntas.push(L.q); }
    logX("Reordenou pergunta","Pergunta",L.q.t.slice(0,60)); save(); render(true); return; }
  if (pDrag){ const c = e.target.closest("[data-pdrop]"); const id = pDrag; pDrag = null; if (c){ e.preventDefault(); $$(".col.drop").forEach(x=>x.classList.remove("drop")); moverPlano(id, c.dataset.pdrop); } }
});

/* ---------- estilos complementares ---------- */
(() => { const st = document.createElement("style"); st.textContent = `
.qrow{display:flex;align-items:center;gap:10px;padding:10px 10px;border-radius:12px;border:1px solid transparent;transition:background .15s,border-color .15s,transform .15s;cursor:pointer}
.qrow:hover{background:var(--surface-2)} .qrow.sel{border-color:#465fff;background:#ecf3ff} html.dark .qrow.sel{background:rgba(70,95,255,.12)}
.qrow.qdrop,[data-secdrop].qdrop{box-shadow:inset 0 2px 0 #465fff}
.grip{cursor:grab;color:#98a2b3;letter-spacing:-2px;font-size:13px;user-select:none}
.inl{border:1px solid transparent!important;background:transparent!important;border-radius:8px;padding:4px 8px!important;height:auto!important;width:100%;font-size:14px;color:var(--ink);box-shadow:none!important}
.inl:hover{border-color:#d0d5dd!important} .inl:focus{border-color:#9cb9ff!important;background:var(--surface-solid)!important;outline:none;box-shadow:0 0 0 4px rgba(70,95,255,.12)!important}
.qin{font-weight:500}
.kbd{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 5px;border-radius:6px;border:1px solid #d0d5dd;font-size:11px;font-weight:600;color:#667085;flex:none}
html.dark .kbd{border-color:#344054;color:#98a2b3}
.rcanvas{display:flex;flex-direction:column;align-items:stretch}
.rnode{align-self:center;color:#fff;font-weight:600;font-size:13px;padding:8px 22px;border-radius:999px;box-shadow:0 4px 12px rgba(16,24,40,.12)}
.rlink{align-self:center;width:2px;height:22px;background:linear-gradient(#98a2b3,#d0d5dd);position:relative}
.rlink::after{content:"";position:absolute;bottom:-3px;left:-4px;border:5px solid transparent;border-top-color:#98a2b3}
.rcard{background:var(--surface-solid);border:1px solid var(--line);border-left:4px solid #465fff;border-radius:14px;padding:14px 16px;box-shadow:0 1px 2px rgba(16,24,40,.05);transition:box-shadow .2s,transform .2s}
.rcard:hover{box-shadow:var(--shadow-h);transform:translateY(-2px)} .rcard.bad{border-left-color:#f04438} .rcard.warnb{border-left-color:#f79009}
.rcard select,.rcard input:not([type=checkbox]){height:38px;border:1px solid #d0d5dd;border-radius:8px;padding:0 12px;background:var(--surface-solid);color:var(--ink)} html.dark .rcard select,html.dark .rcard input:not([type=checkbox]){border-color:#344054}
.hcell{display:inline-grid;place-items:center;min-width:46px;height:30px;border-radius:8px;color:#fff;font-weight:600;font-size:12px}
.tbl.heat td{padding-top:6px;padding-bottom:6px}
.sw{position:relative;display:inline-block;width:40px;height:22px} .sw input{opacity:0;width:0;height:0}
.sw span{position:absolute;inset:0;background:#d0d5dd;border-radius:99px;transition:.2s;cursor:pointer} .sw span::before{content:"";position:absolute;width:18px;height:18px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(16,24,40,.2)}
.sw input:checked+span{background:#465fff} .sw input:checked+span::before{transform:translateX(18px)} .sw input:disabled+span{opacity:.5;cursor:not-allowed}
.kcard.late{border-color:rgba(240,68,56,.55);box-shadow:0 0 0 3px rgba(240,68,56,.08)}
.relpage{position:relative;font-family:Outfit,sans-serif;color:#101828} .relpage table td,.relpage table th{padding:6px 4px;text-align:left}
.wm{position:absolute;top:38%;left:0;right:0;text-align:center;font-size:34px;font-weight:700;color:rgba(70,95,255,.07);transform:rotate(-16deg);pointer-events:none;white-space:nowrap}
.mono-h{font-family:ui-monospace,Menlo,monospace;color:var(--muted)}
#printArea{display:none}
.dropzone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:34px 16px;border:2px dashed #d0d5dd;border-radius:16px;cursor:pointer;color:var(--muted);text-align:center;transition:all .2s;background:var(--surface-2)}
.dropzone:hover,.dropzone.over{border-color:#465fff;color:#465fff;background:#ecf3ff} html.dark .dropzone:hover,html.dark .dropzone.over{background:rgba(70,95,255,.1)}
.impsec{padding:8px 0;border-top:1px solid var(--line)} .impsec summary{cursor:pointer;list-style:revert}
.tipo-card.on{box-shadow:0 0 0 4px rgba(70,95,255,.12)}
@media print{body.printing>*:not(#printArea){display:none!important} body.printing #printArea{display:block!important;padding:24px} .wm{position:fixed}}
`; document.head.appendChild(st); })();

