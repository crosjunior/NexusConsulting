/* ============ CONTEÚDO DO DIAGNÓSTICO (Conexão Ágil) ============ */
const ESCALA = [
  {v:1,t:"Não existe",d:"Prática ausente ou desconhecida"},
  {v:2,t:"Iniciando",d:"Ações pontuais, sem padrão"},
  {v:3,t:"Parcial",d:"Existe, mas sem consistência"},
  {v:4,t:"Consolidado",d:"Prática estruturada e recorrente"},
  {v:5,t:"Referência",d:"Prática madura, medida e evoluída"}
];

const NIVEIS = [
  {id:"inicial",nome:"Nível Inicial",min:0,max:39.99,cor:"var(--crit)",
   resumo:"T&D reativo e operacional. As ações nascem de pedidos isolados, com pouca conexão à estratégia e quase nenhuma medição de impacto.",
   foco:"Construir fundamentos: LNT formal, plano anual mínimo, indicadores básicos de reação e participação."},
  {id:"desenvolvimento",nome:"Em Desenvolvimento",min:40,max:64.99,cor:"var(--warn)",
   resumo:"Há processos e programas estruturados em parte da área, mas a execução ainda depende de pessoas-chave e os dados pouco orientam decisões.",
   foco:"Padronizar e conectar: portfólio priorizado, POPs, LMS integrado e primeiras medições de transferência (Kirkpatrick 3)."},
  {id:"avancado",nome:"Nível Avançado",min:65,max:84.99,cor:"var(--accent-2)",
   resumo:"T&D atua como parceiro do negócio: metas conectadas a KPIs, metodologias ativas e uso consistente de dados de aprendizagem.",
   foco:"Escalar impacto: correlação com resultados, personalização com IA, comunidades e sponsors ativos."},
  {id:"excelencia",nome:"Nível de Excelência",min:85,max:100,cor:"var(--ok)",
   resumo:"Aprendizagem é parte da estratégia e da cultura. A área antecipa competências futuras e demonstra valor mensurável (ROI, impacto em KPIs).",
   foco:"Sustentar e inovar: learning organization, analytics preditivo e influência nas decisões estratégicas."}
];
const nivelDe = p => p<40?NIVEIS[0]:p<65?NIVEIS[1]:p<85?NIVEIS[2]:NIVEIS[3];
const statusDe = p => p<50?"Baixo":p<75?"Médio":"Alto";
const faixaPergunta = n => n<=2?"baixa":n<=3?"media":"alta";

/* Recursos (ferramentas internas do app + serviços Conexão Ágil) */
const RECURSOS = {
  planejador:{nome:"Planejador de Treinamentos",rota:"ferramentas-planejador",d:"Conecte treinamentos a objetivos de negócio"},
  kpis:{nome:"Planejador · OKRs e KPIs",rota:"ferramentas-planejador",d:"Baseline, meta e Kirkpatrick por treinamento"},
  lnt:{nome:"Planejador · LNT",rota:"ferramentas-planejador",d:"Estruture o levantamento de necessidades"},
  design:{nome:"Planejador · Design Instrucional",rota:"ferramentas-planejador",d:"Padronize o desenho de cada programa"},
  bloom:{nome:"Planejador · Taxonomia de Bloom",rota:"ferramentas-planejador",d:"Escreva objetivos de aprendizagem observáveis"},
  dash:{nome:"Painel do Planejador",rota:"ferramentas-planejador",d:"Investimento, horas, status e prioridades"},
  calendario:{nome:"Calendário T&D 2026",rota:"ferramentas-calendario",d:"Campanhas, datas e eventos do ano"},
  glossario:{nome:"Glossário de T&D",rota:"ferramentas-glossario",d:"Termos e conceitos essenciais"},
  academy:{nome:"T&D Academy",rota:"ferramentas-academy",d:"Guias práticos de métodos e frameworks"},
  catalogo:{nome:"Catálogo de Soluções",rota:"ferramentas-catalogo",d:"Categorias de software para T&D"},
  trilhas:{nome:"Treinamentos Conexão Ágil",rota:"treinamentos",d:"Formações e workshops recomendados"}
};

