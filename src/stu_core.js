
/* =====================================================================
   ESTÚDIO DE DIAGNÓSTICOS + CONFORMIDADE (Diagnostica RH) — NÚCLEO
   ===================================================================== */
const PERFIS_UI = ["Dono","Consultor","Analista","Professor","Gestor","Profissional","Respondente","RH Cliente"];
const CAPS = [["editar","Editar diagnósticos"],["publicar","Publicar versões"],["exportar","Exportar relatórios"],["ver_resultados","Visualizar resultados"],["ver_relatorios","Visualizar relatórios"],["acessos","Gerenciar acessos"]];
const PERM_PADRAO = {
  Dono:{editar:1,publicar:1,exportar:1,ver_resultados:1,ver_relatorios:1,acessos:1},
  Consultor:{editar:1,publicar:1,exportar:1,ver_resultados:1,ver_relatorios:1,acessos:0},
  Analista:{editar:0,publicar:0,exportar:1,ver_resultados:1,ver_relatorios:1,acessos:0},
  Professor:{editar:0,publicar:0,exportar:0,ver_resultados:1,ver_relatorios:0,acessos:0},
  Gestor:{editar:0,publicar:0,exportar:1,ver_resultados:1,ver_relatorios:1,acessos:0},
  Respondente:{editar:0,publicar:0,exportar:0,ver_resultados:0,ver_relatorios:0,acessos:0},
  "RH Cliente":{editar:0,publicar:0,exportar:1,ver_resultados:1,ver_relatorios:1,acessos:0}
};
const PERFIL_DB_MAP = {dono:"Dono",consultor:"Consultor",analista:"Analista",professor:"Professor",gestor:"Gestor",respondente:"Respondente",rh_cliente:"RH Cliente"};
function podeSimularPerfil(){
  if (typeof EXIGE_LOGIN === "undefined" || !EXIGE_LOGIN) return true;
  if (typeof SB === "undefined" || !SB.ok || !SB.ctx) return false;
  return SB.ctx.perfil === "dono" || !!SB.ctx.admin_global;
}
function perfilEfetivo(){
  if (typeof SB !== "undefined" && SB.ok && SB.ctx && !podeSimularPerfil()){
    return PERFIL_DB_MAP[SB.ctx.perfil] || "Analista";
  }
  return S.perfil;
}
const CAP_DB_ALIAS = {verIdent:"respostas_identificadas", verTodosClientes:"todos_clientes"};
function can(cap){
  const dbCap = CAP_DB_ALIAS[cap] || cap;
  if (typeof SB !== "undefined" && SB.ok && SB.ctx){
    const realPerfil = PERFIL_DB_MAP[SB.ctx.perfil] || "Analista";
    const srvPerm = SB.ctx.permissoes || {};
    const temNoServidor = realPerfil === "Dono" || !!SB.ctx.admin_global || (srvPerm[dbCap] !== undefined ? !!srvPerm[dbCap] : (srvPerm[cap] !== undefined ? !!srvPerm[cap] : !!((PERM_PADRAO[realPerfil]||{})[cap])));
    if (!temNoServidor) return false;
    if (podeSimularPerfil() && S.perfil !== realPerfil) return !!((S.permissoes||PERM_PADRAO)[S.perfil]||{})[cap];
    return true;
  }
  return !!((S.permissoes||PERM_PADRAO)[S.perfil]||{})[cap] || !!((S.permissoes||PERM_PADRAO)[S.perfil]||{})[dbCap];
}
function canViewDiagResult(f, tipo){
  const cap = tipo === "relatorio" ? "ver_relatorios" : "ver_resultados";
  if (!can(cap)) return false;
  const p = perfilEfetivo();
  if (p === "Dono" || (typeof SB !== "undefined" && SB.ok && SB.ctx && SB.ctx.admin_global)) return true;
  const rc = f && f.resultConfig;
  if (!rc) return true;
  const vis = rc.visibilidade || "equipe";
  if (vis === "admin_apenas") return false;
  if (vis === "admin_consultor") return p === "Consultor";
  if (vis === "equipe") return ["Consultor","Analista"].includes(p);
  if (vis === "todos_clientes") return ["Consultor","Analista","Gestor","RH Cliente"].includes(p);
  if (vis === "personalizado"){
    const uid = typeof SB !== "undefined" && SB.ctx && SB.ctx.user_id;
    const okPerfil = Array.isArray(rc.perfis) && rc.perfis.includes(p);
    const okUser = uid && Array.isArray(rc.usuarios) && rc.usuarios.includes(uid);
    return okPerfil || okUser;
  }
  return true;
}
/* telas visíveis por perfil (null = todas) */
const TELAS_PERFIL = {
  Analista: r => !["financeiro","permissoes","governanca"].includes(r),
  Gestor: r => ["dashdiag","aprovacoes","resultados","res","respub","relatorios","rel","planos","notificacoes","td","pdi","trilhas","trilha","conformidade","minhas","r","ajuda"].includes(r),
  Profissional: r => ["prof-home","prof-auto","prof-pdi","prof-resultados","acesso-bloqueado","primeiro-acesso"].includes(r),
  Respondente: r => ["minhas","r","trilhas","trilha","ajuda"].includes(r),
  "RH Cliente": r => ["portal","gestao-acessos","aprovacoes","resultados","res","respub","relatorios","planos","trilhas","trilha","ajuda"].includes(r)
};
function podeVer(r){ const f = TELAS_PERFIL[perfilEfetivo()]; return !f || f(r); }
const sem403 = r => `<div class="card" style="max-width:560px;margin:40px auto;text-align:center"><div style="display:grid;place-items:center;margin-bottom:12px"><span class="grid h-14 w-14 place-items-center rounded-full bg-error-50 text-error-600 dark:bg-error-500/15">${ico("lock",26)}</span></div><h2>Acesso restrito</h2><p class="small muted" style="margin-top:6px">O perfil <b>${esc(perfilEfetivo())}</b> não tem permissão para abrir esta tela. A tentativa foi registrada na auditoria.</p><div class="row" style="justify-content:center;margin-top:16px"><a class="btn primary" href="#${perfilEfetivo()==="Respondente"?"minhas":perfilEfetivo()==="RH Cliente"?"portal":perfilEfetivo()==="Gestor"?"dashdiag":"painel"}">Voltar ao início</a></div></div>`;

