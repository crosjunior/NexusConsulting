/* ================= ORIENTAÇÃO DE CADA PÁGINA + "ME AJUDE" CONTEXTUAL =================
   Cada página mostra no topo um card (amarelo claro, borda tracejada) explicando o que é,
   como funciona e qual o objetivo. O usuário fecha no X e a preferência é gravada na base
   de dados (preferências do usuário). O "Me ajude" sempre mostra a orientação da página aberta.
*/
const GUIAS = {
  painel:{t:"Visão geral", o:"O resumo da consultoria: receita, contratos, projetos, alertas e próximos passos.", c:"Os números são calculados a partir dos cadastros. Clique em qualquer indicador ou alerta para abrir o detalhe.", obj:"Saber em poucos segundos o que precisa da sua atenção hoje."},
  dashdiag:{t:"Painel de diagnósticos", o:"Visão consolidada dos diagnósticos, campanhas e da conformidade dos clientes.", c:"Filtre pelo cliente no topo da tela. Cada bloco leva à campanha, ao resultado ou ao plano de ação correspondente.", obj:"Acompanhar a adesão às pesquisas e os riscos que pedem ação."},
  analytics:{t:"Indicadores", o:"Indicadores de negócio e de pessoas, com comparação entre clientes (benchmark).", c:"Escolha o período e o cliente; os gráficos se atualizam com os dados gravados na base.", obj:"Medir resultados e apoiar decisões com dados."},
  clientes:{t:"Carteira de clientes", o:"A lista de todas as empresas atendidas, com saúde da conta, contratos, serviços e coletas ativas.", c:"Use “Visão geral” para comparar todos os clientes numa tabela ou “Cartões” para navegar. Clique em um cliente para abrir a página completa dele.", obj:"Ter a carteira inteira numa tela e identificar quem precisa de atenção."},
  andamento:{t:"Clientes — Andamento dos serviços", o:"Visão geral dos diagnósticos, campanhas, ciclos de avaliação 180°/360°, contratos e entregas em andamento em cada empresa cliente.", c:"Selecione uma empresa no filtro interno da página (ou clique em um cartão) para acompanhar datas, prazos, progresso e abrir cada item diretamente.", obj:"Acompanhar o andamento real de todos os serviços em cada cliente em um só lugar."},
  cliente:{t:"Cliente (visão 360°)", o:"Tudo sobre um cliente numa única página: dados, serviços contratados, pessoas, contratos, projetos, diagnósticos, avaliações e histórico.", c:"Use os atalhos do topo para ir direto a uma seção; abra ou feche as seções clicando no título. Use o seletor acima do cartão para trocar de cliente ou clique em Visão da carteira.", obj:"Atender o cliente sem precisar navegar por várias telas."},
  crm:{t:"CRM e funil", o:"As oportunidades comerciais organizadas por etapa do funil.", c:"Crie oportunidades, arraste entre as etapas e registre interações. Ao ganhar, gere a proposta e o contrato.", obj:"Prever receita e não perder nenhuma negociação."},
  catalogo:{t:"Serviços da consultoria", o:"O catálogo de serviços que a consultoria vende, com preço, escopo e entregáveis.", c:"Cadastre cada serviço uma vez; ele passa a ser usado em propostas, contratos e projetos.", obj:"Padronizar a oferta e a precificação."},
  servico:{t:"Serviço", o:"O detalhe de um serviço do catálogo: escopo, etapas, preço e entregáveis.", c:"Edite as informações e as etapas; contratos e projetos novos usam esta versão.", obj:"Garantir que o serviço seja entregue sempre do mesmo jeito."},
  contratos:{t:"Contratos", o:"Todos os contratos da consultoria, com vigência, valores e serviços contratados.", c:"Crie o contrato escolhendo cliente e serviços. Contratos a vencer aparecem em destaque. Atividades de clientes sem contrato são sinalizadas.", obj:"Controlar o que foi vendido e o que está vigente."},
  contrato:{t:"Contrato", o:"O detalhe de um contrato: serviços, parcelas, horas, assinaturas e aditivos.", c:"Registre parcelas, aditivos e assinaturas. Os serviços daqui aparecem no perfil do cliente.", obj:"Ter o histórico completo e auditável do contrato."},
  financeiro:{t:"Financeiro", o:"Receitas, parcelas a receber e indicadores financeiros da consultoria.", c:"As parcelas vêm dos contratos; marque como pagas ao receber.", obj:"Acompanhar o caixa e a inadimplência."},
  projetos:{t:"Projetos", o:"Os projetos em andamento organizados por fase, num quadro kanban.", c:"Crie um projeto ligado a um cliente e contrato. Arraste os cartões para mudar a fase; abra o projeto para tarefas, atas, horas e entregáveis.", obj:"Garantir prazo e qualidade na entrega de cada projeto."},
  projeto:{t:"Projeto", o:"O detalhe de um projeto: tarefas, atas, horas, riscos e entregáveis.", c:"Atualize o avanço, registre reuniões e entregáveis para aprovação do cliente.", obj:"Conduzir a entrega com transparência para o cliente."},
  agenda:{t:"Agenda e horas", o:"Os compromissos da consultoria e o apontamento de horas por projeto.", c:"Cadastre eventos e aponte horas; as horas consomem o banco do contrato.", obj:"Controlar o tempo investido e a rentabilidade."},
  biblioteca:{t:"Diagnósticos", o:"Todos os diagnósticos e avaliações da consultoria em um só lugar.", c:"Use o Dashboard para ver resultados por empresa ou profissional, envie para empresas/departamentos/pessoas, ou crie um novo diagnóstico do zero, por modelos ou pelo Assistente passo a passo.", obj:"Criar, enviar e acompanhar diagnósticos com rapidez."},
  formularios:{t:"Novo diagnóstico", o:"A biblioteca de questionários (diagnósticos) da consultoria.", c:"Crie do zero, use um modelo, importe um arquivo ou use o assistente passo a passo. Publique para poder aplicar.", obj:"Ter instrumentos prontos e versionados para aplicar nos clientes."},
  assistente:{t:"Assistente passo a passo", o:"Um roteiro guiado para criar um diagnóstico sem experiência prévia.", c:"Responda cada etapa (objetivo, público, dimensões, perguntas) e o questionário é montado para você revisar.", obj:"Criar diagnósticos de qualidade com rapidez."},
  importar:{t:"Importar diagnóstico", o:"Importação de questionários a partir de arquivos (Word, Markdown, CSV ou JSON).", c:"Envie o arquivo, confira a pré-visualização e confirme. O questionário é gravado na base de dados.", obj:"Aproveitar questionários que você já tem."},
  builder:{t:"Editor do questionário", o:"Onde se monta o questionário: seções, perguntas, escalas e configurações.", c:"Adicione seções e perguntas, ajuste pesos e publique uma versão. Versões publicadas não mudam.", obj:"Construir um instrumento confiável e rastreável."},
  form:{t:"Questionário", o:"Os detalhes de um questionário: estrutura, versões, link público e respostas.", c:"Edite, publique, gere o link público e acompanhe as respostas.", obj:"Gerenciar o instrumento do começo ao fim."},
  regras:{t:"Regras do questionário", o:"Regras condicionais: pular perguntas, pontuar ou encerrar conforme a resposta.", c:"Escolha a pergunta de origem, a condição e a ação. Teste antes de publicar.", obj:"Deixar o questionário inteligente e mais curto para quem responde."},
  testes:{t:"Testes do questionário", o:"Cenários de teste das regras e da pontuação.", c:"Cadastre respostas de exemplo e o resultado esperado; rode os testes antes de publicar.", obj:"Evitar erros de cálculo nos resultados."},
  simulador:{t:"Simulador", o:"Uma simulação completa do questionário como o respondente verá.", c:"Responda como teste; nada é contado como resposta real.", obj:"Validar a experiência e o resultado antes de aplicar."},
  versoes:{t:"Versões", o:"O histórico de versões publicadas de cada questionário.", c:"Compare versões e veja quem publicou e quando. Respostas ficam ligadas à versão usada.", obj:"Garantir rastreabilidade e comparabilidade."},
  campanhas:{t:"Campanhas de coleta", o:"As aplicações de um questionário para um público, com prazo e acompanhamento da adesão.", c:"Crie a campanha (com ou sem cliente), ative e use “Enviar convites” para mandar o link por e-mail, WhatsApp ou QR Code.", obj:"Coletar respostas com boa adesão e anonimato garantido."},
  camp:{t:"Campanha", o:"O acompanhamento de uma campanha: adesão, convites e resultados.", c:"Ative a campanha, envie os convites e acompanhe as respostas. Feche ao final do prazo.", obj:"Chegar ao volume de respostas esperado no prazo."},
  r:{t:"Responder pesquisa", o:"A tela em que a pessoa responde o questionário.", c:"Responda cada pergunta e avance; é possível voltar antes de enviar.", obj:"Registrar a sua percepção com segurança e sigilo."},
  resultados:{t:"Central de resultados", o:"Os resultados de todos os diagnósticos e pesquisas aplicados.", c:"Escolha o diagnóstico ou campanha para ver índices, dimensões, lacunas e comparações.", obj:"Transformar respostas em decisões e planos de ação."},
  res:{t:"Resultado", o:"O resultado detalhado de uma aplicação ou campanha.", c:"Navegue pelos indicadores e dimensões; exporte ou gere relatório para o cliente.", obj:"Entender o cenário e priorizar ações."},
  respub:{t:"Resultado do link público", o:"As respostas recebidas pelo link público de um questionário.", c:"Veja as respostas consolidadas e individuais (quando não anônimas).", obj:"Analisar o que foi coletado pelo link."},
  relatorios:{t:"Relatórios", o:"Relatórios e exportações prontas para entregar aos clientes.", c:"Escolha o modelo e o recorte, gere o relatório e exporte. Cada relatório fica gravado com sua versão.", obj:"Entregar devolutivas profissionais com rapidez."},
  diagnosticos:{t:"Diagnósticos aplicados", o:"As aplicações do diagnóstico organizacional SINAPSE nos clientes.", c:"Aplique em reunião ou envie o link; abra uma aplicação para ver o resultado completo.", obj:"Medir a maturidade da organização e acompanhar a evolução."},
  diag:{t:"Resultado do diagnóstico", o:"O relatório de uma aplicação do diagnóstico: índice, dimensões, lacunas e recomendações.", c:"Leia as dimensões mais fracas e use as recomendações para montar a proposta ou o plano.", obj:"Apoiar a devolutiva e o próximo passo com o cliente."},
  aplicar:{t:"Aplicar diagnóstico", o:"O preenchimento do diagnóstico junto com o cliente.", c:"Responda cada pergunta; ao concluir o resultado é calculado e gravado.", obj:"Registrar o diagnóstico de forma estruturada."},
  avaliacoes:{t:"Avaliação 180°/360°", o:"Os ciclos de avaliação de desempenho dos clientes.", c:"Crie o ciclo, escolha participantes e pesos, ative e envie convites. Depois calibre e libere os resultados.", obj:"Avaliar pessoas de forma justa e gerar desenvolvimento."},
  ciclo:{t:"Ciclo de avaliação", o:"O acompanhamento de um ciclo: quem já respondeu, resultados, calibragem e devolutivas.", c:"Use “Enviar convites” ou “Registrar avaliação”. Na calibragem, ajuste nota e potencial com justificativa — o 9 Box se atualiza sozinho.", obj:"Concluir o ciclo com resultados calibrados e devolutivas."},
  aval:{t:"Resultado individual", o:"O resultado da avaliação de uma pessoa por dimensão e perspectiva.", c:"Compare autoavaliação, gestor e demais perspectivas; registre a devolutiva.", obj:"Orientar a conversa de desenvolvimento."},
  ninebox:{t:"Matriz 9 Box", o:"A distribuição das pessoas por desempenho e potencial.", c:"As posições são calculadas pelo resultado da avaliação e atualizadas a cada calibragem. Clique na pessoa para ver detalhes.", obj:"Apoiar decisões de sucessão, desenvolvimento e retenção."},
  disc:{t:"DISC", o:"Os perfis comportamentais DISC das pessoas e das equipes.", c:"Aplique o questionário e veja o perfil individual e o mapa da equipe.", obj:"Melhorar comunicação, liderança e composição de times."},
  competencias:{t:"Competências e cargos", o:"As competências, os cargos e as faixas salariais dos clientes.", c:"Cadastre competências e ligue aos cargos com o nível esperado.", obj:"Ter uma base clara para avaliar, contratar e remunerar."},
  td:{t:"T&D e PDI", o:"Treinamentos e planos de desenvolvimento individual (PDI).", c:"Registre treinamentos, presença e eficácia; crie PDIs com ações e prazos.", obj:"Fechar lacunas de competência com ações acompanhadas."},
  trilhas:{t:"Trilhas e avaliações", o:"Trilhas de desenvolvimento com etapas (questionários, treinamentos) para as pessoas.", c:"Monte a trilha, inscreva participantes e acompanhe o progresso de cada etapa.", obj:"Conduzir o desenvolvimento de forma estruturada."},
  trilha:{t:"Trilha", o:"O detalhe de uma trilha: etapas, participantes e progresso.", c:"Adicione etapas, inscreva pessoas e acompanhe quem concluiu.", obj:"Garantir que cada pessoa complete a jornada."},
  nr01:{t:"NR-01 e clima", o:"O gerenciamento de riscos psicossociais (NR-01) e as pesquisas de clima.", c:"Aplique a pesquisa, veja o inventário de riscos por grupo e gere o plano de ação e o relatório.", obj:"Cumprir a NR-01 e cuidar da saúde das pessoas."},
  conformidade:{t:"Controles de conformidade", o:"Os controles exigidos (LGPD, NR-01 e outros), com status, validade e evidências.", c:"Anexe evidências e mantenha a validade em dia; controles vencidos geram alertas.", obj:"Estar sempre pronto para auditorias e fiscalizações."},
  planos:{t:"Planos de ação", o:"As ações geradas pelos diagnósticos, avaliações e controles.", c:"Defina responsável, prazo e critério de conclusão; atualize o progresso. Atrasos são escalonados.", obj:"Garantir que os resultados virem mudanças reais."},
  notificacoes:{t:"Notificações", o:"As regras e o histórico de avisos automáticos (prazos, atrasos, lembretes).", c:"Configure quando e para quem avisar; veja os avisos enviados.", obj:"Ninguém esquecer um prazo importante."},
  ia:{t:"Copiloto IA", o:"Um assistente de inteligência artificial com o contexto da sua consultoria.", c:"Escolha um modelo de pedido ou escreva a pergunta; revise a resposta antes de usar com o cliente.", obj:"Ganhar tempo em análises, textos e devolutivas."},
  minhas:{t:"Minhas pesquisas", o:"As pesquisas e avaliações abertas para você responder.", c:"Clique em “Responder” em cada cartão. Avaliações de liderados aparecem para o gestor direto.", obj:"Participar dentro do prazo, com sigilo garantido."},
  portal:{t:"Portal do cliente", o:"O espaço do RH do cliente: projetos, entregáveis, resultados e documentos.", c:"Acompanhe o andamento, aprove entregáveis e consulte relatórios liberados.", obj:"Dar transparência e agilidade ao relacionamento com a consultoria."},
  admin:{t:"Usuários e LGPD", o:"A gestão de usuários da consultoria, consentimentos e direitos dos titulares (LGPD).", c:"Convide usuários com o perfil adequado e trate solicitações de titulares.", obj:"Controlar acessos e cumprir a LGPD."},
  plataforma:{t:"Usuários da plataforma", o:"A administração global de usuários e empresas (somente administrador da plataforma).", c:"Crie, edite ou desative usuários em qualquer empresa e troque de empresa para dar suporte.", obj:"Administrar a plataforma inteira com segurança."},
  permissoes:{t:"Perfis e permissões", o:"O que cada perfil (dono, consultor, analista, gestor, respondente, RH cliente) pode fazer.", c:"Marque ou desmarque as permissões por perfil; vale para todos os usuários daquele perfil.", obj:"Dar a cada pessoa só o acesso necessário."},
  governanca:{t:"Governança e políticas", o:"As políticas da consultoria: anonimato, retenção de dados, revisão humana e bloqueios.", c:"Ative ou desative cada política; as regras passam a valer na hora.", obj:"Garantir uso ético e seguro dos dados."},
  auditoria:{t:"Auditoria", o:"O registro de tudo o que foi feito na plataforma, por quem e quando.", c:"Filtre por pessoa, ação ou período e exporte quando precisar.", obj:"Ter rastreabilidade completa para auditorias."},
  banco:{t:"Base de dados", o:"O status da conexão com a base de dados e a conferência do que está gravado (exclusivo do administrador global).", c:"Veja quando foi a última gravação e quantos registros há em cada tabela. Todas as informações ficam na base de dados, nada fica no navegador.", obj:"Ter certeza de que os dados estão seguros e atualizados."},
  "perfil-consultoria":{t:"Perfil da consultoria", o:"Os dados completos da sua empresa de consultoria: cadastro fiscal, endereço, identidade da marca, contatos e equipe de consultores.", c:"Preencha ou consulte automaticamente o CNPJ e o CEP, envie logo e banner, defina cores e tom de voz e acompanhe os consultores vinculados.", obj:"Manter a identidade e os dados da consultoria sempre atualizados em propostas, contratos e relatórios."},
  ajuda:{t:"Me ajude", o:"A central de ajuda com tours guiados de cada funcionalidade.", c:"Busque o que você quer fazer e siga o passo a passo na própria tela.", obj:"Aprender a usar a plataforma no seu ritmo."},
  mais:{t:"Todos os módulos", o:"A lista completa de módulos da plataforma.", c:"Clique em um módulo para abri-lo.", obj:"Encontrar rapidamente qualquer funcionalidade."}
};
const guiaChave = r => { const b = (r||"").split("-")[0]; return GUIAS[b] ? b : (GUIAS[r] ? r : ""); };
const guiasFechadas = () => Object.assign({}, typeof DB!=="undefined" && DB.uiPrefs && DB.uiPrefs.guias || {});
let GUIAS_MEM = {};   // modo demonstração (sem login): vale só enquanto a página estiver aberta
function guiaFechada(k){ return !!(guiasFechadas()[k] || GUIAS_MEM[k]); }
function guiaMarcar(k, fechada){
  const g = guiasFechadas(); if (fechada) g[k] = 1; else delete g[k];
  if (fechada) GUIAS_MEM[k] = 1; else delete GUIAS_MEM[k];
  if (typeof DB!=="undefined" && DB.savePrefs) DB.savePrefs({guias:g});
}
function guiaHtml(k, comX){
  const g = GUIAS[k]; if (!g) return "";
  return `<div class="nx-guia" role="note" aria-label="Sobre esta página">
    <span class="nx-guia-ic" aria-hidden="true">💡</span>
    <div style="flex:1;min-width:0"><b class="nx-guia-t">Sobre esta página: ${esc(g.t)}</b>
      <p><b>O que é:</b> ${esc(g.o)}</p><p><b>Como funciona:</b> ${esc(g.c)}</p><p><b>Objetivo:</b> ${esc(g.obj)}</p>
      ${comX?'<p class="nx-guia-pe">Ao fechar, esta orientação continua disponível em <b>Me ajude</b>.</p>':""}</div>
    ${comX?`<button type="button" class="nx-guia-x" data-act="guia-fechar" data-k="${k}" aria-label="Fechar orientação" title="Fechar">✕</button>`:""}</div>`;
}
(function(){
  const st = document.createElement("style");
  st.textContent = `
.nx-guia{display:flex;gap:12px;align-items:flex-start;background:#fffbea;border:2px dashed #f0c03a;border-radius:14px;padding:14px 16px;margin:0 0 18px;color:#5b4708;font-size:14px;line-height:1.5}
.nx-guia p{margin:3px 0 0}
.nx-guia-t{display:block;font-size:15px;color:#3f3205}
.nx-guia-ic{font-size:20px;line-height:1.2}
.nx-guia-pe{font-size:12px;opacity:.75;margin-top:6px!important}
.nx-guia-x{border:0;background:transparent;color:#5b4708;font-size:16px;line-height:1;cursor:pointer;padding:6px 8px;border-radius:8px}
.nx-guia-x:hover{background:rgba(240,192,58,.25)}
html.dark .nx-guia{background:rgba(250,204,21,.08);border-color:#a8841c;color:#f5e6b3}
html.dark .nx-guia-t{color:#fdf1c4}
html.dark .nx-guia-x{color:#f5e6b3}`;
  document.head.appendChild(st);
})();
function guiaInserir(){
  if (document.body.classList.contains("authmode") || document.body.classList.contains("pubmode")) return;
  const v = $("#view"); if (!v || v.querySelector(".nx-guia")) return;
  const k = guiaChave(rota()); if (!k || guiaFechada(k)) return;
  const col = v.querySelector(".ux-360 > div:last-child");
  if (col){ const back = col.querySelector(".ux-pageback"); (back || col).insertAdjacentHTML(back ? "afterend" : "afterbegin", guiaHtml(k, true)); return; }
  const ap = [...v.querySelectorAll(":scope > .ux-syncwarn, :scope > .ux-tabs, :scope > .ux-pageback")].pop();
  if (ap) ap.insertAdjacentHTML("afterend", guiaHtml(k, true)); else v.insertAdjacentHTML("afterbegin", guiaHtml(k, true));
}
{ const _r = render; render = function(keep){ _r(keep); try { guiaInserir(); } catch(e){ console.error(e); } }; }