const PILARES = [
{id:"estrategia",nome:"Estratégia & Governança",curto:"Estratégia",ic:"compass",
 desc:"Alinhamento de T&D às prioridades do negócio, portfólio priorizado e governança com metas claras.",
 acoes:{Baixo:"Comece pelo alinhamento: entreviste a liderança, escolha as 3 prioridades do ano e ligue ao menos um programa de T&D a cada uma. Um piloto conectado a uma meta crítica vale mais que um catálogo extenso.",
        Médio:"Institua governança: comitê de T&D com sponsors, critérios de priorização do portfólio e revisão trimestral do alinhamento (QBR de aprendizagem).",
        Alto:"Atue como parceiro estratégico: participe do planejamento corporativo, mapeie competências futuras por cenário e conecte o portfólio ao plano de 3 anos."},
 mat:["Treinamentos surgem por demanda avulsa; não há plano anual.","Existe plano anual, mas o vínculo com a estratégia é declarativo.","Portfólio priorizado por critérios de negócio e revisado com sponsors.","T&D participa das decisões estratégicas e antecipa competências."],
 treino:["okr","estrategia-agil"],
 perguntas:[
 {id:"est_q1",t:"Os objetivos e iniciativas de T&D derivam das prioridades e do planejamento estratégico da empresa.",
  ferr:["planejador","kpis"],
  rec:{baixa:{r:"Ancore T&D na estratégia: descubra as 3 metas mais críticas do ano e vincule ao menos uma iniciativa a cada uma.",p:["Converse com a diretoria e registre as metas do ano em uma página","Para cada meta, identifique a competência que mais limita o resultado","Publique um one-pager \"meta → competência → programa\" e valide com os gestores"],m:["% de programas vinculados a uma meta","Nº de metas cobertas por T&D"]},
       media:{r:"O vínculo existe; agora dê dono a ele. Cada programa estratégico precisa de um sponsor executivo e de revisão periódica.",p:["Nomeie um sponsor por programa estratégico","Agende check-ins trimestrais com os stakeholders","Use um scorecard único de T&D nas reuniões de resultado"],m:["% de programas com sponsor ativo","Frequência das revisões estratégicas"]},
       alta:{r:"Passe a antecipar: leve T&D para a mesa onde a estratégia é desenhada e prepare competências antes que a demanda apareça.",p:["Garanta assento de T&D no ciclo de planejamento estratégico","Construa cenários de competências futuras (ex.: IA, novos mercados)","Proponha programas preparatórios ligados a apostas de 2-3 anos"],m:["Iniciativas de T&D originadas de cenários","Tempo entre decisão estratégica e programa disponível"]}}},
 {id:"est_q2",t:"Há um portfólio de trilhas e programas com critérios claros de priorização e revisão periódica.",
  ferr:["planejador","dash"],
  rec:{baixa:{r:"Liste tudo o que T&D entrega hoje e aplique um critério simples de prioridade (impacto × urgência).",p:["Inventarie programas, público, custo e responsável","Classifique cada item numa matriz impacto × esforço","Descontinue ou funda o que tem baixo impacto"],m:["Nº de programas ativos vs. priorizados","% do orçamento em itens de alto impacto"]},
       media:{r:"Formalize o portfólio: critérios escritos, ciclo de revisão e regra para entrada de novos pedidos.",p:["Documente critérios (alinhamento, público, risco, custo)","Crie um funil de entrada de demandas com triagem","Revise o portfólio a cada semestre com os sponsors"],m:["Lead time de triagem de demandas","% de demandas recusadas com justificativa"]},
       alta:{r:"Gerencie o portfólio como investimento, com análise de retorno e rebalanceamento contínuo.",p:["Atribua tese de valor e KPI-alvo a cada trilha","Rebalanceie com base em resultado, não em tradição","Compartilhe o portfólio como um roadmap visível ao negócio"],m:["Retorno estimado por trilha","Taxa de renovação do portfólio"]}}},
 {id:"est_q3",t:"O plano anual de T&D define metas, indicadores e resultados esperados para a área.",
  ferr:["kpis","dash"],
  rec:{baixa:{r:"Escreva o plano anual com poucas metas e indicadores simples. Melhor 3 metas acompanhadas do que 20 esquecidas.",p:["Defina 2-3 objetivos da área para o ano","Associe a cada um um indicador e uma meta numérica","Acompanhe mensalmente em um painel simples"],m:["Metas com indicador definido","% de metas acompanhadas no mês"]},
       media:{r:"Converta o plano em OKRs: objetivos inspiradores, resultados-chave mensuráveis e check-ins regulares.",p:["Reescreva as metas como Objetivos + 3 KRs","Faça check-in quinzenal de confiança nos KRs","Encerre o ciclo com retrospectiva e aprendizados"],m:["% de atingimento médio dos KRs","Cadência de check-ins cumprida"]},
       alta:{r:"Integre os OKRs de T&D aos OKRs corporativos e trate o plano como contrato de valor com o negócio.",p:["Desdobre KRs de T&D a partir dos KRs das áreas","Inclua indicadores de impacto (nível 4) no plano","Apresente resultados em fórum executivo trimestral"],m:["KRs de T&D ligados a KRs corporativos","Indicadores de impacto reportados"]}}}
 ]},
{id:"processos",nome:"Processos de T&D",curto:"Processos",ic:"cog",
 desc:"Levantamento de necessidades, fluxos padronizados de desenho e execução, e critérios de modalidade.",
 acoes:{Baixo:"Estruture o básico: um LNT formal com evidências, um POP para desenhar e executar treinamentos e critérios mínimos para escolher a modalidade.",
        Médio:"Padronize e conecte: automatize etapas repetitivas, alimente o LNT com dados de desempenho e rode ciclos de melhoria com base em feedback estruturado.",
        Alto:"Inove no processo: design instrucional ágil (SAM, sprints), personalização em escala e aprendizagem integrada ao fluxo de trabalho."},
 mat:["Demandas chegam por e-mail e são atendidas por ordem de chegada.","Há LNT anual, mas o desenho de cada curso varia por pessoa.","LNT com dados, POPs e critérios de modalidade aplicados.","Processo ágil, orientado a dados e melhorado continuamente."],
 treino:["scrum-lego","processos"],
 perguntas:[
 {id:"proc_q1",t:"O Levantamento de Necessidades (LNT/TNA) é formal, envolve stakeholders e usa dados para priorizar demandas.",
  ferr:["lnt","planejador"],
  rec:{baixa:{r:"Troque o \"pedido de curso\" por um diagnóstico: qual lacuna, qual evidência, qual impacto esperado.",p:["Adote um formulário padrão de LNT com gap e evidências","Entreviste gestores das áreas com mais demanda","Priorize as necessidades por impacto e urgência"],m:["% de demandas com evidência registrada","Nº de áreas consultadas no LNT"]},
       media:{r:"Leve dados para o LNT: avaliação de desempenho, indicadores operacionais e pesquisas reduzem o achismo.",p:["Cruze o LNT com resultados da avaliação de desempenho","Use indicadores de qualidade, vendas ou segurança como evidência","Valide a priorização final com os sponsors"],m:["Fontes de dados usadas no LNT","Aderência das necessidades priorizadas à estratégia"]},
       alta:{r:"Torne o LNT contínuo e preditivo, capturando lacunas à medida que surgem.",p:["Monitore sinais de lacuna em tempo real (KPIs, tickets, erros)","Use people analytics para antecipar demandas","Feche o ciclo informando ao solicitante o que foi decidido"],m:["Tempo entre lacuna detectada e solução","% de necessidades antecipadas"]}}},
 {id:"proc_q2",t:"Desenho, validação, execução e atualização dos treinamentos seguem fluxos padronizados (POPs).",
  ferr:["design","planejador"],
  rec:{baixa:{r:"Documente o caminho de um treinamento do pedido à entrega em um POP de uma página.",p:["Mapeie as etapas atuais e os responsáveis","Crie checklists para desenho e para execução","Defina quem valida o conteúdo antes da entrega"],m:["% de treinamentos que seguem o POP","Retrabalho por programa"]},
       media:{r:"Padronize modelos e reduza o tempo de produção com templates e automação.",p:["Crie templates de roteiro, slides e avaliação","Automatize inscrição, lembretes e certificados","Defina ciclo de revisão de conteúdos (ex.: anual)"],m:["Lead time de produção","% de conteúdos revisados no prazo"]},
       alta:{r:"Adote design instrucional ágil: protótipos rápidos, testes com usuários e iterações curtas.",p:["Use SAM ou sprints de 2 semanas para novos programas","Teste protótipos com um grupo piloto","Meça e ajuste após cada turma"],m:["Tempo até o primeiro piloto","Melhoria de NPS entre versões"]}}},
 {id:"proc_q3",t:"Há critérios formais para escolher a modalidade (presencial, híbrido, online) conforme criticidade, complexidade e prática exigida.",
  ferr:["glossario","design"],
  rec:{baixa:{r:"Crie uma matriz simples de decisão de modalidade para parar de escolher por hábito ou por agenda.",p:["Liste critérios: criticidade, prática, escala, custo","Defina a modalidade padrão para cada combinação","Aplique a matriz nos próximos 5 programas"],m:["% de programas com modalidade justificada","Custo por participante por modalidade"]},
       media:{r:"Combine modalidades com intenção (blended), usando o presencial para prática e o online para conceito.",p:["Desenhe jornadas híbridas com pré e pós-trabalho","Reserve o encontro síncrono para prática e feedback","Acompanhe conclusão das etapas assíncronas"],m:["Conclusão das etapas online","Tempo presencial economizado"]},
       alta:{r:"Personalize a modalidade por perfil de aprendiz e contexto de trabalho.",p:["Ofereça trilhas com caminhos alternativos","Use dados de desempenho para recomendar formatos","Leve microconteúdos ao ponto de necessidade"],m:["Engajamento por formato","Aplicação no trabalho por formato"]}}}
 ]},
{id:"conteudo",nome:"Conteúdo & Metodologias",curto:"Conteúdo",ic:"book",
 desc:"Objetivos de aprendizagem claros, metodologias ativas e qualidade de instrutores e multiplicadores.",
 acoes:{Baixo:"Defina a base: todo programa com objetivos observáveis (Bloom), metodologia escolhida pelo objetivo e capacitação inicial dos instrutores internos.",
        Médio:"Diversifique e qualifique: metodologias ativas (casos, PBL, simulações, gamificação), programa estruturado de Train the Trainer e padrões de qualidade de conteúdo.",
        Alto:"Inove pedagogicamente: experimente IA, simulações imersivas, comunidades de prática de instrutores e um laboratório de aprendizagem."},
 mat:["Aulas expositivas, conteúdo genérico e objetivos vagos.","Algumas metodologias ativas, dependentes do instrutor.","Objetivos por competência, metodologias ativas e TtT estruturado.","Inovação pedagógica contínua e medida."],
 treino:["formacao-instrutores","scrum-lego"],
 perguntas:[
 {id:"cont_q1",t:"Os treinamentos usam metodologias ativas adequadas aos objetivos (gamificação, estudos de caso, PBL, simulações).",
  ferr:["academy","design"],
  rec:{baixa:{r:"Inclua ao menos uma atividade prática por módulo. Pessoas aprendem fazendo, não só ouvindo.",p:["Substitua 30% da exposição por exercícios ou casos","Use casos reais da empresa como matéria-prima","Colete feedback específico sobre as atividades"],m:["% de tempo em prática","NPS de aplicabilidade"]},
       media:{r:"Escolha a metodologia pelo objetivo: simulação para habilidade, caso para julgamento, PBL para resolução de problemas.",p:["Crie um guia \"objetivo → metodologia\"","Treine designers e instrutores nesse guia","Teste uma dinâmica gamificada em um programa-chave"],m:["Diversidade de metodologias no portfólio","Ganho de aprendizagem pré/pós"]},
       alta:{r:"Leve a metodologia ao estado da arte: simulações com IA, role-plays com feedback automático e experiências imersivas.",p:["Pilote role-play com IA para conversas difíceis","Use dados de desempenho na simulação","Compartilhe cases internos de inovação pedagógica"],m:["Transferência para o trabalho","Tempo até proficiência"]}}},
 {id:"cont_q2",t:"Conteúdos e metodologias partem de objetivos de aprendizagem claros e das competências a desenvolver.",
  ferr:["bloom","design"],
  rec:{baixa:{r:"Reescreva os objetivos com verbos observáveis (Bloom). \"Conhecer\" não se mede; \"aplicar\" e \"analisar\" sim.",p:["Revise objetivos dos 5 principais programas","Use verbos de ação por nível de Bloom","Alinhe avaliação a cada objetivo"],m:["% de objetivos observáveis","Aderência avaliação × objetivo"]},
       media:{r:"Ligue objetivos a uma matriz de competências, para que cada programa saiba o que desenvolve e em que nível.",p:["Construa ou atualize a matriz de competências","Mapeie cada programa às competências e níveis","Identifique lacunas e sobreposições no portfólio"],m:["Cobertura da matriz por programas","Competências sem programa"]},
       alta:{r:"Desenhe trilhas por proficiência, com avaliação de entrada e caminhos adaptativos.",p:["Defina níveis de proficiência por competência","Aplique avaliação diagnóstica de entrada","Recomende módulos conforme o resultado"],m:["Tempo economizado por aprendiz","Proficiência média por competência"]}}},
 {id:"cont_q3",t:"Instrutores e multiplicadores passam por capacitação, acompanhamento e certificação (Train the Trainer).",
  ferr:["planejador","academy"],
  rec:{baixa:{r:"Dê aos instrutores internos o mínimo: técnicas de facilitação, roteiro padrão e feedback após cada turma.",p:["Ofereça uma oficina de facilitação de 4-8 horas","Entregue um kit do instrutor por programa","Avalie o instrutor na pesquisa de reação"],m:["% de instrutores capacitados","Nota média de facilitação"]},
       media:{r:"Estruture o Train the Trainer com trilha, observação em sala e certificação.",p:["Crie trilha de formação em 3 níveis","Faça observação e devolutiva em sala","Certifique e recertifique periodicamente"],m:["Instrutores certificados","Variação de NPS entre instrutores"]},
       alta:{r:"Transforme multiplicadores em uma comunidade de prática que gera e melhora conteúdo.",p:["Promova encontros mensais de troca","Reconheça instrutores de destaque","Envolva-os na cocriação de novos programas"],m:["Engajamento da comunidade","Conteúdos cocriados"]}}}
 ]},
{id:"tecnologia",nome:"Tecnologia & Dados",curto:"Tecnologia",ic:"db",
 desc:"Plataforma de aprendizagem integrada, uso de dados de aprendizagem e aplicação de automação e IA.",
 acoes:{Baixo:"Organize a base: LMS configurado, dados de treinamento centralizados e métricas básicas (participação, conclusão, reação) visíveis.",
        Médio:"Integre e analise: conecte o LMS ao sistema de RH, monte dashboards e use os dados para ajustar programas.",
        Alto:"Lidere a transformação digital: IA para curadoria e personalização, analytics preditivo e arquitetura de dados de pessoas integrada."},
 mat:["Controle em planilhas e listas de presença.","LMS em uso, com relatórios básicos e pouca integração.","Plataforma integrada, dashboards e decisões apoiadas em dados.","IA, xAPI/LRS e analytics preditivo orientam a experiência."],
 treino:["ia-negocios","ia-td"],
 perguntas:[
 {id:"tec_q1",t:"A plataforma (LMS/LXP) integra inscrições, trilhas, avaliações e relatórios, e é usada estrategicamente.",
  ferr:["catalogo","glossario"],
  rec:{baixa:{r:"Centralize a gestão em uma plataforma, mesmo simples. Planilhas espalhadas impedem qualquer análise.",p:["Levante requisitos mínimos (trilhas, relatórios, certificados)","Configure o LMS atual ou avalie 2-3 opções","Migre o histórico dos principais programas"],m:["% de treinamentos registrados na plataforma","Tempo para gerar um relatório"]},
       media:{r:"Integre a plataforma ao ecossistema de RH (cadastro, cargos, desempenho) para automatizar e segmentar.",p:["Integre com o HRIS para cadastro automático","Crie trilhas por cargo e por momento da jornada","Disponibilize relatórios aos gestores"],m:["Integrações ativas","Uso de relatórios pelos gestores"]},
       alta:{r:"Evolua para uma experiência de aprendizagem (LXP) com recomendação, conteúdo social e dados xAPI.",p:["Adote xAPI/LRS para registrar aprendizagem fora do LMS","Habilite recomendações personalizadas","Integre aprendizagem às ferramentas de trabalho"],m:["Acessos espontâneos","% de aprendizagem registrada fora de cursos"]}}},
 {id:"tec_q2",t:"Dados de participação, reação, aprendizado e aplicação são coletados, analisados e usados para melhorar os programas.",
  ferr:["kpis","dash"],
  rec:{baixa:{r:"Padronize a coleta: mesma pesquisa de reação e mesmo indicador de conclusão para todos os programas.",p:["Crie pesquisa de reação padrão com NPS","Registre conclusão e presença de forma única","Revise os números mensalmente"],m:["% de programas com reação medida","NPS médio"]},
       media:{r:"Meça aprendizagem e aplicação, não só satisfação. Pré/pós-teste e follow-up de 60 dias mudam a conversa.",p:["Aplique pré e pós-teste nos programas-chave","Envie follow-up de aplicação a participantes e gestores","Use os achados para ajustar o desenho"],m:["Ganho de aprendizagem","% que aplicou no trabalho em 60 dias"]},
       alta:{r:"Faça analytics de aprendizagem: correlacione dados de T&D com desempenho e use-os para decisões de portfólio.",p:["Monte um data mart de aprendizagem","Cruze dados de T&D com KPIs de área","Gere alertas de risco (ex.: baixa adesão em área crítica)"],m:["Decisões de portfólio baseadas em dados","Correlações monitoradas"]}}},
 {id:"tec_q3",t:"Usamos automação e IA para curadoria, personalização, suporte ao aprendiz e análise de dados.",
  ferr:["planejador","academy"],
  rec:{baixa:{r:"Comece pelo ganho de produtividade: use IA generativa para rascunhos de roteiro, questões e resumos.",p:["Defina regras de uso seguro de IA na área","Pilote IA na criação de avaliações e roteiros","Meça horas economizadas"],m:["Horas economizadas por mês","Conteúdos produzidos com IA"]},
       media:{r:"Aplique IA na experiência do aprendiz: tutor virtual, recomendação de conteúdo e feedback automático.",p:["Pilote um assistente de dúvidas em um programa","Use IA para curadoria por cargo","Avalie a qualidade com amostras humanas"],m:["Dúvidas resolvidas sem intervenção","Satisfação com o assistente"]},
       alta:{r:"Integre IA agêntica à gestão de T&D: diagnósticos, planos e relatórios gerados e revisados continuamente.",p:["Automatize relatórios executivos de impacto","Use agentes para LNT contínuo","Governe modelos, vieses e privacidade"],m:["Ciclo de decisão (dias)","Incidentes de governança de IA"]}}}
 ]},
{id:"engajamento",nome:"Engajamento & Comunicação",curto:"Engajamento",ic:"chat",
 desc:"Endomarketing de aprendizagem, experiências marcantes na jornada do colaborador e identidade dos programas.",
 acoes:{Baixo:"Ganhe presença: calendário editorial simples, canais existentes para divulgar T&D e identidade visual consistente nas iniciativas.",
        Médio:"Amplie o alcance: comunicação segmentada, campanhas com storytelling e embaixadores de aprendizagem nas áreas.",
        Alto:"Transforme a experiência: jornadas memoráveis, T&D integrado à marca empregadora e rituais que fortalecem a cultura."},
 mat:["Divulgação por e-mail genérico, baixa adesão.","Comunicação pontual por campanha.","Calendário editorial, segmentação e embaixadores.","Programas com marca própria, rituais e comunidade engajada."],
 treino:["comunicacao","lideranca-agil"],
 perguntas:[
 {id:"eng_q1",t:"Há calendário editorial e campanhas segmentadas, usando diferentes canais para promover a aprendizagem.",
  ferr:["calendario","academy"],
  rec:{baixa:{r:"Monte um calendário editorial trimestral e use os canais que as pessoas já leem.",p:["Mapeie canais com maior alcance interno","Planeje 1 comunicação de T&D por semana","Aproveite datas do calendário 2026 como gancho"],m:["Taxa de abertura/alcance","Inscrições por campanha"]},
       media:{r:"Segmente: mensagens diferentes para líderes, operação e novos colaboradores.",p:["Defina personas de público interno","Adapte formato e canal por persona","Teste duas versões de chamada (A/B)"],m:["Conversão por segmento","Custo de aquisição de inscrição"]},
       alta:{r:"Trate a aprendizagem como produto, com lançamento, nutrição e métricas de funil.",p:["Planeje lançamentos de trilhas como campanhas","Use dados do LMS para nutrir quem não concluiu","Acompanhe o funil alcance → inscrição → conclusão"],m:["Conversão do funil","Reengajamento de inativos"]}}},
 {id:"eng_q2",t:"Onboarding e marcos da jornada do colaborador são desenhados como experiências de aprendizagem significativas.",
  ferr:["calendario","planejador"],
  rec:{baixa:{r:"Redesenhe o onboarding como jornada de 90 dias, não como um dia de palestras.",p:["Mapeie o que o novo colaborador precisa em 1, 30 e 90 dias","Defina um padrinho para cada novo colaborador","Colete feedback no dia 30"],m:["Tempo até produtividade (ramp-up)","Turnover nos primeiros 90 dias"]},
       media:{r:"Estenda a lógica aos outros marcos: promoção, primeira liderança, mudança de área.",p:["Liste os marcos críticos da jornada","Crie uma experiência curta para cada marco","Envolva o gestor como facilitador"],m:["Cobertura dos marcos","Satisfação por marco"]},
       alta:{r:"Personalize a jornada com dados e torne os marcos momentos memoráveis da cultura.",p:["Use dados de perfil para adaptar a jornada","Crie rituais de reconhecimento nos marcos","Meça o efeito na retenção"],m:["eNPS por marco","Retenção de talentos-chave"]}}},
 {id:"eng_q3",t:"Os programas têm identidade, narrativa e rituais coerentes com a marca empregadora e a cultura de aprendizagem.",
  ferr:["calendario","trilhas"],
  rec:{baixa:{r:"Dê nome e cara aos programas. Identidade gera reconhecimento e pertencimento.",p:["Crie um nome e uma identidade visual para a universidade/academia","Padronize materiais e certificados","Conte histórias de participantes"],m:["Reconhecimento da marca interna","Engajamento nas publicações"]},
       media:{r:"Construa narrativa e rituais: aberturas, formaturas e reconhecimento público.",p:["Defina rituais de início e encerramento","Publique cases de aplicação","Envolva líderes nos rituais"],m:["Participação da liderança","Depoimentos coletados"]},
       alta:{r:"Integre a aprendizagem à proposta de valor ao empregado e à marca externa.",p:["Comunique a cultura de aprendizagem no recrutamento","Participe de prêmios e eventos do setor","Meça o efeito na atração de talentos"],m:["Menções em processos seletivos","Prêmios e reconhecimentos"]}}}
 ]},
{id:"performance",nome:"Performance & Impacto",curto:"Performance",ic:"trend",
 desc:"Conexão das metas de T&D aos KPIs do negócio e mensuração de transferência, impacto e ROI.",
 acoes:{Baixo:"Faça as primeiras conexões: escolha 2-3 KPIs de negócio que T&D influencia, meça reação e aprendizagem e documente casos de sucesso.",
        Médio:"Meça impacto real: avaliação de transferência (Kirkpatrick 3), correlação com indicadores de desempenho e ROI dos programas-chave.",
        Alto:"Demonstre valor estratégico: modelos preditivos de impacto, estudos de ROI (Phillips) e reporte executivo regular."},
 mat:["Mede-se presença e satisfação.","Mede-se aprendizagem; impacto é relatado de forma anedótica.","Transferência medida e KPIs acompanhados nos programas-chave.","ROI e impacto demonstrados e usados para investir."],
 treino:["okr","indicadores"],
 perguntas:[
 {id:"perf_q1",t:"As metas de T&D estão conectadas a KPIs do negócio (qualidade, vendas, segurança, produtividade) e são acompanhadas.",
  ferr:["kpis","dash"],
  rec:{baixa:{r:"Para cada programa importante, responda: qual número do negócio deve mudar e quanto?",p:["Escolha 1 KPI de negócio por programa-chave","Registre o baseline antes da turma","Combine com o gestor quando medir de novo"],m:["% de programas com KPI e baseline","Variação do KPI pós-programa"]},
       media:{r:"Acompanhe os KPIs em ciclo regular, junto com as áreas, e ajuste o programa se o número não mexer.",p:["Inclua KPIs dos programas no painel da área","Faça revisão trimestral com o gestor","Documente hipóteses e ajustes"],m:["KPIs revisados no trimestre","Programas ajustados por dado"]},
       alta:{r:"Use os KPIs para decidir investimento: amplie o que move o número e corte o que não move.",p:["Classifique programas por impacto comprovado","Realoque orçamento com base em impacto","Apresente o racional à diretoria"],m:["% do orçamento em programas com impacto comprovado","Economia gerada por cortes"]}}},
 {id:"perf_q2",t:"Mensuramos transferência e impacto no desempenho com análises qualitativas e quantitativas (Kirkpatrick 3/4, ROI).",
  ferr:["kpis","academy"],
  rec:{baixa:{r:"Comece pelo nível 3 de Kirkpatrick: pergunte a participantes e gestores o que mudou no trabalho.",p:["Defina comportamentos esperados por programa","Aplique follow-up em 30-60 dias","Colete exemplos concretos de aplicação"],m:["% de programas com nível 3","Taxa de aplicação relatada"]},
       media:{r:"Combine percepção com evidência: observação, indicadores e grupos de comparação.",p:["Use checklists de observação com gestores","Compare grupo treinado × não treinado","Isole efeitos com a estimativa dos gestores"],m:["Diferença entre grupos","Confiança da estimativa"]},
       alta:{r:"Calcule ROI (Phillips) nos programas de maior investimento e comunique em linguagem financeira.",p:["Converta o impacto em valor monetário","Some custos totais (diretos e indiretos)","Apresente ROI e benefícios intangíveis"],m:["ROI por programa","Payback (meses)"]}}},
 {id:"perf_q3",t:"T&D analisa correlações entre indicadores de desenvolvimento e resultados (turnover, engajamento, produtividade).",
  ferr:["dash","kpis"],
  rec:{baixa:{r:"Junte, numa mesma planilha, horas de treinamento por área e indicadores como turnover e produtividade.",p:["Extraia dados de T&D por área ou equipe","Junte com turnover, absenteísmo e produtividade","Procure padrões simples"],m:["Indicadores cruzados","Áreas com padrão identificado"]},
       media:{r:"Faça análises de correlação regulares com apoio de people analytics e trate-as como hipóteses.",p:["Defina perguntas de análise com o negócio","Rode correlações trimestrais","Teste hipóteses com pilotos controlados"],m:["Análises por trimestre","Hipóteses validadas"]},
       alta:{r:"Construa modelos preditivos que indiquem onde o desenvolvimento evita perdas ou gera ganho.",p:["Modele risco de turnover × desenvolvimento","Priorize intervenções pelo valor previsto","Monitore a precisão do modelo"],m:["Precisão do modelo","Perdas evitadas"]}}}
 ]},
{id:"orcamento",nome:"Orçamento & Recursos",curto:"Orçamento",ic:"wallet",
 desc:"Orçamento estruturado, desenvolvimento da própria equipe de T&D e gestão de fornecedores.",
 acoes:{Baixo:"Organize as finanças: orçamento anual por categoria, controle mensal de execução e mapa dos fornecedores-chave.",
        Médio:"Otimize: custo-benefício por programa, diversificação de fontes (parcerias, incentivos) e critérios de avaliação de fornecedores.",
        Alto:"Gerencie como portfólio de investimento: análise de retorno, modelos de rateio interno e funding inovador."},
 mat:["Não há orçamento próprio, ou ele é definido sem critério.","Orçamento anual com controle básico.","Orçamento por categoria, custo-benefício e fornecedores avaliados.","Orçamento como portfólio de investimento com retorno medido."],
 treino:["okr","consultoria"],
 perguntas:[
 {id:"orc_q1",t:"Há orçamento anual de T&D por categorias (programas, tecnologia, consultorias) com controle periódico.",
  ferr:["dash","planejador"],
  rec:{baixa:{r:"Separe o orçamento em categorias e acompanhe o realizado todo mês.",p:["Defina categorias (programas, tecnologia, fornecedores, equipe)","Registre previsto × realizado mensalmente","Use o Painel do Planejador para somar investimentos"],m:["Desvio previsto × realizado","% do orçamento executado"]},
       media:{r:"Calcule o custo por participante e por hora de treinamento para comparar programas.",p:["Some custos diretos e indiretos por programa","Calcule custo/participante e custo/hora","Compare com referências de mercado"],m:["Custo por participante","Custo por hora"]},
       alta:{r:"Faça o orçamento a partir do valor esperado de cada iniciativa (orçamento base zero de T&D).",p:["Exija tese de valor para cada linha do orçamento","Reavalie anualmente a partir do zero","Reserve verba para inovação e testes"],m:["% do orçamento com tese de valor","Retorno médio do portfólio"]}}},
 {id:"orc_q2",t:"Há investimento contínuo no desenvolvimento técnico e comportamental da própria equipe de T&D.",
  ferr:["academy","trilhas"],
  rec:{baixa:{r:"Quem desenvolve pessoas também precisa se desenvolver. Reserve tempo e verba para a equipe de T&D.",p:["Mapeie competências da equipe de T&D","Defina um PDI para cada integrante","Reserve horas mensais de estudo"],m:["Horas de desenvolvimento da equipe","PDIs ativos"]},
       media:{r:"Estruture uma trilha para a equipe de T&D: design instrucional, dados, IA, consultoria interna.",p:["Defina trilha por papel (designer, analista, BP)","Inclua eventos do setor no plano","Compartilhe aprendizados em reuniões da equipe"],m:["Certificações obtidas","Novas práticas implantadas"]},
       alta:{r:"Faça da equipe de T&D uma referência: produção de conhecimento, palestras e benchmarking.",p:["Publique cases e participe de congressos","Faça benchmarking com outras empresas","Crie rotação de papéis para ampliar repertório"],m:["Participações externas","Práticas inovadoras adotadas"]}}},
 {id:"orc_q3",t:"Mantemos parcerias estratégicas com fornecedores, com critérios de qualidade, compliance e alinhamento.",
  ferr:["catalogo","trilhas"],
  rec:{baixa:{r:"Liste fornecedores atuais e avalie cada um com critérios simples: entrega, qualidade, custo.",p:["Inventarie fornecedores e contratos","Avalie entregas da última contratação","Defina critérios mínimos para novas contratações"],m:["Fornecedores avaliados","Satisfação com fornecedores"]},
       media:{r:"Formalize a gestão de fornecedores com scorecard e revisão anual.",p:["Crie scorecard (qualidade, prazo, compliance, impacto)","Revise contratos com base no scorecard","Exija indicadores de resultado nas propostas"],m:["Nota média do scorecard","% de contratos com indicadores de resultado"]},
       alta:{r:"Transforme fornecedores em parceiros de inovação com metas compartilhadas.",p:["Cocrie programas com metas comuns","Use contratos com remuneração atrelada a resultado","Integre parceiros ao seu ecossistema de dados"],m:["Contratos por resultado","Inovações trazidas por parceiros"]}}}
 ]},
{id:"cultura",nome:"Cultura de Aprendizagem",curto:"Cultura",ic:"bulb",
 desc:"Gestores como sponsors do desenvolvimento, aprendizagem no fluxo do trabalho e comunidades internas.",
 acoes:{Baixo:"Plante as sementes: engaje os gestores como primeiros sponsors, ofereça recursos de aprendizagem informal e reconheça quem aprende e ensina.",
        Médio:"Cultive o hábito: mentoria e coaching estruturados, tempo protegido para aprender e métricas de cultura de aprendizagem.",
        Alto:"Colha a transformação: aprendizagem como valor organizacional, ecossistema de conhecimento autossustentável e referência em learning organization."},
 mat:["Aprender é responsabilidade exclusiva do RH.","Alguns gestores apoiam o desenvolvimento.","Gestores conduzem PDIs e há aprendizagem no fluxo do trabalho.","Aprender e ensinar é parte de como a empresa trabalha."],
 treino:["lideranca-agil","mentoria"],
 perguntas:[
 {id:"cult_q1",t:"Gestores atuam como sponsors do desenvolvimento das equipes, com 1:1s, feedbacks e PDIs recorrentes.",
  ferr:["planejador","trilhas"],
  rec:{baixa:{r:"Equipe os gestores com um roteiro simples de 1:1 e de PDI. Sem o gestor, nenhum programa se sustenta.",p:["Ofereça roteiro de 1:1 de 30 minutos","Treine gestores em feedback (ex.: SBI)","Peça um PDI por colaborador no semestre"],m:["% de colaboradores com PDI","Frequência de 1:1s"]},
       media:{r:"Torne o desenvolvimento parte da avaliação do gestor e acompanhe a qualidade dos PDIs.",p:["Inclua desenvolvimento da equipe nas metas do gestor","Audite amostras de PDIs","Crie fórum de troca entre gestores"],m:["Qualidade média dos PDIs","Ações de PDI concluídas"]},
       alta:{r:"Forme líderes que desenvolvem líderes, com mentoria em cascata e sucessão ativa.",p:["Estruture programa de sucessão","Implante mentoria em cascata","Reconheça líderes formadores de talentos"],m:["Prontidão de sucessores","Promoções internas"]}}},
 {id:"cult_q2",t:"A empresa estimula aprender no fluxo do trabalho com recursos formais e informais (job aids, microlearning, comunidades).",
  ferr:["glossario","academy"],
  rec:{baixa:{r:"Disponibilize ajuda no momento da necessidade: job aids, checklists e vídeos curtos.",p:["Identifique as 10 dúvidas operacionais mais comuns","Crie job aids de uma página para cada uma","Publique onde o trabalho acontece"],m:["Acessos aos job aids","Redução de erros recorrentes"]},
       media:{r:"Aplique o 70-20-10 de forma intencional: projetos, mentoria e cursos combinados.",p:["Inclua experiências práticas nos PDIs","Crie biblioteca de microlearning","Proteja tempo para aprender (ex.: 2h/mês)"],m:["Uso do tempo protegido","Conteúdos consumidos por pessoa"]},
       alta:{r:"Integre a aprendizagem às ferramentas de trabalho com assistentes e conteúdo contextual.",p:["Leve conteúdos para o sistema que as pessoas usam","Use assistentes de IA com base de conhecimento interna","Meça impacto em produtividade"],m:["Consultas ao assistente","Tempo de resolução de tarefas"]}}},
 {id:"cult_q3",t:"Existem comunidades e redes internas que promovem troca de conhecimento entre colaboradores.",
  ferr:["academy","trilhas"],
  rec:{baixa:{r:"Comece com uma comunidade sobre um tema de alta demanda, com um facilitador e encontros regulares.",p:["Escolha um tema com interesse real","Defina um facilitador voluntário","Agende encontros mensais curtos"],m:["Participantes ativos","Encontros realizados"]},
       media:{r:"Estruture um programa de comunidades de prática com apoio, ferramentas e reconhecimento.",p:["Ofereça kit para facilitadores de comunidade","Crie espaço digital para cada comunidade","Reconheça contribuições publicamente"],m:["Comunidades ativas","Conteúdos compartilhados"]},
       alta:{r:"Faça das comunidades um motor de inovação conectado ao negócio.",p:["Proponha desafios de negócio às comunidades","Conecte com startups e universidades","Meça inovações nascidas das comunidades"],m:["Inovações implantadas","Valor gerado"]}}}
 ]}
];