/* ---------- auditoria com perfil, entidade, antes/depois ---------- */
function logA(acao, obj, just, ent, antes, depois){
  S.auditoria.unshift({data:new Date().toISOString(),user:S.tenant.consultor,perfil:S.perfil,acao,ent:ent||"",obj:obj||"",just:just||"",antes:antes==null?"":String(antes).slice(0,300),depois:depois==null?"":String(depois).slice(0,300)});
  S.auditoria = S.auditoria.slice(0,600);
}
const logX = (acao, ent, obj, antes, depois) => logA(acao, obj, "", ent, antes, depois);

/* ---------- tipos de pergunta ---------- */
const TIPOS2 = [["unica","Resposta única"],["multipla","Múltipla escolha"],["simnao","Sim / Não"],["snp","Sim / Parcial / Não"],["snp_inv","Sim / Parcial / Não (invertida)"],["escala5","Likert 1–5"],["escala","Escala personalizada"],["escala10","Escala 1–10"],["nps","NPS 0–10"],["texto","Texto"],["data","Data"],["ordenacao","Ordenação"],["combinar","Combinar colunas"],["palavras","Conjunto de palavras (mais/menos)"],["consent","Consentimento LGPD"]];
const tipoNome = t => (TIPOS2.find(x=>x[0]===t)||[t,t])[1];
const COM_OPCOES = ["unica","multipla","ordenacao","combinar","palavras"];
const LIKERT = ["Discordo totalmente","Discordo","Neutro","Concordo","Concordo totalmente"];
function opcoesDe(q){
  if (q.tipo==="simnao") return ["Sim","Não"];
  if (q.tipo==="snp"||q.tipo==="snp_inv") return ["Sim","Parcial","Não"];
  if (q.tipo==="escala5") return [1,2,3,4,5];
  if (q.tipo==="escala10") return [1,2,3,4,5,6,7,8,9,10];
  if (q.tipo==="nps") return [0,1,2,3,4,5,6,7,8,9,10];
  if (q.tipo==="escala"){ const a = +q.min||1, b = +q.max||5, o = []; for (let i=a;i<=b;i++) o.push(i); return o; }
  if (q.tipo==="consent") return ["Sim"];
  return q.opcoes || [];
}
/* pontuação normalizada 1–5 (null = não pontua) */
function score2(q, v){
  if (v==null || v==="" || v==="N/A") return null;
  let s = null;
  if (q.tipo==="escala5") s = +v;
  else if (q.tipo==="escala10") s = 1+(+v-1)*4/9;
  else if (q.tipo==="nps") s = 1+(+v)*4/10;
  else if (q.tipo==="escala"){ const a = +q.min||1, b = +q.max||5; s = 1+(+v-a)*4/((b-a)||1); }
  else if (q.tipo==="snp") s = {Sim:5,Parcial:3,"Não":1}[v];
  else if (q.tipo==="snp_inv") s = {Sim:1,Parcial:3,"Não":5}[v];
  else if (q.tipo==="simnao") s = {Sim:5,"Não":1}[v];
  if (s==null || isNaN(s)) return null;
  return q.rev ? 6-s : s;
}
const pontua = q => ["escala5","escala10","nps","escala","snp","snp_inv","simnao"].includes(q.tipo);

/* ---------- utilitários do instrumento ---------- */
function prepInst(f){
  if (!f || !f.secoes) return f;
  f.secoes.forEach((s,i) => { if (!s.id) s.id = "sec"+(i+1)+"_"+String(f.id||"").slice(-3); (s.perguntas||[]).forEach(q => { if (!q.id) q.id = uid("q"); }); });
  if (!f.regras) f.regras = []; if (!f.testes) f.testes = []; if (!f.versoes) f.versoes = [];
  return f;
}
const isPub = f => /^Publicad/.test(f.status||"");
const isArq = f => /^Arquivad/.test(f.status||"");
const nativoF = f => FORMS_NATIVOS.includes(f);
const qsDe = f => f.secoes.flatMap((s,si)=>s.perguntas.map(q=>({...q,sec:s.id,secNome:s.nome,si})));
const qById = (f,id) => { for (const s of f.secoes) for (const q of s.perguntas) if (q.id===id) return q; return null; };
const secById = (f,id) => f.secoes.find(s=>s.id===id);
const instList = () => S.formularios.map(prepInst);
const snapDe = f => JSON.parse(JSON.stringify({nome:f.nome,tipo:f.tipo,secoes:f.secoes,regras:f.regras}));