/* "Me ajude" contextual: orientação da página aberta + tours relacionados */
function ajudaContexto(){
  const r = rota(), k = guiaChave(r), base = r.split("-")[0];
  const tours = (typeof TOURS!=="undefined" ? TOURS : []).filter(t => (!t.admin || (typeof ehAdminGlobal==="function" && ehAdminGlobal())) && t.passos.some(p => p.r===base || p.r===k));
  const F = typeof toursFeitos==="function" ? toursFeitos() : {};
  const html = uxCabecalho("Me ajude", GUIAS[k] ? "Você está em: " + esc(GUIAS[k].t) : "Ajuda da plataforma")
   + `<div style="margin-top:14px">${k ? guiaHtml(k, false) : '<p class="small muted">Ainda não há orientação específica para esta tela.</p>'}</div>`
   + (k && guiaFechada(k) ? `<button class="btn sm" data-act="guia-reabrir" data-k="${k}">${ico("search")} Mostrar a orientação no topo desta página</button>` : "")
   + `<h3 style="margin:18px 0 8px">Passo a passo guiado ${tours.length?"para esta página":""}</h3>`
   + (tours.length ? tours.map(t => `<button class="card aj-card" data-act="tour" data-id="${t.id}" style="width:100%;margin-bottom:8px"><span class="aj-ico">${ico(t.i,18)}</span><div style="flex:1;min-width:0;text-align:left"><b>${esc(t.t)}</b><p class="xs muted" style="margin-top:4px">${esc(t.d)}</p><div class="xs" style="margin-top:6px">${t.passos.length} passos${F[t.id]?' · <span style="color:var(--ok)">concluído</span>':""}</div></div></button>`).join("")
      : '<p class="small muted">Não há tour específico para esta tela. Veja todos na central de ajuda.</p>')
   + `<div class="row" style="margin-top:14px"><button class="btn" data-act="ux-go" data-r="ajuda">${ico("spark")} Abrir a central de ajuda</button></div>`;
  uxDrawer(html, true);
}
Object.assign(HANDLERS, {
  "guia-fechar": el => { guiaMarcar(el.dataset.k, true); const c = el.closest(".nx-guia"); if (c) c.remove(); toast("Orientação fechada — ela continua disponível em Me ajude"); },
  "guia-reabrir": el => { guiaMarcar(el.dataset.k, false); closeModal(); render(true); },
  ajuda: () => { if (typeof openDD!=="undefined") openDD = null; if (rota()==="ajuda") { render(true); return; } ajudaContexto(); }
});
/* o item "Me ajude" do menu lateral também abre a ajuda da página atual */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('#sidebar a[href="#ajuda"]');
  if (!a || rota()==="ajuda") return;
  e.preventDefault(); e.stopImmediatePropagation(); ajudaContexto();
}, true);