/* ============ TREINAMENTOS (portfólio Conexão Ágil) ============ */
const TREINAMENTOS = [
 {id:"okr",nome:"OKR Essencial",formato:"Workshop · 8h",pilares:["estrategia","performance","orcamento"],d:"Do planejamento à execução: como escrever objetivos e resultados-chave, cadência de check-ins e desdobramento até T&D.",entregas:["OKRs da área desenhados","Rito de check-in definido","Painel de acompanhamento"]},
 {id:"estrategia-agil",nome:"Planejamento Estratégico e Execução Ágil",formato:"Programa · 16h",pilares:["estrategia"],d:"Estratégia em ciclos curtos, priorização de portfólio e governança adaptativa para líderes.",entregas:["Mapa estratégico","Portfólio priorizado","Ritmo de governança"]},
 {id:"scrum-lego",nome:"Workshop Lego Scrum Game",formato:"Dinâmica · 4h",pilares:["processos","conteudo"],d:"Vivência gamificada de Scrum para equipes de T&D aplicarem ciclos ágeis ao design de programas.",entregas:["Experiência prática de sprint","Aprendizados aplicáveis ao DI ágil"]},
 {id:"processos",nome:"Gestão de Processos com Foco em Eficiência",formato:"Workshop · 8h",pilares:["processos"],d:"Mapeamento, padronização (POPs) e melhoria contínua dos fluxos de T&D.",entregas:["Fluxo de T&D mapeado","POPs prioritários","Backlog de melhorias"]},
 {id:"formacao-instrutores",nome:"Formação de Instrutores e Multiplicadores",formato:"Trilha · 12h",pilares:["conteudo"],d:"Facilitação com metodologias ativas, desenho de atividades e avaliação da aprendizagem.",entregas:["Kit do instrutor","Plano de aula com metodologias ativas","Certificação interna"]},
 {id:"ia-negocios",nome:"IA Aplicada aos Negócios",formato:"Programa · 8-16h",pilares:["tecnologia"],d:"Casos de uso de IA generativa e agêntica, governança e priorização de iniciativas com retorno.",entregas:["Mapa de casos de uso","Roadmap de IA","Política de uso"]},
 {id:"ia-td",nome:"IA para Times de T&D",formato:"Workshop · 8h",pilares:["tecnologia","conteudo"],d:"IA no ciclo de T&D: LNT, roteiros, avaliações, tutores e análise de dados de aprendizagem.",entregas:["Biblioteca de prompts de T&D","Piloto de assistente","Métricas de produtividade"]},
 {id:"comunicacao",nome:"Comunicação e Engajamento para T&D",formato:"Workshop · 6h",pilares:["engajamento"],d:"Endomarketing de aprendizagem, storytelling e calendário editorial para aumentar adesão.",entregas:["Calendário editorial","Personas internas","Campanha piloto"]},
 {id:"lideranca-agil",nome:"Liderança Ágil / Liderança para Resultados",formato:"Programa · 7-16h",pilares:["cultura","engajamento"],d:"Líderes como sponsors do desenvolvimento: 1:1, feedback, PDI e segurança psicológica.",entregas:["Roteiro de 1:1","Modelo de PDI","Plano de ação do líder"]},
 {id:"mentoria",nome:"Mentoria de Líderes Executivos",formato:"Mentoria · 6 encontros",pilares:["cultura","estrategia"],d:"Acompanhamento individual de líderes com foco em evolução cultural e resultados.",entregas:["Plano de desenvolvimento executivo","Indicadores de evolução"]},
 {id:"indicadores",nome:"Indicadores e ROI de T&D",formato:"Workshop · 8h",pilares:["performance"],d:"Kirkpatrick, Phillips ROI e conexão com KPIs: como provar e comunicar o valor de T&D.",entregas:["Matriz de indicadores","Modelo de cálculo de ROI","Relatório executivo"]},
 {id:"consultoria",nome:"Consultoria de Estruturação de T&D",formato:"Projeto · 8-12 semanas",pilares:["estrategia","processos","orcamento","performance"],d:"Diagnóstico aprofundado, desenho do modelo de T&D, portfólio, governança e PMO de aprendizagem.",entregas:["Diagnóstico com entrevistas","Modelo operacional de T&D","Roadmap de 12 meses"]}
];

