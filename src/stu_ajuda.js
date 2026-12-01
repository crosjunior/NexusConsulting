/* =====================================================================
   ME AJUDE · central de ajuda com tours guiados (passo a passo por tela)
   ===================================================================== */
const tsel = a => `[data-act="${a}"]`;
const TOURS = [
 {id:"inicio", area:"Comece por aqui", t:"Conhecendo a plataforma", d:"Menu, filtros, perfil, notificações e onde encontrar cada módulo.", i:"spark", passos:[
  {r:"painel", t:"Bem-vindo ao NexusConsulting", d:"Este tour mostra como a plataforma está organizada. Use Próximo e Anterior, ou as setas do teclado. Esc encerra."},
  {r:"painel", s:"#sidebar nav", t:"Menu principal", d:"Os módulos ficam agrupados: Painel, Comercial, Contratos, Projetos, Diagnósticos, Pessoas e Conformidade. Clique num grupo para ver as telas."},
  {s:"#hubSearch", t:"Busca rápida", d:"Encontre clientes, pessoas, contratos e projetos digitando parte do nome. Atalho: Ctrl+K."},
  {s:"#selCliente", t:"Filtro de cliente", d:"Escolha um cliente para ver todas as telas filtradas por ele. “Todos os clientes” mostra a carteira inteira."},
  {s:"#selPerfil", t:"Perfil de visualização", d:"Mostra a plataforma como cada perfil vê (Dono, Consultor, Analista, Gestor, RH Cliente). Útil para conferir permissões."},
  {s:`${tsel("dd")}[data-v="notif"]`, t:"Notificações", d:"Alertas de prazos, controles vencidos e planos atrasados aparecem aqui."},
  {s:`${tsel("dd")}[data-v="user"]`, t:"Sua conta", d:"Dados da conta, conexão com o banco de dados e Sair. Como admin global, aqui também fica Trocar empresa."},
  {s:"#nxHelpBtn", t:"Sempre que precisar", d:"O botão Me ajude abre esta central. Escolha uma funcionalidade e siga o passo a passo."}]},
 {id:"painel", area:"Painel", t:"Visão geral e indicadores", d:"Leia o painel do dia, metas de receita e alertas.", i:"home", passos:[
  {r:"painel", t:"Visão geral", d:"Resumo do dia: clientes ativos, receita recorrente, funil e projetos em risco."},
  {r:"painel", s:tsel("meta-edit"), t:"Meta do trimestre", d:"Clique no lápis para definir a meta de receita. O gráfico mostra o quanto já foi faturado."},
  {r:"painel", s:tsel("novo-rapido"), t:"Novo registro", d:"Atalho para criar cliente, oportunidade, contrato, projeto ou apontamento de horas sem sair do painel."},
  {r:"dashdiag", t:"Painel de diagnósticos", d:"Acompanhe campanhas em andamento, taxa de resposta e pendências de conformidade."},
  {r:"analytics", t:"Indicadores", d:"Indicadores de RH com fórmula e referência de mercado. Use Copiar para levar a definição a um relatório."}]},
 {id:"clientes", area:"Comercial", t:"Cadastrar e acompanhar clientes", d:"Carteira, filtros, ficha do cliente e contatos.", i:"building", passos:[
  {r:"clientes", t:"Carteira de clientes", d:"Todos os clientes da consultoria com status, segmento e indicadores."},
  {r:"clientes", s:tsel("cli-novo"), t:"Novo cliente", d:"Cadastre razão social, CNPJ, segmento, porte e contato principal. Os campos obrigatórios aparecem com *."},
  {r:"clientes", s:"#qCli", t:"Buscar e filtrar", d:"Busque pelo nome e use os filtros de status (Ativo, Prospect, Inativo) e de segmento."},
  {r:"clientes", t:"Ficha do cliente", d:"Clique num cliente para abrir a ficha com contratos, projetos, diagnósticos, contatos e histórico."}]},
 {id:"crm", area:"Comercial", t:"Funil comercial e propostas", d:"Oportunidades, etapas do funil e propostas.", i:"chart", passos:[
  {r:"crm", t:"Funil comercial", d:"Cada coluna é uma etapa. Arraste o cartão ou use as setas para avançar a oportunidade."},
  {r:"crm", s:tsel("op-nova"), t:"Nova oportunidade", d:"Informe cliente, serviço, valor e probabilidade. O pipeline ponderado é calculado automaticamente."},
  {r:"crm", s:`${tsel("tabcrm")}[data-v="propostas"]`, t:"Propostas", d:"Gere propostas a partir das oportunidades e acompanhe aprovação, recusa e versões."},
  {r:"catalogo", s:tsel("serv-novo"), t:"Catálogo de serviços", d:"Cadastre os serviços da consultoria com preço e escopo. Eles alimentam propostas e contratos."}]},
 {id:"contratos", area:"Contratos", t:"Contratos e financeiro", d:"Criar contrato, parcelas, renovação e recebimentos.", i:"file", passos:[
  {r:"contratos", s:tsel("contrato-novo"), t:"Novo contrato", d:"Escolha cliente e serviços, defina vigência, valor e número de parcelas. As parcelas são geradas automaticamente."},
  {r:"contratos", t:"Status do contrato", d:"Use os filtros para ver rascunhos, contratos em assinatura, assinados, encerrados ou a vencer."},
  {r:"financeiro", t:"Financeiro", d:"Parcelas a receber, recebidas e atrasadas, com previsão de caixa."},
  {r:"financeiro", s:tsel("parc-pagar"), t:"Baixar parcela", d:"Registre o recebimento de uma parcela. O painel e a meta do trimestre são atualizados."}]},
 {id:"projetos", area:"Projetos", t:"Projetos, agenda e horas", d:"Acompanhar entregas, tarefas e apontamento.", i:"kanban", passos:[
  {r:"projetos", s:tsel("proj-novo"), t:"Novo projeto", d:"Crie o projeto vinculado ao contrato, com responsável, datas e entregáveis."},
  {r:"projetos", t:"Acompanhamento", d:"Cada projeto mostra progresso, tarefas, riscos e entregáveis aguardando aprovação do cliente."},
  {r:"agenda", s:tsel("hora-nova"), t:"Apontar horas", d:"Registre as horas trabalhadas por projeto. Elas aparecem na rentabilidade e no faturamento."},
  {r:"agenda", s:tsel("ag-novo"), t:"Agenda", d:"Agende reuniões, workshops e devolutivas com os clientes."}]},
 {id:"assistente-diag", area:"Diagnósticos", t:"Assistente passo a passo (diagnóstico e relatório)", d:"Crie, publique, compartilhe e gere relatórios em 5 etapas guiadas.", i:"spark", passos:[
  {r:"assistente-diag", t:"Etapa 1 · Escolha o modelo e o objetivo", d:"Comece com um modelo validado (Clima, NR-01, 360°, T&D, SINAPSE) ou do zero. Defina nome, cliente e tempo estimado."},
  {r:"assistente-diag", t:"Etapa 2 · Monte seções e perguntas", d:"Adicione perguntas com um clique (Likert 1–5, eNPS, Sim/Não, Múltipla escolha ou Texto) e revise em tempo real."},
  {r:"assistente-diag", t:"Etapa 3 · Privacidade e regras", d:"Escolha participação anônima (com k-anonimato) ou identificada, configure campos e teste o fluxo antes de publicar."},
  {r:"assistente-diag", t:"Etapa 4 · Publicar e compartilhar", d:"Com um clique você salva no banco, congela a versão (SHA-256) e gera o link público e o QR Code pronto para imprimir."},
  {r:"relatorios", t:"Etapa 5 · Gerar relatório guiado", d:"No assistente de relatórios, escolha o diagnóstico (link público ou campanha), personalize as seções e salve no histórico do banco ou exporte em PDF/HTML/CSV."}]},
 {id:"diag-novo", area:"Diagnósticos", t:"Criar um diagnóstico", d:"Tela Novo Diagnóstico, modelos prontos e importação.", i:"pulse", passos:[
  {r:"biblioteca", t:"Novo Diagnóstico", d:"Modelos prontos (clima, NR-01, 360°, T&D, competências) e os instrumentos da sua empresa."},
  {r:"biblioteca", s:tsel("lib-usar"), t:"Usar este modelo", d:"Clique em Usar este modelo para ir direto à tela de criação, já com nome, descrição e tempo abertos para edição."},
  {r:"biblioteca", s:tsel("imp-abrir"), t:"Ou importe o seu", d:"Já tem o instrumento em Word, Markdown, CSV ou JSON? Use Importar diagnóstico."},
  {r:"biblioteca", s:"table", t:"Instrumentos do workspace", d:"Lista com status (rascunho, publicado, arquivado), perguntas, regras, testes, campanhas e link público. Clique para abrir no builder."}]},
 {id:"builder", area:"Diagnósticos", t:"Montar perguntas e configurar", d:"Edição aberta de título, descrição, período, participação e perguntas.", i:"form", passos:[
  {r:"builder", s:"#stuSel", t:"Escolha o instrumento", d:"Selecione qual diagnóstico editar. As abas ao lado levam a Regras, Testes, Simulador e Versões."},
  {r:"builder", s:'[data-cfg-in="nome"]', t:"Detalhes abertos para edição", d:"Edite diretamente na tela o título, a descrição, o tempo, as datas De/Até com calendário, as chaves de resultado e use o lápis na Mensagem final."},
  {r:"builder", s:`${tsel("cfg-modo")}[data-v="identificado"]`, t:"Participação", d:"Escolha Anônimo ou Exigir identificação. Com identificação, ative os campos (telefone, cargo, empresa…) e marque os obrigatórios. Nome e e-mail são sempre obrigatórios."},
  {r:"builder", s:tsel("cfg-campo-novo"), t:"Campos personalizados", d:"Crie campos próprios: texto, número, data, telefone ou lista de opções."},
  {r:"builder", s:tsel("q-sel"), t:"Perguntas", d:"Clique numa pergunta para editar enunciado, tipo, escala, obrigatoriedade e N/A no painel de propriedades."},
  {r:"builder", t:"Publicar", d:"Quando estiver pronto, publique. A versão publicada fica imutável; para mudar perguntas, derive uma nova versão."}]},
 {id:"regras", area:"Diagnósticos", t:"Regras, testes e simulador", d:"Lógica condicional, pontuação e validação antes de publicar.", i:"cog", passos:[
  {r:"regras", s:tsel("regra-nova"), t:"Regras condicionais", d:"Mostre, oculte ou pontue perguntas conforme respostas anteriores (ex.: nota baixa abre pergunta aberta)."},
  {r:"testes", s:tsel("suite-run"), t:"Testes automatizados", d:"Rode os testes para garantir que cada regra se comporta como esperado antes de publicar."},
  {r:"simulador", t:"Simulador", d:"Responda o diagnóstico como um participante e veja as regras funcionando, inclusive em perfis favoráveis ou de atenção."},
  {r:"versoes", t:"Versões", d:"Histórico de versões com comparação lado a lado, arquivamento e restauração."}]},
 {id:"importar", area:"Diagnósticos", t:"Importar diagnóstico", d:"Word, Markdown, CSV ou JSON com tipo de diagnóstico.", i:"doc", passos:[
  {r:"importar", s:"#impDrop", t:"Envie o arquivo", d:"Arraste o arquivo ou clique para escolher. Aceita .docx, .md, .csv e .json."},
  {r:"importar", s:`${tsel("imp-modelo")}[data-v="md"]`, t:"Modelos prontos", d:"Baixe um modelo para montar o diagnóstico no formato certo. O exemplo SINAPSE mostra todos os recursos."},
  {r:"importar", t:"Tipo e revisão", d:"Depois do arquivo, escolha o tipo de diagnóstico (cadastro existente ou novo), revise formulários, seções e perguntas e confirme. Tudo é gravado no banco."}]},
 {id:"link", area:"Diagnósticos", t:"Compartilhar por link e QR Code", d:"Link público sem campanha, respostas e e-mails.", i:"send", passos:[
  {r:"biblioteca", s:tsel("lk-abrir"), t:"Compartilhar", d:"Todo diagnóstico publicado tem o botão Link. Ele gera o link público e o QR Code."},
  {r:"biblioteca", t:"Copiar, abrir e baixar", d:"Na janela de compartilhamento: copie o link, abra a página pública, baixe o QR Code e ative ou desative o link."},
  {r:"biblioteca", t:"Página pública", d:"Mostra a logo da empresa, título, descrição, tempo, período, objetivo e os campos de identificação escolhidos, com aceite LGPD."},
  {r:"biblioteca", t:"Ao concluir", d:"O respondente vê a mensagem final (e o resultado, se configurado). O administrador recebe um e-mail e o respondente identificado recebe a confirmação."},
  {r:"biblioteca", t:"Respostas", d:"Em Compartilhar → Respostas você vê quem respondeu e exporta em CSV."}]},
 {id:"campanhas", area:"Diagnósticos", t:"Campanhas e resultados", d:"Aplicar com convites, acompanhar adesão e analisar.", i:"users", passos:[
  {r:"campanhas", s:tsel("camp-nova"), t:"Nova campanha", d:"Escolha o instrumento publicado, o cliente, o público e o período. Os convites são individuais e anônimos quando o instrumento for anônimo."},
  {r:"campanhas", t:"Acompanhamento", d:"Taxa de resposta por unidade e lembretes. Resultados de grupos só aparecem com o mínimo de respostas (k-anonimato)."},
  {r:"resultados", t:"Resultados", d:"Favorabilidade por dimensão, mapa de calor por área, eNPS e comentários."},
  {r:"relatorios", s:tsel("rel-print"), t:"Relatórios", d:"Gere relatório executivo, para gestores ou individual, em PDF, HTML, CSV ou JSON."}]},
 {id:"pessoas", area:"Pessoas", t:"Avaliações, 9 Box e PDI", d:"Ciclos 180/360, matriz 9 Box, DISC, competências e T&D.", i:"users", passos:[
  {r:"avaliacoes", s:tsel("ciclo-novo"), t:"Ciclos de avaliação", d:"Crie ciclos 90°, 180° ou 360° com participantes, avaliadores e prazos."},
  {r:"ninebox", t:"9 Box", d:"Posicione as pessoas por desempenho e potencial. Movimentações ficam registradas para calibragem."},
  {r:"competencias", t:"Competências e cargos", d:"Biblioteca de competências, matriz por cargo, gaps e faixas salariais."},
  {r:"td", t:"T&D e PDI", d:"Levantamento de necessidades, turmas, eficácia (Kirkpatrick) e planos de desenvolvimento individual."}]},
 {id:"conformidade", area:"Conformidade", t:"NR-01, controles e planos de ação", d:"Riscos psicossociais, evidências e planos.", i:"shield", passos:[
  {r:"nr01", t:"NR-01 e clima", d:"Inventário de riscos psicossociais por cliente, com versões do relatório e ações recomendadas."},
  {r:"conformidade", s:tsel("ctl-novo"), t:"Controles", d:"Cadastre controles com responsável, periodicidade e evidências. O painel avisa o que vence nos próximos dias."},
  {r:"planos", s:tsel("plano-novo"), t:"Planos de ação", d:"Crie ações com responsável e prazo e acompanhe no quadro (planejado, em execução, bloqueado, concluído)."},
  {r:"notificacoes", s:tsel("rn-nova"), t:"Notificações", d:"Regras de alerta e escalonamento por e-mail para prazos e pendências."}]},
 {id:"admin", area:"Administração", t:"Usuários, permissões e LGPD", d:"Convidar a equipe, perfis, políticas e auditoria.", i:"lock", passos:[
  {r:"admin", s:tsel("user-novo"), t:"Convidar usuário", d:"Informe o e-mail e o perfil. A pessoa cria a conta com esse e-mail e entra direto na sua empresa."},
  {r:"permissoes", t:"Perfis e permissões", d:"Defina o que cada perfil pode fazer: editar, publicar, exportar, ver respostas identificadas, financeiro."},
  {r:"governanca", t:"Governança e LGPD", d:"Políticas de anonimato (k mínimo), retenção, finalidade, MFA e termo de consentimento."},
  {r:"auditoria", t:"Auditoria", d:"Registro de todas as ações com usuário, data, antes e depois. Exporte quando precisar."}]},
 {id:"plataforma", area:"Administração", t:"Usuários da plataforma (admin global)", d:"Criar, editar e remover usuários de todas as empresas.", i:"users", admin:true, passos:[
  {r:"plataforma", s:tsel("plat-novo"), t:"Novo usuário", d:"Crie usuários em qualquer empresa (ou numa empresa nova), com senha inicial ou convite por e-mail."},
  {r:"plataforma", s:"#platEmp", t:"Filtrar por empresa", d:"Veja os usuários de uma empresa específica ou busque por nome e e-mail."},
  {r:"plataforma", s:tsel("plat-editar"), t:"Editar", d:"Altere nome, empresa, perfil, senha ou desative o acesso."},
  {r:"plataforma", s:tsel("adm-empresas"), t:"Trocar de empresa", d:"Entre em qualquer empresa com perfil de dono para dar suporte."}]},
];

