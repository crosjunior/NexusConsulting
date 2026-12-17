
/* =====================================================================
   CONFORMIDADE — Controles, Planos de ação, Notificações, Gráficos,
   Governança, Permissões e Auditoria
   ===================================================================== */
const CF = {janela:null, meses:12, aud:{q:"",u:"",a:"",e:"",de:"",ate:""}, ntf:""};
const stCtlPill = c => { const s = stControle(c); return `<span class="pill ${s==="Conforme"?"p-ok":s==="Atenção"?"p-warn":"p-crit"}">${s}</span>`; };
const prPill = p => `<span class="pill ${p==="Alta"?"p-crit":p==="Média"?"p-warn":"p-mut"}">${p}</span>`;

/* ---------------- TEL-17 CONFORMIDADE ---------------- */
function vConformidade(){
  const jan = CF.janela ?? S.politicas.janela, C = S.controles, at = C.filter(c=>c.ativo), alv = alertasValidade(jan), pr = prontidao();
  const abertos = S.planos.filter(p=>p.status!=="Concluído");
  const cont = s => at.filter(c=>stControle(c)===s).length;
  const doms = DOMINIOS.map(d=>{ const L = at.filter(c=>c.dominio===d); return L.length ? {l:d, v:Math.round(sum(L,c=>PESO_ST[stControle(c)])/L.length*100), c:"#465fff"} : null; }).filter(Boolean);
  const editar = can("acessos") || S.perfil==="Consultor";
  return head("Saúde e conformidade","Painel de conformidade","Prontidão = média ponderada dos controles ativos (Conforme 1,0 · Atenção 0,5 · Pendente 0). Controles vencidos contam como pendentes.",
    `<button class="btn" data-act="cf-pdf">${ico("doc")} PDF do painel</button><button class="btn" data-act="exp-evid">${ico("doc")} CSV de evidências</button>${editar?`<button class="btn primary" data-act="ctl-novo">${ico("plus")} Novo controle</button>`:""}`)
  + `<div class="grid g3" style="margin-bottom:20px">${kpi("Prontidão geral",pct(pr),`${at.length} controles ativos`,"shield",pr>=80?"ok":pr>=60?"warn":"crit")}${kpi("Conformes",cont("Conforme"),"evidência válida","check","ok")}${kpi("Em atenção",cont("Atenção"),"exigem acompanhamento","alert","warn")}${kpi("Pendências",cont("Pendente"),"incluem controles vencidos","lock","crit")}${kpi("Alertas de vencimento",alv.length,`janela de ${jan} dias`,"bell",alv.length?"warn":"")}${kpi("Planos abertos",abertos.length,`${abertos.filter(atrasado).length} atrasado(s)`,"kanban","acc")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6" style="margin-bottom:20px">
   <div class="col-span-12 xl:col-span-4"><div class="card h-full fade-up" style="text-align:center"><h3 style="text-align:left">Prontidão</h3>${gauge(pr,{w:240,c:pr>=80?"#12b76a":pr>=60?"#f79009":"#f04438"})}<p class="xs muted">Meta de prontidão: 85%</p></div></div>
   <div class="col-span-12 xl:col-span-4"><div class="card h-full fade-up"><h3>Controles por status</h3>${chartDonut([{l:"Conforme",v:cont("Conforme"),c:"#12b76a"},{l:"Atenção",v:cont("Atenção"),c:"#f79009"},{l:"Pendente",v:cont("Pendente"),c:"#f04438"}],{sub:"Controles"})}</div></div>
   <div class="col-span-12 xl:col-span-4"><div class="card h-full fade-up"><h3>Prontidão por domínio</h3>${chartBars(doms,{fmt:v=>Math.round(v)+"%",max:100,name:"Prontidão"})}</div></div></div>
  <div class="card fade-up" style="margin-bottom:20px"><div class="card-h"><div><h3>Alertas de validade</h3><p class="xs muted">Controles vencidos e que vencem dentro da janela</p></div>
    <div class="row nowrap" style="gap:8px"><span class="xs muted">Janela</span><div class="tabs" style="margin:0">${[7,15,30,60,90].map(d=>`<button class="${jan===d?"on":""}" data-act="cf-jan" data-v="${d}">${d} dias</button>`).join("")}</div>${editar?`<button class="btn sm" data-act="cf-auto">${ico("plus")} Planos para vencidos</button>`:""}</div></div>
   ${alv.map(({c,d})=>{ const pl = S.planos.find(p=>p.controle===c.id&&p.status!=="Concluído"); return `<div class="alert"><span class="ai" style="background:var(--${d<0?"crit":"warn"}-soft);color:var(--${d<0?"crit":"warn"})">${ico(d<0?"alert":"clock")}</span><div style="flex:1;min-width:0"><div class="small" style="font-weight:500;color:var(--ink)">${esc(c.id)} · ${esc(c.nome)}</div><div class="xs muted">${esc(c.dominio)} · ${esc(c.resp)} · ${d<0?`vencido há ${-d} dia(s)`:d===0?"vence hoje":`vence em ${d} dia(s)`} (${fd(c.validade)})</div></div>${pl?`<a class="pill p-acc" href="#planos">${esc(pl.id)} · ${esc(pl.status)}</a>`:editar?`<button class="btn sm primary" data-act="plano-regular" data-id="${c.id}">Criar plano de regularização</button>`:""}</div>`; }).join("")||'<p class="small muted">Nenhum controle vencido ou a vencer nesta janela.</p>'}</div>
  ${tbl(["Controle","Domínio","Metodologia","Responsável","Validade","Status","Evidências","Ativo",""], C.map(c=>{ const d = dias(c.validade); return `<tr><td><b>${esc(c.id)}</b><div class="small">${esc(c.nome)}</div></td><td class="small">${esc(c.dominio)}</td><td class="small">${esc(c.metodologia)}</td><td class="small">${esc(c.resp)}</td><td class="num small" style="color:${d<0?"var(--crit)":d<=30?"var(--warn)":"inherit"}">${fd(c.validade)}</td><td>${stCtlPill(c)}</td><td class="small">${c.evid.length?c.evid.map(e=>`<div class="row nowrap" style="gap:4px">${ico("doc",12)}${esc(e.nome)}</div>`).join(""):'<span class="muted">—</span>'}</td><td>${c.ativo?'<span class="pill p-ok">Sim</span>':'<span class="pill p-mut">Não</span>'}</td><td class="r nowrap">${editar?`<button class="btn sm ghost" data-act="ctl-evid" data-id="${c.id}" title="Anexar evidência">${ico("plus",14)}</button><button class="btn sm ghost" data-act="ctl-edit" data-id="${c.id}" title="Editar">${ico("edit",14)}</button>`:""}</td></tr>`; }))}`;
}