/* ============ FERRAMENTAS: dados de apoio ============ */
const BLOOM = [
 {k:"lembrar",n:"Lembrar",d:"Recordar fatos e conceitos",v:["Listar","Definir","Identificar","Nomear","Reconhecer"]},
 {k:"compreender",n:"Compreender",d:"Explicar ideias e conceitos",v:["Explicar","Descrever","Resumir","Classificar","Comparar"]},
 {k:"aplicar",n:"Aplicar",d:"Usar em situações novas",v:["Executar","Demonstrar","Resolver","Utilizar","Calcular"]},
 {k:"analisar",n:"Analisar",d:"Relacionar e decompor",v:["Diferenciar","Examinar","Organizar","Investigar","Relacionar"]},
 {k:"avaliar",n:"Avaliar",d:"Justificar decisões",v:["Julgar","Justificar","Recomendar","Argumentar","Validar"]},
 {k:"criar",n:"Criar",d:"Produzir algo original",v:["Desenvolver","Planejar","Projetar","Formular","Elaborar"]}
];
const ORIGENS = ["Gestor/Líder","RH/T&D","Planejamento Estratégico","Compliance/Regulatório","Colaboradores","Cliente/Mercado","Auditoria/Consultoria","Avaliação de Desempenho","Pesquisas","Outros"];
const MODALIDADES = ["Presencial","EAD","Híbrido"];
const METODOLOGIAS = ["Gamificação","Estudo de Caso","Role-play / Simulação","Microlearning","Aprendizagem Colaborativa","Baseada em Projetos","Sala de Aula Invertida","PBL","Mentoria / Coaching","Vídeo-aulas"];
const STATUS_TR = [{k:"nao",n:"Não iniciado",c:"var(--muted)"},{k:"exec",n:"Em execução",c:"var(--accent)"},{k:"impl",n:"Implementado",c:"var(--ok)"},{k:"canc",n:"Cancelado",c:"var(--crit)"}];
const PRIORIDADES = ["Alta","Média","Baixa"];
const PRAZOS = ["Q1 (jan-mar)","Q2 (abr-jun)","Q3 (jul-set)","Q4 (out-dez)"];