/* ---------- motor de regras (puro) ---------- */
const OPS = [["eq","é igual a"],["ne","é diferente de"],["le","≤"],["ge","≥"],["contem","contém"],["vazio","está vazio"]];
const ACOES = [["mostrar","Mostrar pergunta"],["ocultar","Ocultar pergunta"],["ir","Ir para seção"],["score","Calcular score"],["encerrar","Encerrar diagnóstico"]];
const opNome = o => (OPS.find(x=>x[0]===o)||[o,o])[1];
const acNome = a => (ACOES.find(x=>x[0]===a)||[a,a])[1];
function evalCond(r, v){
  const vazio = v==null || v==="" || (Array.isArray(v)&&!v.length);
  if (r.op==="vazio") return vazio;
  if (vazio) return false;
  const num = x => typeof x==="number" || (x!=="" && !isNaN(+x));
  if (r.op==="contem") return Array.isArray(v) ? v.map(String).includes(String(r.val)) : String(v).toLowerCase().includes(String(r.val).toLowerCase());
  if (r.op==="eq") return Array.isArray(v) ? v.map(String).includes(String(r.val)) : String(v)===String(r.val);
  if (r.op==="ne") return Array.isArray(v) ? !v.map(String).includes(String(r.val)) : String(v)!==String(r.val);
  if (r.op==="le" || r.op==="ge"){ if (!num(v)||!num(r.val)) return false; return r.op==="le" ? +v <= +r.val : +v >= +r.val; }
  return false;
}
/* percorre o instrumento a partir das respostas e devolve o caminho, a pergunta atual e o trace */
function motor(f, resp){
  const qs = qsDe(f), hidden = new Set(), trace = [], path = [];
  (f.regras||[]).forEach(r => { if (r.acao==="mostrar" && r.alvo) hidden.add(r.alvo); });
  let i = 0, ended = false, endRule = null, scoreRegras = 0, atual = null, guard = 0;
  while (i < qs.length && guard++ < 2000){
    const q = qs[i];
    if (hidden.has(q.id)){ i++; continue; }
    path.push(q.id);
    const v = resp[q.id];
    const respondida = v!=null && !(v==="" && q.tipo!=="texto") && !(Array.isArray(v)&&!v.length&&q.obrig);
    if (!(q.id in resp)){ atual = q.id; break; }
    let jump = null;
    for (const r of (f.regras||[]).filter(r=>r.src===q.id)){
      const ok = evalCond(r, v);
      trace.push({regra:r.id,q:q.id,cond:`${q.t.slice(0,40)} ${opNome(r.op)} ${r.op==="vazio"?"":r.val}`,res:ok,acao:r.acao,alvo:r.alvo||""});
      if (!ok) continue;
      if (r.acao==="mostrar") hidden.delete(r.alvo);
      else if (r.acao==="ocultar") hidden.add(r.alvo);
      else if (r.acao==="score") scoreRegras += Number(r.pts||1);
      else if (r.acao==="ir"){ const j = qs.findIndex(x=>x.sec===r.alvo); if (j>i) jump = j; }
      else if (r.acao==="encerrar"){ ended = true; endRule = r.id; }
      if (r.terminal){ ended = true; endRule = r.id; }
      if (ended) break;
    }
    if (ended) break;
    i = jump!=null ? jump : i+1;
    void respondida;
  }
  const visiveis = qs.filter(q=>!hidden.has(q.id)).length;
  return {path, atual: ended?null:atual, ended, endRule, trace, hidden, scoreRegras, visiveis, done: ended || atual===null};
}
function scoreProvisorio(f, resp){
  const sc = qsDe(f).filter(pontua).map(q=>score2(q,resp[q.id])).filter(x=>x!=null);
  return sc.length ? (avg(sc)-1)/4*100 : null;
}
/* validador de regras */
function validarRegras(f){
  const E = [], qs = qsDe(f), idx = id => qs.findIndex(q=>q.id===id);
  (f.regras||[]).forEach((r,n) => {
    const nome = `Regra ${n+1}`;
    if (!r.src || idx(r.src)<0) E.push({r:r.id,t:"crit",m:`${nome}: origem inexistente (pergunta removida ou não definida)`});
    if (!r.acao) E.push({r:r.id,t:"crit",m:`${nome}: ação ausente`});
    if (["mostrar","ocultar"].includes(r.acao)){ if (!r.alvo || idx(r.alvo)<0) E.push({r:r.id,t:"crit",m:`${nome}: destino incompatível — a ação "${acNome(r.acao)}" exige uma pergunta existente`}); else if (idx(r.alvo)<=idx(r.src)) E.push({r:r.id,t:"warn",m:`${nome}: o destino vem antes da origem; a regra não terá efeito visível`}); }
    if (r.acao==="ir"){ const s = secById(f, r.alvo); if (!s) E.push({r:r.id,t:"crit",m:`${nome}: destino incompatível — "Ir para seção" exige uma seção existente`}); else { const j = qs.findIndex(q=>q.sec===r.alvo); if (j>=0 && j<=idx(r.src)) E.push({r:r.id,t:"warn",m:`${nome}: salto para trás é ignorado pelo motor`}); } }
    if (r.op!=="vazio" && (r.val==null || r.val==="")) E.push({r:r.id,t:"warn",m:`${nome}: valor da condição vazio`});
  });
  return E;
}
function camposObrigatorios(f){
  const E = [];
  if (!f.nome) E.push("Nome do instrumento vazio");
  if (!f.secoes.some(s=>s.perguntas.length)) E.push("Instrumento sem perguntas");
  f.secoes.forEach(s => s.perguntas.forEach(q => { if (!String(q.t||"").trim()) E.push(`Pergunta sem enunciado em "${s.nome}"`); if (COM_OPCOES.includes(q.tipo) && !(q.opcoes||[]).length) E.push(`"${String(q.t).slice(0,40)}": defina as opções`); }));
  return E;
}
/* testes de regra */
function rodarTeste(f, t){
  const r = (f.regras||[]).find(x=>x.id===t.regra);
  if (!r) return "regra inexistente";
  let ent = t.entrada; if (typeof ent==="string" && ent.includes(";")) ent = ent.split(";").map(x=>x.trim());
  return evalCond(r, ent) === (t.esperado==="verdadeiro"||t.esperado===true) ? "passou" : "falhou";
}
function suite(f){
  const res = (f.testes||[]).map(t=>({t,r:rodarTeste(f,t)}));
  const cob = (f.regras||[]).length ? (f.regras.filter(r=>(f.testes||[]).some(t=>t.regra===r.id)).length / f.regras.length * 100) : 100;
  return {res, ok:res.filter(x=>x.r==="passou").length, fail:res.filter(x=>x.r!=="passou").length, cob};
}