/* ---------------- TEL-18/20 PLANOS DE AÇÃO ---------------- */
function serieProgresso(n){
  const atual = S.planos.length ? avg(S.planos.map(p=>p.prog)) : 0, H = (S.histProg||[]).concat([atual]).slice(-n);
  const M = []; for (let i=H.length-1;i>=0;i--){ const d = new Date(HOJE); d.setDate(1); d.setMonth(d.getMonth()-i); M.push(d.toLocaleDateString("pt-BR",{month:"short"}).replace(".","")); }
  return H.map((v,i)=>({l:M[i], v:Math.round(v)}));
}
function chartEvolucao(n){
  const P = serieProgresso(n);
  if (!window.ApexCharts) return chartLine(P,{h:240});
  return apx(merge(baseOpts(),{chart:{type:"area",height:290},series:[{name:"Progresso médio",data:P.map(p=>p.v)}],colors:["#465FFF"],stroke:{curve:"smooth",width:2},fill:{type:"gradient",gradient:{opacityFrom:.5,opacityTo:0}},markers:{size:4,strokeColors:"#fff",strokeWidth:2},
    dataLabels:{enabled:true,offsetY:-8,formatter:v=>v+"%",style:{fontSize:"11px",fontWeight:600},background:{enabled:false}},xaxis:{categories:P.map(p=>p.l),axisBorder:{show:false},axisTicks:{show:false}},yaxis:{min:0,max:100,labels:{formatter:v=>Math.round(v)+"%"}},
    annotations:{yaxis:[{y:80,borderColor:"#12b76a",strokeDashArray:5,label:{text:"Meta 80%",borderColor:"#12b76a",style:{color:"#fff",background:"#12b76a",fontSize:"11px"}}}]}}),260);
}
function vPlanos(){
  const P = S.planos, cols = ST_PLANO, edit = S.perfil!=="Respondente";
  const cnt = s => P.filter(p=>p.status===s).length;
  return head("Saúde e conformidade","Planos de ação","Arraste os cards entre colunas. Concluir exige evidência; ações atrasadas são destacadas e escalonadas conforme o limite configurado.",
    `<button class="btn" data-act="go" data-r="notificacoes">${ico("bell")} Notificações</button>${edit?`<button class="btn primary" data-act="plano-novo">${ico("plus")} Nova ação</button>`:""}`)
  + `<div class="grid g4" style="margin-bottom:20px">${cols.map((s,i)=>kpi(s,cnt(s),i===1?`${P.filter(atrasado).length} atrasada(s) no total`:i===3?pct(P.length?cnt(s)/P.length*100:0)+" do total":"",["cal","play","lock","check"][i],["acc","","crit","ok"][i])).join("")}</div>
  <div class="kanban" style="margin-bottom:24px">${cols.map(s=>`<div class="col" data-pdrop="${s}"><h4><span class="row nowrap" style="gap:8px"><i style="width:8px;height:8px;border-radius:50%;display:inline-block;background:${s==="Concluído"?"var(--ok)":s==="Bloqueado"?"var(--crit)":s==="Em execução"?"var(--accent)":"var(--muted)"}"></i>${s}</span><span class="pill p-mut">${cnt(s)}</span></h4>
    ${P.filter(p=>p.status===s).map(p=>{ const at = atrasado(p), ct = S.controles.find(c=>c.id===p.controle); return `<div class="kcard ${at?"late":""}" ${edit?'draggable="true"':""} data-pdrag="${p.id}" data-act="plano-edit" data-id="${p.id}">
      <div class="row between"><span class="xs muted b">${esc(p.id)}${ct?" · "+esc(ct.id):""}</span>${prPill(p.prior)}</div><div class="t">${esc(p.titulo)}</div>
      <div class="row between xs"><span class="row nowrap" style="gap:6px">${avatarSm(p.resp)}${esc(p.resp.split(" ")[0])}</span><span class="num" style="color:${at?"var(--crit)":"var(--muted)"};font-weight:${at?600:400}">${at?"Atrasada "+(-dias(p.prazo))+"d":fd(p.prazo)}</span></div>
      <div class="bar"><i style="width:${p.prog}%;background:${p.status==="Concluído"?"var(--ok)":at?"var(--crit)":"var(--accent)"}"></i></div>
      <div class="row between xs muted"><span>${p.prog}%</span><span>${p.evid?ico("doc",12)+" evidência":"sem evidência"}</span></div></div>`; }).join("")||'<div class="xs muted" style="padding:8px">Solte aqui</div>'}</div>`).join("")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-8"><div class="card fade-up"><div class="card-h"><div><h3>Evolução do progresso médio</h3><p class="xs muted">Média mensal do progresso das ações · meta 80%</p></div><div class="tabs" style="margin:0">${[[6,"6 meses"],[12,"12 meses"]].map(([k,l])=>`<button class="${CF.meses===k?"on":""}" data-act="cf-meses" data-v="${k}">${l}</button>`).join("")}</div></div>${chartEvolucao(CF.meses)}</div></div>
   <div class="col-span-12 xl:col-span-4"><div class="card h-full fade-up"><h3>Distribuição por status</h3>${chartDonut(cols.map((s,i)=>({l:s,v:cnt(s),c:["#98a2b3","#465fff","#f04438","#12b76a"][i]})),{sub:"Ações"})}</div></div></div>`;
}