const CALENDARIO = [
 {m:"Janeiro",tema:"Janeiro Branco",causa:"Saúde mental e bem-estar emocional",datas:["01/01 Confraternização Universal"],ideia:"Abra o ano com o plano de T&D publicado e uma trilha de autocuidado e gestão do estresse para líderes."},
 {m:"Fevereiro",tema:"Fevereiro Laranja / Roxo",causa:"Leucemia, doação de medula; lúpus, fibromialgia e Alzheimer",datas:["16-17/02 Carnaval (ponto facultativo)"],ideia:"Kick-off dos OKRs de T&D do 1º semestre; campanha de diversidade cultural no Carnaval."},
 {m:"Março",tema:"Março Lilás",causa:"Prevenção do câncer do colo do útero",datas:["08/03 Dia Internacional da Mulher"],ideia:"Programa de liderança feminina; revisão do LNT com dados do ciclo de desempenho."},
 {m:"Abril",tema:"Abril Azul / Verde",causa:"Conscientização sobre o autismo; segurança e saúde no trabalho",datas:["03/04 Sexta-feira Santa","07/04 Dia Mundial da Saúde","21/04 Tiradentes","28/04 Dia Mundial da Segurança no Trabalho"],ideia:"Trilha de segurança (NR) e inclusão neurodiversa; fechamento do Q1 com relatório de impacto."},
 {m:"Maio",tema:"Maio Amarelo",causa:"Segurança no trânsito",datas:["01/05 Dia do Trabalho"],ideia:"Reciclagem de direção defensiva para frotas; pesquisa de clima de aprendizagem."},
 {m:"Junho",tema:"Junho Vermelho",causa:"Doação de sangue",datas:["04/06 Corpus Christi (ponto facultativo)","05/06 Dia Mundial do Meio Ambiente"],ideia:"Mês do CBTD (Congresso Brasileiro de T&D): leve a equipe e traga benchmarks; trilha ESG."},
 {m:"Julho",tema:"Julho Amarelo",causa:"Hepatites virais",datas:["Férias escolares (período variável)"],ideia:"Revisão de meio de ano dos OKRs; microlearning para manter engajamento nas férias."},
 {m:"Agosto",tema:"Agosto Lilás / Dourado",causa:"Combate à violência contra a mulher; aleitamento materno",datas:["11/08 Dia do Estudante"],ideia:"Mês do CONARH: atualize tendências; campanha de compliance e assédio."},
 {m:"Setembro",tema:"Setembro Amarelo",causa:"Valorização da vida e saúde emocional",datas:["07/09 Independência do Brasil"],ideia:"Formação de líderes em escuta ativa e segurança psicológica; início do LNT do próximo ano."},
 {m:"Outubro",tema:"Outubro Rosa",causa:"Prevenção do câncer de mama",datas:["12/10 Nossa Senhora Aparecida","15/10 Dia do Professor (homenageie instrutores internos)"],ideia:"Semana do instrutor interno; orçamento do próximo ano com base no diagnóstico."},
 {m:"Novembro",tema:"Novembro Azul",causa:"Saúde do homem",datas:["02/11 Finados","15/11 Proclamação da República","20/11 Dia da Consciência Negra"],ideia:"Programa de diversidade e equidade racial; aprovação do plano de T&D do ano seguinte."},
 {m:"Dezembro",tema:"Dezembro Vermelho / Laranja",causa:"Prevenção ao HIV/Aids; câncer de pele",datas:["25/12 Natal"],ideia:"Formatura e reconhecimento dos programas; retrospectiva de impacto e repetição do diagnóstico."}
];
const EVENTOS_SETOR = [
 {n:"HR4Results",mes:"Março",loc:"São Paulo/SP",p:"Inovação em RH, IA e recrutamento"},
 {n:"RH Summit",mes:"Maio",loc:"São Paulo/SP",p:"Gestão de pessoas e cultura"},
 {n:"CBTD · Congresso Brasileiro de T&D",mes:"Junho",loc:"São Paulo/SP",p:"O principal encontro de T&D do país"},
 {n:"CONARH (ABRH Brasil)",mes:"Agosto",loc:"São Paulo/SP",p:"Maior congresso de RH da América Latina"},
 {n:"HSM+",mes:"Novembro",loc:"São Paulo/SP",p:"Gestão, liderança e estratégia"}
];