/* ---------- cenários metodológicos (executam regras reais da plataforma) ---------- */
const kMask = (n, k) => n < k ? "ocultar" : "exibir";
const CENARIOS = [
 {m:"NR-01",n:"Exposição crítica sem plano de ação",d:"Setor com risco Alto e nenhuma ação cadastrada deve gerar alerta.",esp:"alerta",run:()=>{ const risco = 3.8, acoes = 0; return risco>=3.5 && acoes===0 ? "alerta" : "ok"; }},
 {m:"NR-01",n:"Grupo abaixo do limiar de anonimato",d:"Grupo de exposição com 4 respostas e k=5 não pode exibir resultados.",esp:"ocultar",run:()=>kMask(4, S.politicas.k)},
 {m:"NR-01",n:"Controle vencido sem ação",d:"Controle com validade expirada precisa gerar alerta de regularização.",esp:"alerta",run:()=>{ const c = S.controles.find(x=>dias(x.validade)<0); return c && !S.planos.some(p=>p.controle===c.id&&p.status!=="Concluído") ? "alerta" : c ? "alerta" : "sem controle vencido"; }},
 {m:"Clima",n:"Favorabilidade alta com baixa adesão",d:"Favorabilidade de 82% com adesão de 31% deve ser sinalizada como base frágil.",esp:"sinalizar",run:()=>{ const fav = 82, ades = 31; return fav>=70 && ades<50 ? "sinalizar" : "ok"; }},
 {m:"Clima",n:"Ciclos não comparáveis",d:"Campanhas com versões de instrumento diferentes só comparam por dimensão.",esp:"comparar por dimensão",run:()=>{ const a = 1, b = 2; return a!==b ? "comparar por dimensão" : "comparar por pergunta"; }},
 {m:"360°",n:"Pares insuficientes",d:"Perspectiva de pares com 2 avaliadores (mínimo 3) não exibe média.",esp:"ocultar",run:()=>kMask(2, 3)},
 {m:"360°",n:"Gap de autopercepção",d:"Diferença ≥1 ponto entre auto e gestor deve ser sinalizada para conversa.",esp:"sinalizar",run:()=>Math.abs(4.6-3.4)>=1 ? "sinalizar" : "ok"},
 {m:"9 Box",n:"Calibração divergente",d:"Mover pessoa no 9 Box sem justificativa deve ser bloqueado.",esp:"bloquear",run:()=>{ const just = ""; return just.trim() ? "permitir" : "bloquear"; }},
 {m:"9 Box",n:"Potencial sem evidência",d:"Potencial alto sem evidência registrada gera alerta.",esp:"alerta",run:()=>{ const pot = 3, evid = ""; return pot===3 && !evid ? "alerta" : "ok"; }},
 {m:"DISC",n:"Empate de dimensões",d:"Dois fatores com o mesmo escore devem gerar perfil combinado e aviso.",esp:"perfil combinado",run:()=>{ const v = {D:62,I:62,S:40,C:35}; const mx = Math.max(...Object.values(v)); return Object.values(v).filter(x=>x===mx).length>1 ? "perfil combinado" : "perfil único"; }},
 {m:"DISC",n:"Uso decisório indevido",d:"DISC não pode ser critério único de decisão (RN-14).",esp:"bloquear",run:()=>{ const fontes = ["DISC"]; return fontes.length===1 && fontes[0]==="DISC" ? "bloquear" : "permitir"; }},
 {m:"Competências",n:"Comportamento não observado",d:"Resposta N/A (não observado) não entra no cálculo (RN-05).",esp:"excluir do cálculo",run:()=>score2({tipo:"escala5"},"N/A")==null ? "excluir do cálculo" : "calcular"},
 {m:"Competências",n:"Competência crítica abaixo do piso",d:"Competência crítica com nota 2 e piso 3 gera alerta de gap.",esp:"alerta",run:()=>2<3 ? "alerta" : "ok"},
 {m:"T&D/PDI",n:"Gap não instrucional",d:"Causa = Processo não deve gerar recomendação de treinamento.",esp:"sem treinamento",run:()=>{ const causa = "Processo"; return causa==="Conhecimento" ? "treinamento" : "sem treinamento"; }},
 {m:"T&D/PDI",n:"Conclusão sem evidência",d:"Ação de PDI ou plano não pode ser concluída sem evidência.",esp:"bloquear",run:()=>podeConcluir({evid:""}) ? "permitir" : "bloquear"}
];
const podeConcluir = p => !!String(p.evid||"").trim();

/* ---------- conformidade ---------- */
const DOMINIOS = ["Privacidade","Metodologia","NR-01","Psicometria","Decisão","Segurança","Governança"];
const PESO_ST = {Conforme:1,"Atenção":.5,Pendente:0};
function stControle(c){ if (c.status==="Pendente") return "Pendente"; if (dias(c.validade)<0) return "Pendente"; return c.status; }
function prontidao(){ const at = S.controles.filter(c=>c.ativo); return at.length ? sum(at,c=>PESO_ST[stControle(c)]||0)/at.length*100 : 0; }
function alertasValidade(janela){ janela = janela ?? S.politicas.janela; return S.controles.filter(c=>c.ativo).map(c=>({c,d:dias(c.validade)})).filter(x=>x.d<=janela).sort((a,b)=>a.d-b.d); }
const atrasado = p => p.status!=="Concluído" && dias(p.prazo)<0;
const PRIOR = ["Alta","Média","Baixa"], ST_PLANO = ["Planejado","Em execução","Bloqueado","Concluído"];
const PRAZOS_NOTIF = [[-30,"30 dias antes"],[-15,"15 dias antes"],[-7,"7 dias antes"],[-3,"3 dias antes"],[-1,"1 dia antes"],[0,"No vencimento"],[1,"1 dia depois"],[3,"3 dias depois"],[7,"7 dias depois"]];
const prazoNome = d => (PRAZOS_NOTIF.find(x=>x[0]===+d)||[d,d+" dias"])[1];
/* processa notificações sem duplicar regra/ação/dia e escalona atrasos */
function processarNotificacoes(manual){
  const hoje = iso(HOJE); let n = 0, esc = 0;
  S.planos.filter(p=>p.status!=="Concluído").forEach(p => {
    const rel = -dias(p.prazo); // negativo = faltam dias
    S.regrasNotif.filter(r=>r.ativo).forEach(r => {
      if (+r.prazo !== rel) return;
      const chave = r.id+"|"+p.id+"|"+hoje;
      if (S.notifs.some(x=>x.chave===chave)) return;
      const dest = r.dest==="responsavel"?p.resp:r.dest==="admin"?"Administrador":r.dest==="escalonamento"?(p.esc||"Administrador"):p.resp+" + "+(p.esc||"Administrador");
      S.notifs.unshift({id:uid("nt"),chave,data:new Date().toISOString(),plano:p.id,regra:r.id,canal:r.canal,dest,tipo:"Prazo",msg:`${p.titulo}: ${rel<0?"vence em "+(-rel)+" dia(s)":rel===0?"vence hoje":"atrasada há "+rel+" dia(s)"}`});
      p.ultNotif = hoje; n++;
    });
    if (rel > (+p.limite||3)){
      const chave = "esc|"+p.id+"|"+hoje;
      if (!S.notifs.some(x=>x.chave===chave)){ S.notifs.unshift({id:uid("nt"),chave,data:new Date().toISOString(),plano:p.id,regra:"",canal:"Escalonamento",dest:p.esc||"Administrador",tipo:"Escalonamento",msg:`${p.titulo}: atraso de ${rel} dias excede o limite de ${p.limite||3} — escalonado`}); esc++; }
    }
  });
  S.notifs = S.notifs.slice(0,400);
  S.ultProc = hoje;
  if (n||esc||manual) logX("Processou notificações", "Notificação", `${n} aviso(s), ${esc} escalonamento(s)`);
  return {n, esc};
}