/* ---------- central de ajuda ---------- */
const toursFeitos = () => { try { return JSON.parse(localStorage.getItem("nx_tours")||"{}"); } catch(e){ return {}; } };
let AJ_Q = "";
function vAjuda(){
  const F = toursFeitos(), q = AJ_Q.trim().toLowerCase();
  const visiveis = TOURS.filter(t => !t.admin || (typeof ehAdminGlobal==="function" && ehAdminGlobal()));
  const L = visiveis.filter(t => !q || (t.t+" "+t.d+" "+t.area).toLowerCase().includes(q));
  const areas = [...new Set(L.map(t=>t.area))];
  const feitos = visiveis.filter(t=>F[t.id]).length;
  return head("Ajuda","Me ajude","Escolha uma funcionalidade e siga o passo a passo guiado na própria tela.", `<span class="pill p-acc">${feitos} de ${visiveis.length} tours concluídos</span>`)
   + `<div class="card" style="margin-bottom:18px;padding:14px 16px"><input id="ajQ" type="search" placeholder="O que você quer fazer? Ex.: compartilhar link, importar, convidar usuário" value="${esc(AJ_Q)}"></div>`
   + (areas.length ? areas.map(a => `<h3 style="margin:18px 0 10px">${esc(a)}</h3><div class="grid g3">${L.filter(t=>t.area===a).map(t => `<button class="card aj-card" data-act="tour" data-id="${t.id}">
      <span class="aj-ico">${ico(t.i,20)}</span><div style="flex:1;min-width:0;text-align:left"><b>${esc(t.t)}</b><p class="xs muted" style="margin-top:4px">${esc(t.d)}</p>
      <div class="row between xs" style="margin-top:10px"><span class="muted">${t.passos.length} passos</span>${F[t.id]?`<span class="pill p-ok">${ico("check",12)} concluído</span>`:`<span class="nowrap" style="color:#465fff">Iniciar ${ico("arrow",12)}</span>`}</div></div></button>`).join("")}</div>`).join("")
     : `<div class="card" style="text-align:center;padding:30px"><p class="small muted">Nenhum tour encontrado para “${esc(AJ_Q)}”.</p></div>`);
}