const GLOSSARIO = [
 ["SCORM","tech","Padrão de empacotamento de cursos que permite ao LMS registrar acesso, conclusão e nota."],
 ["xAPI (Tin Can)","tech","Especificação que registra experiências de aprendizagem dentro e fora do LMS no formato \"ator-verbo-objeto\"."],
 ["cmi5","tech","Perfil do xAPI que define regras para lançar e acompanhar cursos a partir de um LMS."],
 ["LMS","tech","Learning Management System: plataforma de gestão de inscrições, trilhas, avaliações e relatórios."],
 ["LXP","tech","Learning Experience Platform: plataforma centrada no aprendiz, com curadoria, recomendação e conteúdo social."],
 ["LRS","tech","Learning Record Store: repositório que armazena os registros xAPI."],
 ["Ferramenta de autoria","tech","Software para criar conteúdos digitais interativos, geralmente exportados em SCORM."],
 ["Microlearning","tech","Conteúdo curto (2-7 min) focado em um único objetivo, consumido no momento da necessidade."],
 ["Learning Analytics","tech","Coleta e análise de dados de aprendizagem para melhorar programas e decisões."],
 ["LNT","processos","Levantamento de Necessidades de Treinamento: diagnóstico das lacunas de competência a desenvolver."],
 ["TNA","processos","Training Needs Analysis: equivalente em inglês do LNT."],
 ["PDI","processos","Plano de Desenvolvimento Individual: ações combinadas entre colaborador e gestor para desenvolver competências."],
 ["Trilha de aprendizagem","processos","Sequência estruturada de conteúdos e experiências que leva a uma competência ou papel."],
 ["Universidade Corporativa","processos","Modelo de T&D estruturado em escolas e trilhas alinhadas à estratégia."],
 ["Matriz de competências","processos","Mapa das competências exigidas por cargo e do nível de proficiência esperado."],
 ["Matriz 9-Box","processos","Ferramenta que cruza desempenho e potencial para apoiar decisões de talentos."],
 ["OKR","processos","Objectives and Key Results: método de metas com objetivos qualitativos e resultados-chave mensuráveis."],
 ["Governança de T&D","processos","Estruturas, papéis e ritos que decidem prioridades e investimentos em aprendizagem."],
 ["Design Instrucional","design","Processo sistemático de planejar experiências de aprendizagem a partir de objetivos."],
 ["ADDIE","design","Modelo de DI em cinco fases: Análise, Desenho, Desenvolvimento, Implementação e Avaliação."],
 ["SAM","design","Successive Approximation Model: DI iterativo com protótipos rápidos, alternativa ágil ao ADDIE."],
 ["Taxonomia de Bloom","design","Hierarquia de objetivos cognitivos: lembrar, compreender, aplicar, analisar, avaliar e criar."],
 ["Andragogia","design","Princípios de aprendizagem de adultos: autonomia, experiência prévia e aplicação imediata."],
 ["70-20-10","design","Referência de que a maior parte do desenvolvimento vem da prática (70), das relações (20) e de cursos (10)."],
 ["Gamificação","design","Uso de mecânicas de jogo (pontos, desafios, níveis) para engajar e reforçar comportamentos."],
 ["Storytelling","design","Uso de narrativas para dar sentido e memorização ao conteúdo."],
 ["Kirkpatrick","avaliacao","Modelo de avaliação em quatro níveis: reação, aprendizagem, comportamento e resultados."],
 ["ROI (Phillips)","avaliacao","Quinto nível que compara benefício monetário líquido ao custo do programa."],
 ["Avaliação diagnóstica","avaliacao","Avaliação de entrada que identifica o nível de conhecimento antes do programa."],
 ["Avaliação formativa","avaliacao","Avaliação durante o processo para ajustar o ensino e dar feedback."],
 ["Avaliação somativa","avaliacao","Avaliação ao final para verificar o atingimento dos objetivos."],
 ["NPS de treinamento","avaliacao","Indicador de recomendação do programa pelos participantes (escala 0-10)."],
 ["Onboarding","operacao","Integração estruturada de novos colaboradores à cultura, ao papel e às ferramentas."],
 ["Ramp-up","operacao","Tempo até o novo colaborador atingir a produtividade esperada."],
 ["Treinamento de compliance","operacao","Capacitações obrigatórias por lei, norma ou política interna (ex.: NRs, LGPD)."],
 ["Curadoria de conteúdo","operacao","Seleção e organização de conteúdos existentes, internos ou externos, por relevância."],
 ["Social learning","operacao","Aprendizagem por meio da interação, troca e colaboração entre pessoas."],
 ["Mentoria","operacao","Relação de desenvolvimento em que alguém mais experiente orienta outra pessoa."],
 ["Coaching","operacao","Processo estruturado de perguntas e metas para ampliar o desempenho de alguém."],
 ["Gestão de desempenho","pessoas","Ciclo de metas, acompanhamento, feedback e avaliação dos resultados individuais."],
 ["Feedback contínuo","pessoas","Prática de devolutivas frequentes e específicas, fora do ciclo formal de avaliação."],
 ["People Analytics","pessoas","Uso de dados sobre pessoas para apoiar decisões de RH e de negócio."],
 ["Segurança psicológica","pessoas","Crença compartilhada de que o time pode errar, perguntar e discordar sem punição."],
 ["Learning Agility","pessoas","Capacidade de aprender com experiências novas e aplicar o aprendizado rapidamente."]
];
const GLOSS_CAT = {tech:"Tecnologia",processos:"Processos",design:"Design Instrucional",avaliacao:"Avaliação",operacao:"Operação",pessoas:"Pessoas"};