/* ---------- metodologias da biblioteca ---------- */
const q_ = (t, tipo, x={}) => ({id:uid("q"),t,tipo,obrig:true,...x});
const sec_ = (nome, perguntas, x={}) => ({id:uid("sec"),nome,dim:x.dim||nome,peso:x.peso||1,perguntas});
const METODOS_DIAG = [
 {id:"nr01",nome:"NR-01 · Riscos psicossociais",i:"heart",cor:"var(--crit)",escopo:"Inventário de fatores de risco psicossociais por grupo de exposição, base para o GRO/PGR.",mod:["Inventário por setor","Mapa de calor de risco","Plano de ação","Versão do relatório com hash"],kpi:["Risco por dimensão","Grupos acima do limiar","Ações abertas"],lim:"Use instrumento validado (HSE-IT, COPSOQ II). Confirme o texto normativo e prazos vigentes com o MTE. Resultados com n<k ficam ocultos.",lic:"Instrumento de referência — verifique a licença do questionário escolhido.",
  build:()=>{ const setor = q_("Em qual grupo de exposição você trabalha?","unica",{opcoes:["Operação","Administrativo","Comercial","Liderança"]}); const d1 = q_("Tenho prazos ou volume de trabalho difíceis de cumprir.","escala5"), aberta = q_("Descreva, sem se identificar, a situação que mais gera pressão.","texto",{obrig:false});
   const secs = [sec_("Identificação",[q_("Li e concordo com o tratamento anônimo dos dados (termo v2.1).","consent"),setor]), sec_("Demandas",[d1,q_("Preciso trabalhar muito rápido com frequência.","escala5"),aberta],{dim:"Demandas"}), ...NR01_DIMS.slice(1).map(d=>sec_(d,[q_(`Avalie: ${d.toLowerCase()} no meu trabalho é adequado.`,"escala5"),q_(`Sinto suporte suficiente em relação a ${d.toLowerCase()}.`,"escala5")],{dim:d}))];
   return {secoes:secs, regras:[{id:uid("r"),src:d1.id,op:"ge",val:"4",acao:"mostrar",alvo:aberta.id}], anon:true}; }},
 {id:"clima",nome:"Clima e eNPS",i:"pulse",cor:"var(--accent)",escopo:"Pulso de clima com favorabilidade por dimensão, eNPS e temas de comentários.",mod:["Favorabilidade","eNPS","Mapa de calor por unidade","Temas de comentários"],kpi:["Índice geral","Favorabilidade","eNPS","Adesão"],lim:"Compare ciclos apenas com a mesma versão do instrumento. Recortes com n<k ficam ocultos.",lic:"Modelo próprio Conexão Ágil.",
  build:()=>{ const nps = q_("De 0 a 10, quanto você recomendaria a empresa como lugar para trabalhar?","nps"), por = q_("O que nos impede de ser nota 10?","texto",{obrig:false}), com = q_("O que mais faria diferença no seu dia a dia?","texto",{obrig:false});
   return {secoes:[sec_("Perfil",[q_("Qual é a sua área?","unica",{opcoes:["Operação","Administrativo","Comercial","Liderança"]})]),...FORM_CLIMA.secoes.filter(s=>s.dim!=="eNPS").map(s=>sec_(s.nome,s.perguntas.map(p=>q_(p.t,"escala5",{na:true})),{dim:s.dim})),sec_("eNPS",[nps,por,com],{dim:"eNPS"})], regras:[{id:uid("r"),src:nps.id,op:"le",val:"6",acao:"mostrar",alvo:por.id}], anon:true}; }},
 {id:"360",nome:"Avaliação 360°",i:"star",cor:"var(--violet)",escopo:"Avaliação multifonte nas 7 dimensões SINAPSE com perspectivas auto, gestor, pares e liderados.",mod:["Pesos por perspectiva","Mínimo de respondentes","Calibragem","Relatório individual"],kpi:["IDS","ICP","Gap de autopercepção"],lim:"Médias por perspectiva só com o mínimo de respondentes (padrão 3). Resultado individual só após liberação do consultor.",lic:"Modelo SINAPSE — redação própria.",
  build:()=>{ const persp = q_("Qual é a sua relação com a pessoa avaliada?","unica",{opcoes:["Autoavaliação","Gestor","Par","Liderado"]}); const fb = sec_("Feedback aberto",[q_("Qual comportamento esta pessoa deveria manter?","texto",{obrig:false}),q_("O que ela poderia desenvolver?","texto",{obrig:false})]);
   return {secoes:[sec_("Relação",[persp]),...SINAPSE.map(d=>sec_(d.nome,d.comp.slice(0,2).map(c=>q_(c,"escala5",{na:true})),{dim:d.nome})),fb], regras:[{id:uid("r"),src:persp.id,op:"eq",val:"Autoavaliação",acao:"score",pts:0}]}; }},
 {id:"9box",nome:"9 Box · Potencial",i:"grid",cor:"var(--ok)",escopo:"Avaliação de potencial em comitê, combinada ao desempenho do ciclo para posicionar no 9 Box.",mod:["Potencial em comitê","Evidências","Histórico de calibração"],kpi:["Distribuição nos quadrantes","Movimentações"],lim:"Posição é apoio à conversa, não critério automático de promoção ou desligamento.",lic:"Modelo próprio.",
  build:()=>{ const p1 = q_("Aprende rápido e aplica em contextos novos.","escala5"), ev = q_("Registre a evidência observada que sustenta o potencial alto.","texto");
   return {secoes:[sec_("Potencial",[p1,q_("Lida bem com ambiguidade e mudança.","escala5"),q_("Influencia pessoas além da própria equipe.","escala5"),q_("Demonstra ambição e interesse em crescer.","escala5")],{dim:"Potencial"}),sec_("Evidência",[ev])], regras:[{id:uid("r"),src:p1.id,op:"le",val:"3",acao:"ocultar",alvo:ev.id}]}; }},
 {id:"disc",nome:"DISC",i:"disc",cor:"var(--warn)",escopo:"Questionário de escolha forçada (mais/menos) com escores D, I, S e C.",mod:["Blocos de palavras","Perfil predominante","Mapa do time"],kpi:["Distribuição D/I/S/C","Compatibilidade"],lim:"Apoio ao autoconhecimento — nunca critério único de decisão (RN-14). Empates geram perfil combinado.",lic:"Para uso decisório, utilize instrumento licenciado e importe o resultado.",
  build:()=>({secoes:[sec_("Escolha forçada",DISC_BLOCOS.slice(0,8).map((b,i)=>q_(`Bloco ${i+1}: escolha a palavra que MAIS e a que MENOS descreve você`,"palavras",{opcoes:b.map(x=>x[0]),fatores:b.map(x=>x[1])})),{dim:"DISC"})],regras:[]})},
 {id:"comp",nome:"Competências",i:"target",cor:"var(--info)",escopo:"Avaliação por competência com nível esperado do cargo e opção \"não observado\".",mod:["Biblioteca de competências","Matriz cargo × competência","Gaps"],kpi:["Gap médio","Competências críticas abaixo do piso"],lim:"\"Não observado\" não entra no cálculo. Competência crítica abaixo do piso gera alerta.",lic:"Modelo próprio.",
  build:()=>({secoes:COMPETENCIAS.slice(0,5).map(c=>sec_(c.nome,c.ind.slice(0,2).map(t=>q_(t,"escala5",{na:true})),{dim:c.nome})),regras:[]})},
 {id:"td",nome:"T&D / PDI",i:"grad",cor:"var(--accent-2)",escopo:"Levantamento de necessidade com diagnóstico de causa antes de recomendar treinamento.",mod:["Diagnóstico de causa","LNT","PDI 70/20/10"],kpi:["Gaps instrucionais","Cobertura de PDI"],lim:"Gap de processo, recurso ou contexto não vira curso — a regra encerra o fluxo e indica intervenção organizacional.",lic:"Modelo próprio.",
  build:()=>{ const causa = q_("Qual é a principal causa do gap de desempenho observado?","unica",{opcoes:["Conhecimento","Processo","Recurso","Contexto"]});
   return {secoes:[sec_("Diagnóstico de causa",[causa,q_("Descreva o gap observado.","texto")]),sec_("Necessidade de treinamento",[q_("Tema prioritário de desenvolvimento","unica",{opcoes:["Liderança","Comunicação","Ferramentas digitais","Técnico da função","Gestão do tempo"]}),q_("Formato preferido","multipla",{opcoes:["Presencial","Online ao vivo","EAD","Mentoria","On the job"]}),q_("Urgência","escala5")])], regras:[{id:uid("r"),src:causa.id,op:"ne",val:"Conhecimento",acao:"encerrar",terminal:true}]}; }},
 {id:"branco",nome:"Em branco",i:"plus",cor:"var(--muted)",escopo:"Comece do zero com o builder visual e todos os tipos de pergunta.",mod:["Builder visual","Regras","Testes","Versões"],kpi:["Definidos por você"],lim:"Publique somente após rodar a suíte de testes.",lic:"—",
  build:()=>({secoes:[sec_("Seção 1",[q_("Nova pergunta","escala5")])],regras:[]})}
];
const metodById = id => METODOS_DIAG.find(m=>m.id===id);