/* ---------- motor do tour ---------- */
let TOUR = null;
const espera = ms => new Promise(r => setTimeout(r, ms));
const visivel = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
function tourIniciar(id){
  const t = TOURS.find(x=>x.id===id); if (!t) return;
  closeModal(); TOUR = {t, i:0, el:null}; tourPasso();
}
async function tourPasso(){
  if (!TOUR) return;
  const p = TOUR.t.passos[TOUR.i];
  if (p.r && rota() !== p.r && podeVer(p.r)){ go(p.r); await espera(450); }
  let el = null;
  if (p.s){ for (let k=0; k<6 && !el; k++){ el = [...document.querySelectorAll(p.s)].find(visivel) || null; if (!el) await espera(120); } }
  if (el){ el.scrollIntoView({block:"center", inline:"nearest", behavior:"smooth"}); await espera(380); }
  if (!TOUR) return;
  TOUR.el = el; tourDesenhar();
}
function tourDesenhar(){
  if (!TOUR) return;
  const {t, i, el} = TOUR, p = t.passos[i], n = t.passos.length;
  let layer = document.getElementById("tourLayer");
  if (!layer){ layer = document.createElement("div"); layer.id = "tourLayer"; document.body.appendChild(layer); }
  const r = el ? el.getBoundingClientRect() : null, pad = 8, W = innerWidth, H = innerHeight, mob = W < 640;
  const spot = r ? `<div class="tour-spot" style="left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+pad*2}px;height:${r.height+pad*2}px"></div>` : `<div class="tour-dim"></div>`;
  let pos;
  if (mob || !r) pos = mob ? "left:12px;right:12px;bottom:12px" : `left:${Math.max(16,(W-400)/2)}px;top:${Math.max(16,H/2-140)}px`;
  else { const w = 360, abaixo = r.bottom + 16 + 230 < H; const top = abaixo ? r.bottom + 14 : Math.max(12, r.top - 14 - 230);
    const left = Math.min(Math.max(12, r.left), W - w - 12); pos = `left:${left}px;top:${top}px;width:${w}px`; }
  layer.innerHTML = spot + `<div class="tour-pop fade-up" role="dialog" aria-modal="false" aria-label="${esc(t.t)}" style="${pos}">
    <div class="row between xs muted"><span>${esc(t.t)}</span><span class="num">${i+1} de ${n}</span></div>
    <h3 style="margin:8px 0 6px">${esc(p.t)}</h3><p class="small" style="line-height:1.55">${esc(p.d)}</p>
    ${p.s && !el ? `<p class="xs muted" style="margin-top:6px">Este elemento aparece quando a tela tem dados ou quando o seu perfil tem acesso.</p>` : ""}
    <div class="tour-dots">${t.passos.map((_,k)=>`<i class="${k===i?"on":k<i?"ok":""}"></i>`).join("")}</div>
    <div class="row between" style="margin-top:12px"><button class="btn sm ghost" data-act="tour-sair">Sair</button><div class="row" style="gap:6px">${i>0?`<button class="btn sm" data-act="tour-ant">${ico("back",14)} Anterior</button>`:""}<button class="btn sm primary" data-act="tour-prox">${i===n-1?"Concluir":"Próximo"} ${i===n-1?ico("check",14):ico("arrow",14)}</button></div></div></div>`;
  const b = layer.querySelector('[data-act="tour-prox"]'); b && b.focus({preventScroll:true});
}
function tourFechar(concluido){
  if (TOUR && concluido){
    const F = toursFeitos(); F[TOUR.t.id] = new Date().toISOString();
    try { localStorage.setItem("nx_tours", JSON.stringify(F)); } catch(e){}
    if (typeof DB!=="undefined" && DB.savePrefs) DB.savePrefs({tours: F});
    toast("Tour concluído: " + TOUR.t.t);
  }
  TOUR = null; const l = document.getElementById("tourLayer"); if (l) l.remove();
  if (concluido && rota()==="ajuda") render(true);
}
Object.assign(HANDLERS, {
  "tour": el => tourIniciar(el.dataset.id),
  "tour-prox": () => { if (!TOUR) return; if (TOUR.i >= TOUR.t.passos.length-1) return tourFechar(true); TOUR.i++; tourPasso(); },
  "tour-ant": () => { if (!TOUR || TOUR.i===0) return; TOUR.i--; tourPasso(); },
  "tour-sair": () => tourFechar(false),
  "ajuda": () => { openDD = null; go("ajuda"); },
});
document.addEventListener("keydown", ev => {
  if (!TOUR) return;
  if (ev.key==="Escape"){ ev.preventDefault(); tourFechar(false); }
  else if (ev.key==="ArrowRight"){ ev.preventDefault(); HANDLERS["tour-prox"](); }
  else if (ev.key==="ArrowLeft"){ ev.preventDefault(); HANDLERS["tour-ant"](); }
});
let _tourRaf = 0;
const tourRedesenhar = () => { if (!TOUR || !TOUR.el) return; cancelAnimationFrame(_tourRaf); _tourRaf = requestAnimationFrame(tourDesenhar); };
window.addEventListener("scroll", tourRedesenhar, true); window.addEventListener("resize", tourRedesenhar);
let _ajT = null;
document.addEventListener("input", ev => {
  if (ev.target.id==="ajQ"){
    AJ_Q = ev.target.value;
    const pos = ev.target.selectionStart;
    clearTimeout(_ajT);
    _ajT = setTimeout(() => { render(true); const n = $("#ajQ"); if (n){ n.focus(); try { n.setSelectionRange(pos,pos); } catch(e){} } }, 180);
  }
});