const ACADEMY = [
 {t:"Kirkpatrick na prática: do sorriso ao resultado",tag:"Avaliação",min:5,c:"<p>O modelo tem quatro níveis. <b>Reação</b>: o participante viu valor? <b>Aprendizagem</b>: o que ele sabe ou faz agora que não fazia? <b>Comportamento</b>: aplicou no trabalho? <b>Resultados</b>: o indicador do negócio mudou?</p><p>O erro comum é planejar de baixo para cima. Comece pelo nível 4: qual KPI deve mudar? Depois defina os comportamentos que movem esse KPI, os conhecimentos que sustentam os comportamentos e, por último, como medir a reação.</p><p><b>Regra prática:</b> todo programa mede nível 1 e 2; programas estratégicos medem 3; os de maior investimento medem 4 e ROI.</p>"},
 {t:"OKRs para T&D sem burocracia",tag:"Estratégia",min:4,c:"<p>Um bom OKR de T&D tem um objetivo que o negócio reconhece (\"Acelerar a produtividade dos novos vendedores\") e KRs que medem resultado, não atividade (\"Reduzir o ramp-up de 120 para 75 dias\").</p><p>Evite KRs como \"realizar 10 turmas\": isso é entrega, vai para as iniciativas. Faça check-in quinzenal de confiança (0-10) e retrospectiva ao fim do ciclo.</p>"},
 {t:"LNT orientado a dados em 5 passos",tag:"Processos",min:5,c:"<ol><li>Parta das metas do negócio, não do catálogo.</li><li>Para cada meta, pergunte qual comportamento falta.</li><li>Busque evidências: KPIs, avaliações, erros, reclamações.</li><li>Separe o que é treinável do que é processo, ferramenta ou gestão.</li><li>Priorize por impacto × urgência e valide com sponsors.</li></ol><p>Nem toda lacuna se resolve com treinamento. Um bom LNT também diz \"não\".</p>"},
 {t:"ADDIE ou SAM? Escolhendo o modelo de design",tag:"Design Instrucional",min:4,c:"<p><b>ADDIE</b> é linear e robusto: funciona bem para conteúdos regulados, estáveis e de grande escala. <b>SAM</b> é iterativo: protótipo rápido, teste e ajuste, ideal quando o problema é novo ou o público é exigente.</p><p>Muitas equipes usam um híbrido: análise sólida (ADDIE) e desenvolvimento em sprints (SAM).</p>"},
 {t:"Objetivos de aprendizagem com Bloom",tag:"Design Instrucional",min:3,c:"<p>Fórmula: <b>verbo observável + conteúdo + condição + critério</b>. Exemplo: \"Conduzir uma conversa de feedback usando o modelo SBI, em role-play, cobrindo os três elementos\".</p><p>Use o planejador para escolher o nível de Bloom e os verbos sugeridos. Se o objetivo é \"aplicar\" ou acima, a avaliação precisa ser prática.</p>"},
 {t:"ROI de treinamento: o cálculo honesto",tag:"Avaliação",min:6,c:"<p>ROI (%) = (benefícios líquidos ÷ custos) × 100. O desafio é isolar o efeito do treinamento. Use grupo de comparação quando possível; quando não, peça aos gestores a estimativa de contribuição e o grau de confiança, e aplique ambos ao benefício.</p><p>Inclua todos os custos: horas dos participantes, instrutores, plataforma, logística. Um ROI conservador e transparente convence mais que um número espetacular.</p>"},
 {t:"70-20-10 sem dogma",tag:"Cultura",min:4,c:"<p>O 70-20-10 é uma lente, não uma fórmula. Use-o para desenhar programas que combinem curso (10), relações como mentoria e feedback (20) e prática estruturada em projetos reais (70).</p><p>Na prática: todo programa formal deve sair com um desafio aplicado no trabalho e um acompanhamento pelo gestor.</p>"},
 {t:"IA no ciclo de T&D: onde começar",tag:"Tecnologia",min:5,c:"<p>Comece onde o ganho é rápido e o risco é baixo: rascunhos de roteiro, questões de avaliação, resumos e tradução. Depois leve a IA para o aprendiz com tutores e role-plays. Por fim, use-a para analisar dados e apoiar o LNT contínuo.</p><p>Governança mínima: dados sensíveis fora de ferramentas públicas, revisão humana de todo conteúdo e registro de onde a IA foi usada.</p>"},
 {t:"Gestores como sponsors do desenvolvimento",tag:"Cultura",min:4,c:"<p>O gestor é o principal fator de transferência. Antes do programa: conversa de expectativa. Durante: tempo protegido. Depois: oportunidade de aplicar e feedback em 30 dias.</p><p>Dê a ele um roteiro de 1:1 e um modelo de PDI. Desenvolver a equipe deve aparecer nas metas do líder.</p>"}
];