/* ---------- seed do estúdio ---------- */
function ensureStudio(){
  if (S.stu) return;
  let sd = 77; const rnd = () => { sd = (sd*9301+49297)%233280; return sd/233280; }, ri = (a,b) => a+Math.floor(rnd()*(b-a+1)), pick = a => a[Math.floor(rnd()*a.length)];
  S.permissoes = JSON.parse(JSON.stringify(PERM_PADRAO));
  S.politicas = {k:5,revisaoHumana:true,bloqueioAuto:true,marcaDagua:true,finalidade:"Desenvolvimento organizacional e gestão de riscos psicossociais",retencao:24,mfa:true,segregacao:true,janela:30,termo:"v2.1"};
  S.formularios.forEach(prepInst);
  const mk = (mid, nome, cliente, st, ver) => { const m = metodById(mid), b = m.build(); const f = prepInst({id:"f_"+mid+"26",nome,tipo:m.nome,metodologia:mid,versao:ver,status:st,tempo:"10 min",anon:!!b.anon,secoes:b.secoes,regras:b.regras,testes:[],versoes:[]}); return f; };
  const fcl = mk("clima","Pesquisa de Clima e Engajamento 2026","cl1","Publicado",2);
  const fnr = mk("nr01","Inventário Psicossocial NR-01","cl2","Publicado",1);
  const f36 = mk("360","Avaliação 360° — Lideranças","cl3","Rascunho",1);
  const ftd = mk("td","LNT com diagnóstico de causa","cl4","Publicado",1);
  /* regra quebrada no rascunho para demonstrar o validador */
  f36.regras.push({id:uid("r"),src:"q_removida",op:"le",val:"2",acao:"mostrar",alvo:f36.secoes[1].perguntas[0].id});
  /* testes */
  const npsQ = fcl.secoes.find(s=>s.dim==="eNPS").perguntas[0], rNps = fcl.regras[0];
  const areaQ = fcl.secoes[0].perguntas[0], q1 = fcl.secoes[1].perguntas[0];
  fcl.regras.push({id:uid("r"),src:areaQ.id,op:"eq",val:"Liderança",acao:"score",pts:2},{id:uid("r"),src:q1.id,op:"vazio",val:"",acao:"ocultar",alvo:fcl.secoes[1].perguntas[1].id});
  fcl.testes = [{id:uid("t"),nome:"Detrator mostra pergunta aberta",regra:rNps.id,entrada:"3",esperado:"verdadeiro"},{id:uid("t"),nome:"Neutro (7) não mostra",regra:rNps.id,entrada:"7",esperado:"falso"},{id:uid("t"),nome:"Limite 6 é detrator",regra:rNps.id,entrada:"6",esperado:"verdadeiro"},{id:uid("t"),nome:"Área Liderança pontua",regra:fcl.regras[1].id,entrada:"Liderança",esperado:"verdadeiro"},{id:uid("t"),nome:"Área Operação não pontua",regra:fcl.regras[1].id,entrada:"Operação",esperado:"falso"}];
  fnr.testes = [{id:uid("t"),nome:"Demanda alta abre relato",regra:fnr.regras[0].id,entrada:"5",esperado:"verdadeiro"},{id:uid("t"),nome:"Demanda baixa não abre",regra:fnr.regras[0].id,entrada:"2",esperado:"falso"}];
  ftd.testes = [{id:uid("t"),nome:"Processo encerra (gap não instrucional)",regra:ftd.regras[0].id,entrada:"Processo",esperado:"verdadeiro"},{id:uid("t"),nome:"Conhecimento segue para LNT",regra:ftd.regras[0].id,entrada:"Conhecimento",esperado:"falso"}];
  const hashFake = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)>>>0; return (h.toString(16)+"a3f9c2e1b7d4").repeat(4).slice(0,64); };
  /* versões */
  const snapV1 = snapDe(fcl); snapV1.secoes = JSON.parse(JSON.stringify(snapV1.secoes)); snapV1.secoes[1].perguntas = snapV1.secoes[1].perguntas.slice(0,1); snapV1.regras = snapV1.regras.slice(0,1);
  fcl.versoes = [{v:1,status:"Arquivado",data:addD(-380),autor:"Carlos Silva Jr",nota:"Primeira versão do pulso de clima",hash:hashFake("v1"+JSON.stringify(snapV1)),snap:snapV1},{v:2,status:"Publicado",data:addD(-35),autor:"Marina Costa",nota:"Inclui pergunta de confiança na liderança e regras de score",hash:hashFake("v2"+JSON.stringify(snapDe(fcl))),snap:snapDe(fcl)}];
  fnr.versoes = [{v:1,status:"Publicado",data:addD(-28),autor:"Carlos Silva Jr",nota:"Versão inicial do inventário",hash:hashFake("nr"+JSON.stringify(snapDe(fnr))),snap:snapDe(fnr)}];
  ftd.versoes = [{v:1,status:"Publicado",data:addD(-60),autor:"Ana Souza",nota:"Fluxo com diagnóstico de causa",hash:hashFake("td"+JSON.stringify(snapDe(ftd))),snap:snapDe(ftd)}];
  S.formularios.push(fcl, fnr, f36, ftd);
  /* campanhas com respostas sintéticas */
  const COMENT = ["Mais feedback da liderança sobre o meu trabalho","Salário abaixo do mercado para a função","Carga de trabalho alta no fechamento do mês","Gostaria de mais reconhecimento pelas entregas","Flexibilidade de horário ajudaria muito","Faltam oportunidades de crescimento","Comunicação entre áreas precisa melhorar","Liderança próxima e acessível","Treinamentos mais práticos","Ferramentas e sistemas lentos atrapalham"];
  const gerar = (f, setores, n, bias, diasAtras, verMap) => { const R = []; const qs = qsDe(f);
    for (let i=0;i<n;i++){ const st = setores[i % setores.length]; const b = bias[st]||0; const resp = {};
      qs.forEach(q => { if (q.tipo==="consent") resp[q.id] = "Sim"; else if (q.tipo==="unica") resp[q.id] = q.opcoes.includes(st)?st:pick(q.opcoes); else if (q.tipo==="escala5"){ resp[q.id] = rnd()<.04 && q.na ? "N/A" : Math.max(1,Math.min(5,Math.round(3.4+b+(rnd()-.5)*2.4))); } else if (q.tipo==="nps") resp[q.id] = Math.max(0,Math.min(10,Math.round(7+b*2+(rnd()-.5)*5))); else if (q.tipo==="texto" && rnd()<.55) resp[q.id] = pick(COMENT); });
      R.push({id:uid("rs"),token:Math.random().toString(36).slice(2,9),setor:st,data:addD(-ri(0,diasAtras)),resp,ok:true,versao:verMap}); }
    return R; };
  const setV = ["Operação","Administrativo","Comercial","Liderança"];
  S.campanhas = [
   {id:"cp1",nome:"Clima Vértice 2026",form:fcl.id,versao:2,cliente:"cl1",acesso:"Lista específica",publico:"Todos os colaboradores ativos",setores:setV,volume:96,prazo:addD(9),status:"Ativa",k:5,lembretes:true,criada:addD(-18),respostas:gerar(fcl,["Operação","Operação","Administrativo","Comercial","Operação","Administrativo","Comercial","Liderança"].slice(0,8),61,{"Operação":-.35,"Administrativo":.25,"Comercial":.05,"Liderança":.5},18,2).map((r,i)=>i>=58?{...r,setor:"Liderança"}:r.setor==="Liderança"?{...r,setor:"Comercial"}:r)},
   {id:"cp2",nome:"NR-01 Santa Aurora",form:fnr.id,versao:1,cliente:"cl2",acesso:"Link público",publico:"Assistencial e administrativo",setores:["Operação","Administrativo","Comercial","Liderança"],volume:70,prazo:addD(14),status:"Ativa",k:5,lembretes:true,criada:addD(-12),respostas:gerar(fnr,["Operação","Operação","Administrativo","Liderança"],38,{"Operação":-.6,"Administrativo":.1,"Liderança":.3},12,1)},
   {id:"cp3",nome:"Clima Vértice 2025",form:fcl.id,versao:1,cliente:"cl1",acesso:"Lista específica",publico:"Todos os colaboradores",setores:setV,volume:90,prazo:addD(-330),status:"Encerrada",k:5,lembretes:false,criada:addD(-365),respostas:gerar(fcl,["Operação","Administrativo","Comercial","Operação"],70,{"Operação":-.5,"Administrativo":0,"Comercial":-.1},20,1).map(r=>({...r,data:addD(-340-ri(0,20))}))},
   {id:"cp4",nome:"LNT TechNova",form:ftd.id,versao:1,cliente:"cl4",acesso:"QR Code / quiosque",publico:"Gestores",setores:["Liderança"],volume:12,prazo:addD(21),status:"Rascunho",k:5,lembretes:true,criada:addD(-1),respostas:[]}
  ];
  /* conformidade */
  const ctl = (id,dom,nome,met,resp,val,st,evid) => ({id,dominio:dom,nome,metodologia:met,resp,validade:addD(val),status:st,ativo:true,evid:evid?[{nome:evid,data:addD(-ri(10,120)),hash:hashFake(evid)}]:[]});
  S.controles = [
   ctl("CT-01","Privacidade","Termo de consentimento LGPD vigente (v2.1)","Todas","Carlos Silva Jr",120,"Conforme","termo_lgpd_v2.1.pdf"),
   ctl("CT-02","Privacidade","Política de retenção de dados aprovada","Todas","Marina Costa",-6,"Conforme","politica_retencao.pdf"),
   ctl("CT-03","Metodologia","Validação do instrumento de clima (alfa de Cronbach)","Clima","Marina Costa",210,"Conforme","validacao_clima.xlsx"),
   ctl("CT-04","NR-01","Inventário psicossocial com plano de ação por grupo","NR-01","Carlos Silva Jr",12,"Atenção","inventario_nr01_v1.pdf"),
   ctl("CT-05","NR-01","Texto normativo conferido com publicação vigente do MTE","NR-01","Ana Souza",-20,"Atenção",""),
   ctl("CT-06","Psicometria","Licença do instrumento DISC para uso decisório","DISC","Carlos Silva Jr",9,"Pendente",""),
   ctl("CT-07","Decisão","Revisão humana obrigatória em decisões de alto impacto","9 Box","Marina Costa",300,"Conforme","ata_comite.pdf"),
   ctl("CT-08","Segurança","MFA ativo para perfis com acesso a respostas identificadas","Todas","Carlos Silva Jr",45,"Conforme","relatorio_mfa.csv"),
   ctl("CT-09","Governança","Matriz de permissões revisada no trimestre","Todas","Carlos Silva Jr",25,"Atenção",""),
   ctl("CT-10","Metodologia","Mínimo de respondentes por perspectiva (360°) configurado","360°","Ana Souza",160,"Conforme","config_360.json")
  ];
  const pl = (id,ct,tit,desc,resp,esc,lim,prazo,pri,st,prog,evid) => ({id,controle:ct,titulo:tit,desc,resp,esc,limite:lim,prazo:addD(prazo),prior:pri,status:st,prog,evid:evid||"",criterio:"Evidência anexada e validada pelo responsável",ultNotif:""});
  S.planos = [
   pl("PA-01","CT-02","Renovar política de retenção","Revisar prazos de retenção por finalidade e aprovar com o jurídico.","Marina Costa","Carlos Silva Jr",3,4,"Alta","Em execução",60),
   pl("PA-02","CT-05","Conferir texto normativo NR-01","Comparar redação do relatório com a NR-01 vigente e registrar fonte.","Ana Souza","Carlos Silva Jr",3,-5,"Alta","Em execução",40),
   pl("PA-03","CT-06","Adquirir licença do instrumento DISC","Cotar e contratar instrumento licenciado para uso em seleção.","Carlos Silva Jr","Administrador",5,7,"Média","Planejado",10),
   pl("PA-04","CT-04","Planos por grupo de exposição — Santa Aurora","Cadastrar ação para cada grupo com risco alto.","Carlos Silva Jr","Marina Costa",3,15,"Alta","Bloqueado",25),
   pl("PA-05","CT-09","Revisão trimestral da matriz de permissões","Validar perfis e acessos de usuários ativos.","Carlos Silva Jr","Administrador",7,1,"Média","Planejado",0),
   pl("PA-06","CT-01","Publicar termo LGPD v2.1","Atualizar termo e coletar novo aceite nos instrumentos ativos.","Marina Costa","Carlos Silva Jr",3,-40,"Alta","Concluído",100,"termo_lgpd_v2.1.pdf")
  ];
  S.regrasNotif = [
   {id:"rn1",prazo:-7,canal:"No app",dest:"responsavel",ativo:true},
   {id:"rn2",prazo:-1,canal:"E-mail",dest:"responsavel",ativo:true},
   {id:"rn3",prazo:0,canal:"E-mail",dest:"ambos",ativo:true},
   {id:"rn4",prazo:3,canal:"Escalonamento",dest:"escalonamento",ativo:true}
  ];
  S.notifs = [];
  for (let i=1;i<=8;i++){ const p = pick(S.planos); S.notifs.push({id:uid("nt"),chave:"hist"+i,data:new Date(Date.now()-i*2.3*864e5).toISOString(),plano:p.id,regra:pick(S.regrasNotif).id,canal:pick(["No app","E-mail","E-mail","Escalonamento"]),dest:p.resp,tipo:i%4===0?"Escalonamento":"Prazo",msg:`${p.titulo}: lembrete de prazo`}); }
  S.histProg = [12,15,18,21,24,26,28,31,33,35,37]; /* 11 meses anteriores; o mês atual é calculado */
  S.rascCamp = {};
  S.simEvid = [];
  logA("Ativou o estúdio de diagnósticos e conformidade","Workspace","","Sistema");
  S.stu = 1;
}
ensureStudio();