/* rota, menu e botão flutuante */
ROUTES.ajuda = vAjuda;
(MENU.find(([g])=>g==="Outros")||[0,[]])[1].unshift({n:"Me ajude", i:"spark", r:"ajuda", badge:"?"});
(function(){
  const b = document.createElement("button"); b.id = "nxHelpBtn"; b.className = "nx-help"; b.dataset.act = "ajuda"; b.setAttribute("aria-label","Me ajude");
  b.innerHTML = `<span aria-hidden="true">?</span><b>Me ajude</b>`; document.body.appendChild(b);
  const st = document.createElement("style"); st.textContent = `
.nx-help{position:fixed;right:20px;bottom:20px;z-index:900;display:flex;align-items:center;gap:8px;padding:10px 16px 10px 10px;border-radius:999px;border:0;background:#465fff;color:#fff;font-size:14px;cursor:pointer;box-shadow:0 10px 24px rgba(70,95,255,.35)}
.nx-help span{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#fff;color:#465fff;font-weight:800}
.nx-help:hover{background:#3641f5}
body.authmode .nx-help,body.pubmode .nx-help{display:none}
@media(max-width:640px){.nx-help{right:14px;bottom:14px;padding:10px}.nx-help b{display:none}}
#tourLayer{position:fixed;inset:0;z-index:9998;pointer-events:none}
.tour-spot{position:fixed;border-radius:12px;box-shadow:0 0 0 9999px rgba(16,24,40,.55),0 0 0 3px #465fff;transition:all .25s ease}
.tour-dim{position:fixed;inset:0;background:rgba(16,24,40,.55)}
.tour-pop{position:fixed;pointer-events:auto;background:var(--surface,#fff);color:var(--ink,#101828);border-radius:16px;padding:18px;box-shadow:0 24px 48px rgba(16,24,40,.25);max-width:420px;border:1px solid var(--line,#e4e7ec)}
.tour-dots{display:flex;gap:5px;margin-top:12px}.tour-dots i{width:18px;height:4px;border-radius:4px;background:var(--line,#e4e7ec)}.tour-dots i.on{background:#465fff}.tour-dots i.ok{background:#9cb9ff}
.aj-card{display:flex;gap:14px;align-items:flex-start;cursor:pointer;transition:border-color .15s,transform .15s;width:100%;font:inherit;color:inherit}
.aj-card:hover{border-color:#465fff;transform:translateY(-1px)}
.aj-ico{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#ecf3ff;color:#465fff;flex:none}
html.dark .aj-ico{background:rgba(70,95,255,.15)}`; document.head.appendChild(st);
})();