const CATALOGO = [
 {cat:"LMS / LXP",ex:"Moodle, Docebo, Cornerstone, Totara, Degreed",uso:"Gestão de trilhas, inscrições, avaliações e relatórios."},
 {cat:"Ferramentas de autoria",ex:"Articulate 360, iSpring, Adobe Captivate, Genially, Rise",uso:"Criação de cursos interativos e SCORM."},
 {cat:"Vídeo e avatar com IA",ex:"HeyGen, Synthesia, Camtasia, Loom",uso:"Videoaulas, microlearning e narração."},
 {cat:"Avaliação e pesquisas",ex:"Google Forms, Typeform, SurveyMonkey, Mentimeter",uso:"Reação, quizzes e follow-up de aplicação."},
 {cat:"BI e analytics",ex:"Power BI, Looker Studio, Tableau",uso:"Painéis de T&D e cruzamento com KPIs."},
 {cat:"Desempenho, PDI e feedback",ex:"Qulture.Rocks, Feedz, Gupy Performance",uso:"Ciclos de avaliação, PDIs e 1:1s."},
 {cat:"Gestão de OKRs e estratégia",ex:"Nexus Strategy, planilhas, Jira Align",uso:"Desdobramento e check-in de OKRs."},
 {cat:"Colaboração e comunidades",ex:"Microsoft Teams, Slack, Workplace, Discord",uso:"Comunidades de prática e social learning."},
 {cat:"Gamificação e engajamento",ex:"Kahoot!, Quizizz, plataformas de pontos",uso:"Desafios, ranking e reforço."},
 {cat:"Assistentes de IA",ex:"Claude, ChatGPT, Copilot M365, Gemini",uso:"Produção de conteúdo, tutoria e análise."}
];