/* ---------------- TEL-19 NOTIFICAÇÕES ---------------- */
function vNotificacoes(){
  const N = S.notifs.filter(n=>!CF.ntf || n.canal===CF.ntf || n.tipo===CF.ntf);
  const edit = can("acessos") || S.perfil==="Consultor";
  return head("Saúde e conformidade","Notificações e escalonamento","Regras por prazo relativo ao vencimento das ações. O processamento não duplica a mesma regra para a mesma ação no mesmo dia e escalona atrasos acima do limite.",
    `${edit?`<button class="btn" data-act="rn-nova">${ico("plus")} Nova regra</button>`:""}<button class="btn primary" data-act="ntf-proc">${ico("play")} Processar agora</button>`)
  + `<div class="grid g4" style="margin-bottom:20px">${kpi("Regras ativas",S.regrasNotif.filter(r=>r.ativo).length,`${S.regrasNotif.length} cadastradas`,"cog")}${kpi("Notificações (30 dias)",S.notifs.filter(n=>(Date.now()-new Date(n.data))/864e5<=30).length,"no histórico","bell","acc")}${kpi("Escalonamentos",S.notifs.filter(n=>n.tipo==="Escalonamento").length,"atrasos acima do limite","alert","crit")}${kpi("Último processamento",S.ultProc?fd(S.ultProc):"—","executa ao abrir a plataforma","clock")}</div>
  <div class="grid grid-cols-12 gap-4 md:gap-6"><div class="col-span-12 xl:col-span-5"><div class="card fade-up"><div class="card-h"><h3>Regras de notificação</h3></div>
   ${S.regrasNotif.map(r=>`<div class="row nowrap" style="gap:10px;padding:12px 0;border-top:1px solid var(--line)"><span class="grid h-10 w-10 flex-none place-items-center rounded-xl" style="background:var(--accent-soft);color:var(--accent)">${ico(r.canal==="E-mail"?"send":r.canal==="WhatsApp"?"whats":r.canal==="Escalonamento"?"alert":"bell",18)}</span><div style="flex:1;min-width:0"><div class="small b">${esc(prazoNome(r.prazo))}</div><div class="xs muted">${esc(r.canal)} · ${esc({responsavel:"Responsável",admin:"Administrador",escalonamento:"Responsável de escalonamento",ambos:"Responsável + escalonamento"}[r.dest]||r.dest)}</div></div>
     <label class="row nowrap xs" style="gap:6px"><input type="checkbox" data-rn="${r.id}" ${r.ativo?"checked":""} ${edit?"":"disabled"}> Ativa</label>${edit?`<button class="btn sm ghost" data-act="rn-rm" data-id="${r.id}" aria-label="Excluir regra">${ico("trash",14)}</button>`:""}</div>`).join("")}
   <div class="card flat xs muted" style="margin-top:12px">Etapas do processamento: calcula os dias restantes de cada ação aberta → aplica as regras cujo prazo coincide → gera a notificação → registra o último aviso → escalona quando o atraso passa do limite da ação → audita.</div></div></div>
   <div class="col-span-12 xl:col-span-7"><div class="card fade-up"><div class="card-h"><h3>Histórico</h3><select id="ntfF" style="width:auto"><option value="">Todos</option>${["No app","E-mail","WhatsApp","Escalonamento","Prazo"].map(x=>`<option ${CF.ntf===x?"selected":""}>${x}</option>`).join("")}</select></div>
    <div class="tbl-wrap" style="padding:0;max-height:520px;overflow:auto"><table class="tbl"><thead><tr><th>Data</th><th>Mensagem</th><th>Canal</th><th>Destinatário</th></tr></thead><tbody>${N.slice(0,80).map(n=>`<tr><td class="xs num nowrap">${new Date(n.data).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td class="small">${esc(n.msg)}</td><td><span class="pill ${n.tipo==="Escalonamento"?"p-crit":n.canal==="E-mail"?"p-acc":"p-mut"}">${esc(n.canal)}</span></td><td class="small">${esc(n.dest)}</td></tr>`).join("")||'<tr><td colspan="4" class="muted small" style="text-align:center;padding:20px">Sem notificações.</td></tr>'}</tbody></table></div></div></div></div>`;
}

/* ---------------- TEL-09 GOVERNANÇA ---------------- */
function vGovernanca(){
  const P = S.politicas, ed = can("acessos");
  const chk = (k, t, d) => `<label class="card flat row nowrap hov" style="gap:14px;cursor:${ed?"pointer":"default"};align-items:flex-start"><input type="checkbox" data-pol="${k}" ${P[k]?"checked":""} ${ed?"":"disabled"} style="margin-top:3px"><div><b class="small">${t}</b><div class="xs muted">${d}</div></div></label>`;
  return head("Admin","Governança e políticas","Políticas que a plataforma aplica automaticamente em resultados, decisões e exportações. Toda alteração fica na auditoria com antes/depois.", ed?"":'<span class="pill p-mut">Somente leitura para este perfil</span>')
  + `<div class="grid g2" style="margin-bottom:20px"><div class="card"><h3 style="margin-bottom:14px">Anonimato e decisão</h3><div class="stack" style="gap:12px">
     <div class="field"><label>Limiar de anonimato (k mínimo de respostas por recorte)</label><input type="number" min="3" max="20" data-pol="k" value="${P.k}" ${ed?"":"disabled"}></div>
     ${chk("revisaoHumana","Revisão humana obrigatória em alto impacto","Resultados individuais, 9 Box e PDIs só são liberados após aprovação do consultor.")}
     ${chk("bloqueioAuto","Bloquear decisões automáticas","Nenhuma promoção, desligamento ou seleção pode usar apenas um instrumento (RN-14).")}
     ${chk("marcaDagua","Marca d'água em exportações","Relatórios saem com consultoria, perfil e data.")}</div></div>
    <div class="card"><h3 style="margin-bottom:14px">Privacidade e segurança</h3><div class="stack" style="gap:12px">
     <div class="field"><label>Finalidade declarada do tratamento</label><textarea data-pol="finalidade" ${ed?"":"disabled"}>${esc(P.finalidade)}</textarea></div>
     <div class="fgrid"><div class="field"><label>Retenção (meses)</label><input type="number" data-pol="retencao" value="${P.retencao}" ${ed?"":"disabled"}></div><div class="field"><label>Versão do termo</label><input data-pol="termo" value="${esc(P.termo)}" ${ed?"":"disabled"}></div></div>
     <div class="field"><label>Janela padrão de alertas de validade</label><select data-pol="janela" ${ed?"":"disabled"}>${[7,15,30,60,90].map(d=>`<option value="${d}" ${P.janela===d?"selected":""}>${d} dias</option>`).join("")}</select></div>
     ${chk("mfa","MFA obrigatório","Para perfis com acesso a respostas identificadas.")}${chk("segregacao","Segregação de funções (RBAC)","Quem edita não aprova a própria publicação em alto impacto.")}</div></div></div>
  <div class="card"><h3 style="margin-bottom:10px">Regras de negócio aplicadas</h3><div class="grid g2">${REGRAS.map(r=>`<div class="row nowrap small" style="gap:10px;padding:6px 0;align-items:flex-start"><span class="tag">${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join("")}</div></div>`;
}

/* ---------------- TEL-11 PERMISSÕES ---------------- */
function vPermissoes(){
  const ed = can("acessos"), M = S.permissoes;
  const telas = {Dono:"Todas",Consultor:"Todas",Analista:"Todas, exceto financeiro e administração",Professor:"Treinamentos, turmas, trilhas e T&D",Gestor:"Painel de diagnósticos, resultados, relatórios, planos, PDI",Respondente:"Minhas pesquisas",["RH Cliente"]:"Portal do Cliente"};
  return head("Admin","Perfis e permissões","Matriz aplicada na navegação e em cada operação sensível (editar, publicar, exportar, gerenciar acessos). Mudanças são auditadas e recalculam o menu na hora.", ed?"":'<span class="pill p-mut">Somente o perfil com "Gerenciar acessos" altera a matriz</span>')
  + `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Perfil</th>${CAPS.map(c=>`<th style="text-align:center">${c[1]}</th>`).join("")}<th>Telas</th></tr></thead><tbody>
   ${PERFIS_UI.map(p=>`<tr><td><b>${esc(p)}</b>${S.perfil===p?' <span class="pill p-acc">atual</span>':""}</td>${CAPS.map(([k])=>`<td style="text-align:center"><label class="sw"><input type="checkbox" data-perm="${esc(p)}" data-cap="${k}" ${M[p]&&M[p][k]?"checked":""} ${ed&&!(p==="Dono"&&k==="acessos")?"":"disabled"}><span></span></label></td>`).join("")}<td class="xs muted">${telas[p]}</td></tr>`).join("")}</tbody></table></div>
  <div class="grid g2" style="margin-top:20px"><div class="card"><h3>Usuários</h3><p class="xs muted" style="margin:6px 0 10px">${S.usuarios.length} usuários cadastrados. Convide e defina clientes permitidos em Admin.</p><a class="btn sm" href="#admin">${ico("users")} Gerenciar usuários</a></div>
   <div class="card"><h3>Testar um perfil</h3><p class="xs muted" style="margin:6px 0 10px">Troque o perfil no topo da tela para ver o menu e as permissões exatamente como esse usuário verá. A troca é registrada.</p><div class="row" style="gap:6px">${PERFIS_UI.map(p=>`<button class="btn sm ${S.perfil===p?"primary":""}" data-act="perfil-set" data-v="${esc(p)}">${esc(p)}</button>`).join("")}</div></div></div>`;
}

/* ---------------- TEL-16 AUDITORIA ---------------- */
function audFiltrada(){
  const F = CF.aud;
  return S.auditoria.filter(a => (!F.q || (a.acao+" "+a.obj+" "+(a.ent||"")).toLowerCase().includes(F.q.toLowerCase())) && (!F.u || a.user===F.u) && (!F.a || a.acao===F.a) && (!F.e || (a.ent||"")===F.e) && (!F.de || a.data.slice(0,10)>=F.de) && (!F.ate || a.data.slice(0,10)<=F.ate));
}
function vAuditoria(){
  const L = audFiltrada(), F = CF.aud, uniq = k => [...new Set(S.auditoria.map(a=>a[k]).filter(Boolean))].sort();
  return head("Admin","Trilha de auditoria","Registro imutável de criação, edição, publicação, testes, simulações, exportações, permissões, conformidade e acessos a dados sensíveis.",
    `<button class="btn primary" data-act="exp-audit">${ico("doc")} Exportar CSV</button>`)
  + `<div class="card" style="padding:14px 16px;margin-bottom:16px"><div class="row" style="gap:10px">
     <input id="audQ" value="${esc(F.q)}" placeholder="Buscar ação, objeto ou entidade" style="flex:1;min-width:200px">
     <select data-aud="u" style="width:auto"><option value="">Usuário</option>${uniq("user").map(x=>`<option ${F.u===x?"selected":""}>${esc(x)}</option>`).join("")}</select>
     <select data-aud="e" style="width:auto"><option value="">Entidade</option>${uniq("ent").map(x=>`<option ${F.e===x?"selected":""}>${esc(x)}</option>`).join("")}</select>
     <select data-aud="a" style="width:auto;max-width:220px"><option value="">Ação</option>${uniq("acao").map(x=>`<option ${F.a===x?"selected":""}>${esc(x)}</option>`).join("")}</select>
     <input type="date" data-aud="de" value="${F.de}" style="width:auto" aria-label="De"><input type="date" data-aud="ate" value="${F.ate}" style="width:auto" aria-label="Até">
     <button class="btn sm ghost" data-act="aud-limpar">Limpar</button></div></div>
  <div class="xs muted" style="margin-bottom:8px">${L.length} evento(s)</div>`
  + tbl(["Data/hora","Usuário","Perfil","Ação","Entidade","Resumo","Antes → Depois"], L.slice(0,200).map(a=>`<tr><td class="xs num nowrap">${new Date(a.data).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td class="small">${esc(String(a.user).replace(/ \(.+\)$/,""))}</td><td class="xs">${esc(a.perfil||(String(a.user).match(/\((.+)\)$/)||[])[1]||"—")}</td><td class="small b">${esc(a.acao)}</td><td class="xs">${esc(a.ent||"—")}</td><td class="small">${esc(a.obj)}${a.just?`<div class="xs muted">Justificativa: ${esc(a.just)}</div>`:""}</td><td class="xs" style="max-width:260px">${a.antes||a.depois?`<span style="color:var(--crit)">${esc(a.antes||"∅")}</span> → <span style="color:var(--ok)">${esc(a.depois||"∅")}</span>`:'<span class="muted">—</span>'}</td></tr>`),{empty:"Nenhum evento com estes filtros."});
}
