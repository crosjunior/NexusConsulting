/* ================= METODOLOGIAS E CONTEÚDO DO HUB ================= */
const CATEGORIAS_SERV = ["DHO","T&D","Avaliações","Clima","Cargos e Salários","R&S","NR-01","Mentoria","Palestras"];
const ETAPAS_FUNIL = ["Lead","Qualificação","Diagnóstico inicial","Proposta","Negociação","Ganho","Perdido"];
const PROB_ETAPA = {"Lead":10,"Qualificação":20,"Diagnóstico inicial":35,"Proposta":50,"Negociação":70,"Ganho":100,"Perdido":0};
const FASES_PROJ = ["Planejamento","Diagnóstico","Execução","Entrega","Encerrado"];
const TIPOS_CONTRATO = ["Projeto","Recorrente","Banco de horas","Success fee"];
const STATUS_CONTRATO = ["Rascunho","Em assinatura","Assinado","Encerrado"];
const PERFIS = ["Dono","Consultor","Analista","Professor","RH Cliente","Gestor Cliente","Colaborador"];

/* SINAPSE 180° — 7 dimensões, 4 comportamentos observáveis cada (redação própria) */
const SINAPSE = [
 {id:"resp",nome:"Senso de responsabilidade",sigla:"S",comp:["Cumpre prazos e compromissos assumidos","Assume a autoria dos resultados, inclusive dos erros","Antecipa riscos e comunica com antecedência","Cuida de recursos e processos como se fossem seus"]},
 {id:"ie",nome:"Inteligência emocional e relacional",sigla:"I",comp:["Mantém o equilíbrio sob pressão","Escuta antes de responder","Dá e recebe feedback de forma construtiva","Constrói relações de confiança"]},
 {id:"aprend",nome:"Novas aprendizagens",sigla:"N",comp:["Busca aprender por iniciativa própria","Aplica o que aprende no trabalho","Experimenta novas formas de fazer","Compartilha conhecimento com o time"]},
 {id:"autog",nome:"Autogestão",sigla:"A",comp:["Organiza a própria rotina e prioridades","Trabalha com autonomia","Gerencia bem o próprio tempo","Persiste diante de obstáculos"]},
 {id:"perf",nome:"Performance",sigla:"P",comp:["Entrega resultados com qualidade","Atinge as metas acordadas","Busca melhoria contínua","Foca no que gera valor ao cliente"]},
 {id:"siner",nome:"Sinergia",sigla:"S",comp:["Colabora com outras áreas","Contribui com o resultado coletivo","Resolve conflitos de forma madura","Apoia colegas quando necessário"]},
 {id:"etica",nome:"Ética e cultura",sigla:"E",comp:["Age conforme os valores da empresa","É transparente nas relações","Respeita a diversidade","Segue normas e políticas"]}
];
const ESCALA_SINAPSE = ["","Muito abaixo","Em desenvolvimento","Atende","Supera","Referência"];
const classeIDS = v => v<1.5?{n:"Crítico",c:"var(--crit)"}:v<2.5?{n:"Em desenvolvimento",c:"var(--warn)"}:v<3.5?{n:"Consistente",c:"var(--accent)"}:v<4.5?{n:"Alto desempenho",c:"var(--accent-2)"}:{n:"Referência",c:"var(--ok)"};

/* 9 BOX — linhas: potencial alto→baixo, colunas: desempenho baixo→alto */
const NINEBOX = [
 [{n:"Enigma",a:"Investigar barreiras ao desempenho; PDI focado em entrega e acompanhamento próximo do gestor."},{n:"Crescimento",a:"Desafios maiores e mentoria; preparar para movimentação em 12 meses."},{n:"Alto potencial",a:"Plano de sucessão, projetos estratégicos e plano de retenção."}],
 [{n:"Em observação",a:"Clarificar expectativas, feedback estruturado e revisão em 90 dias."},{n:"Mantenedor",a:"Desenvolvimento técnico e reconhecimento da consistência."},{n:"Alto desempenho",a:"Ampliar escopo e desenvolver competências de liderança."}],
 [{n:"Risco",a:"Plano de melhoria com metas claras; avaliar adequação ao cargo com cuidado e respeito."},{n:"Eficaz",a:"Manter engajamento e oferecer trilha técnica."},{n:"Comprometido",a:"Reconhecer, usar como multiplicador e dar visibilidade."}]
];
const nbCor = (r,c) => { const s = (2-r)+c; return s>=3?"var(--ok-soft)":s===2?"var(--accent-soft)":s===1?"var(--warn-soft)":"var(--crit-soft)"; };

/* DISC — escolha forçada (redação própria). Cada bloco: [palavra, fator] */
const DISC_BLOCOS = [
 [["Decidido","D"],["Entusiasmado","I"],["Paciente","S"],["Preciso","C"]],
 [["Direto","D"],["Comunicativo","I"],["Leal","S"],["Analítico","C"]],
 [["Competitivo","D"],["Otimista","I"],["Calmo","S"],["Cuidadoso","C"]],
 [["Ousado","D"],["Persuasivo","I"],["Cooperativo","S"],["Organizado","C"]],
 [["Assertivo","D"],["Sociável","I"],["Constante","S"],["Detalhista","C"]],
 [["Independente","D"],["Inspirador","I"],["Prestativo","S"],["Disciplinado","C"]],
 [["Desafiador","D"],["Espontâneo","I"],["Tranquilo","S"],["Criterioso","C"]],
 [["Objetivo","D"],["Expressivo","I"],["Bom ouvinte","S"],["Metódico","C"]],
 [["Determinado","D"],["Animado","I"],["Previsível","S"],["Rigoroso","C"]],
 [["Pioneiro","D"],["Carismático","I"],["Conciliador","S"],["Sistemático","C"]],
 [["Firme","D"],["Divertido","I"],["Gentil","S"],["Lógico","C"]],
 [["Rápido","D"],["Popular","I"],["Estável","S"],["Exato","C"]]
];
const DISC_INFO = {
 D:{n:"Dominância",cor:"#e0473f",f:"Foco em resultado, rapidez de decisão e enfrentamento de desafios.",a:"Pode soar impaciente ou pouco atento a detalhes e pessoas.",com:"Seja direto, traga opções e foque no resultado.",mot:"Autonomia, metas desafiadoras, poder de decisão.",est:"Perda de controle e lentidão."},
 I:{n:"Influência",cor:"#f2a31b",f:"Comunicação, entusiasmo, persuasão e construção de redes.",a:"Pode dispersar, prometer além do possível e evitar detalhes.",com:"Seja caloroso, dê espaço para ideias e reconheça publicamente.",mot:"Reconhecimento, interação, ambiente leve.",est:"Rejeição e isolamento."},
 S:{n:"Estabilidade",cor:"#14a37f",f:"Constância, cooperação, escuta e lealdade ao time.",a:"Pode resistir a mudanças rápidas e evitar conflitos necessários.",com:"Explique o porquê das mudanças, dê tempo e segurança.",mot:"Segurança, harmonia, previsibilidade.",est:"Mudanças bruscas e conflito."},
 C:{n:"Conformidade",cor:"#2f6bff",f:"Qualidade, precisão, análise e respeito a padrões.",a:"Pode ser perfeccionista e demorar para decidir sem dados.",com:"Traga dados, seja preciso e dê tempo para análise.",mot:"Qualidade, clareza de regras, especialização.",est:"Críticas ao trabalho e falta de critério."}
};

/* Biblioteca de competências (redação própria) */
const COMPETENCIAS = [
 {id:"c1",nome:"Comunicação",tipo:"Comportamental",def:"Transmite ideias com clareza e adapta a mensagem ao público.",ind:["Estrutura mensagens com início, meio e fim","Checa entendimento","Adapta linguagem ao interlocutor"]},
 {id:"c2",nome:"Trabalho em equipe",tipo:"Comportamental",def:"Colabora para objetivos comuns e compartilha informações.",ind:["Oferece ajuda","Compartilha informações relevantes","Celebra conquistas coletivas"]},
 {id:"c3",nome:"Orientação a resultados",tipo:"Resultado",def:"Foca em metas, prioriza o que gera valor e entrega no prazo.",ind:["Define prioridades","Acompanha indicadores","Cumpre prazos"]},
 {id:"c4",nome:"Liderança de pessoas",tipo:"Liderança",def:"Desenvolve, orienta e engaja a equipe para resultados.",ind:["Realiza 1:1 regulares","Dá feedback","Delega com clareza"]},
 {id:"c5",nome:"Visão estratégica",tipo:"Liderança",def:"Conecta o trabalho do time à estratégia e ao futuro do negócio.",ind:["Traduz estratégia em metas","Antecipa cenários","Prioriza iniciativas"]},
 {id:"c6",nome:"Foco no cliente",tipo:"Comportamental",def:"Entende necessidades do cliente e busca superar expectativas.",ind:["Escuta o cliente","Resolve na primeira interação","Propõe melhorias"]},
 {id:"c7",nome:"Análise de dados",tipo:"Técnica",def:"Coleta, interpreta e usa dados para decidir.",ind:["Usa planilhas e BI","Identifica padrões","Fundamenta decisões em dados"]},
 {id:"c8",nome:"Gestão de projetos",tipo:"Técnica",def:"Planeja, executa e controla entregas com escopo, prazo e custo.",ind:["Usa cronograma","Gerencia riscos","Reporta status"]},
 {id:"c9",nome:"Adaptabilidade",tipo:"Comportamental",def:"Ajusta-se a mudanças e aprende rápido.",ind:["Aceita novas formas de trabalho","Aprende com erros","Mantém desempenho em mudanças"]},
 {id:"c10",nome:"Negociação",tipo:"Técnica",def:"Busca acordos de ganho mútuo com base em interesses.",ind:["Prepara a negociação","Explora interesses","Fecha acordos sustentáveis"]},
 {id:"c11",nome:"Inovação",tipo:"Comportamental",def:"Propõe e testa ideias que geram valor.",ind:["Sugere melhorias","Prototipa","Aprende com testes"]},
 {id:"c12",nome:"Desenvolvimento de pessoas",tipo:"Liderança",def:"Cria condições para o crescimento de outros.",ind:["Conduz PDIs","Atua como mentor","Reconhece evolução"]}
];

/* Diagnóstico Organizacional SINAPSE (estrutura do anexo; redação própria) */
const DIAG_ORG = {
 id:"f_org", nome:"Diagnóstico Organizacional SINAPSE", tipo:"Diagnóstico organizacional", versao:3, status:"Publicado", tempo:"20 min",
 secoes:[
  {nome:"Liderança e estrutura",dim:"Liderança",perguntas:[
   {id:"o1",t:"A empresa tem organograma documentado e atualizado?",tipo:"snp",serv:"s_cargos"},
   {id:"o2",t:"Existe avaliação de desempenho formal com feedbacks registrados?",tipo:"snp",serv:"s_aval"},
   {id:"o3",t:"Os líderes recebem formação específica para liderar pessoas?",tipo:"snp",serv:"s_lider"},
   {id:"o4",t:"Como você avalia a forma como os erros são tratados pela liderança?",tipo:"escala5",serv:"s_lider"},
   {id:"o5",t:"Quais são hoje os principais desafios da liderança?",tipo:"texto"}]},
  {nome:"Cultura, clima e dinâmica",dim:"Cultura",perguntas:[
   {id:"o6",t:"Missão, visão e valores são conhecidos e vividos no dia a dia?",tipo:"snp",serv:"s_cultura"},
   {id:"o7",t:"Os papéis e responsabilidades estão claros para todos?",tipo:"snp",serv:"s_cargos"},
   {id:"o8",t:"Há código de conduta divulgado?",tipo:"snp",serv:"s_cultura"},
   {id:"o9",t:"Como você avalia o clima organizacional hoje?",tipo:"escala5",serv:"s_clima"},
   {id:"o10",t:"Há sinais de exaustão, afastamentos ou comunicação fora do horário?",tipo:"snp_inv",serv:"s_nr01"},
   {id:"o11",t:"Descreva o clima da empresa em 3 palavras.",tipo:"texto"}]},
  {nome:"Atração e retenção",dim:"Atração/Retenção",perguntas:[
   {id:"o12",t:"O processo de recrutamento e seleção é estruturado?",tipo:"snp",serv:"s_rs"},
   {id:"o13",t:"São feitas entrevistas de desligamento?",tipo:"snp",serv:"s_rs"},
   {id:"o14",t:"Existe plano de cargos e salários?",tipo:"snp",serv:"s_cargos"},
   {id:"o15",t:"Como você avalia a capacidade de reter talentos?",tipo:"escala5",serv:"s_aval"}]},
  {nome:"T&D e engajamento",dim:"T&D",perguntas:[
   {id:"o16",t:"Há investimento planejado em capacitação?",tipo:"snp",serv:"s_td"},
   {id:"o17",t:"Existe integração/onboarding estruturado para novos colaboradores?",tipo:"snp",serv:"s_td"},
   {id:"o18",t:"Há rituais de reconhecimento?",tipo:"snp",serv:"s_clima"},
   {id:"o19",t:"Como você avalia o engajamento das equipes?",tipo:"escala5",serv:"s_clima"}]},
  {nome:"Indicadores e negócio",dim:"Indicadores",perguntas:[
   {id:"o20",t:"Indicadores de RH (turnover, absenteísmo, horas de treinamento) são acompanhados?",tipo:"snp",serv:"s_people"},
   {id:"o21",t:"A empresa tem planejamento estratégico formal?",tipo:"snp",serv:"s_okr"},
   {id:"o22",t:"A estrutura atual está preparada para o crescimento previsto?",tipo:"escala5",serv:"s_cargos"},
   {id:"o23",t:"Quais os 3 objetivos mais importantes para os próximos 3 meses?",tipo:"texto"},
   {id:"o24",t:"Autorizo o tratamento dos dados conforme a LGPD (Lei 13.709/18).",tipo:"consent"}]}
 ]};
/* Clima / eNPS */
const FORM_CLIMA = {id:"f_clima",nome:"Pesquisa de Clima e eNPS",tipo:"Clima",versao:2,status:"Publicado",tempo:"8 min",anon:true,
 secoes:[
  {nome:"Liderança",dim:"Liderança",perguntas:[{id:"k1",t:"Meu gestor me dá feedback com frequência.",tipo:"escala5"},{id:"k2",t:"Confio nas decisões da liderança.",tipo:"escala5"}]},
  {nome:"Reconhecimento",dim:"Reconhecimento",perguntas:[{id:"k3",t:"Sinto que meu trabalho é reconhecido.",tipo:"escala5"},{id:"k4",t:"A remuneração é justa para o que faço.",tipo:"escala5"}]},
  {nome:"Desenvolvimento",dim:"Desenvolvimento",perguntas:[{id:"k5",t:"Tenho oportunidades de aprender e crescer.",tipo:"escala5"}]},
  {nome:"Bem-estar",dim:"Bem-estar",perguntas:[{id:"k6",t:"Consigo equilibrar trabalho e vida pessoal.",tipo:"escala5"}]},
  {nome:"eNPS",dim:"eNPS",perguntas:[{id:"k7",t:"De 0 a 10, quanto você recomendaria a empresa como lugar para trabalhar?",tipo:"nps"},{id:"k8",t:"O que mais faria diferença no seu dia a dia?",tipo:"texto"}]}
 ]};
const NR01_DIMS = ["Demandas","Controle","Apoio da gestão","Apoio dos colegas","Relacionamentos","Clareza de papel","Gestão de mudanças"];
const PROMPTS_IA = [
 {t:"Devolutiva de diagnóstico organizacional",ctx:"diagnostico",p:"Você é consultor sênior de RH. Com base nos resultados abaixo, escreva uma devolutiva executiva em português (máx. 250 palavras) com: leitura geral, 3 lacunas prioritárias, 3 recomendações e próximos passos."},
 {t:"Resumo executivo de ciclo 180/360",ctx:"ciclo",p:"Resuma o ciclo de avaliação abaixo para a diretoria: engajamento, distribuição por classificação, forças e prioridades do time, e 3 ações de desenvolvimento."},
 {t:"PDI a partir da avaliação",ctx:"pessoa",p:"Crie um PDI 70/20/10 para a pessoa abaixo, com 3 ações (uma de cada tipo), prazo e indicador de sucesso."},
 {t:"Proposta comercial",ctx:"cliente",p:"Escreva a seção 'Contexto e objetivo' de uma proposta de consultoria de RH para o cliente abaixo, conectando dores declaradas aos serviços sugeridos."},
 {t:"Plano de ação NR-01",ctx:"nr01",p:"Com base no mapa de riscos psicossociais abaixo, proponha um plano de ação com risco, ação, responsável sugerido e prazo, priorizando departamentos críticos."},
 {t:"E-mail de renovação de contrato",ctx:"contrato",p:"Escreva um e-mail cordial propondo a renovação do contrato abaixo, destacando resultados entregues e uma oportunidade de evolução."}
];
const REGRAS = [
 ["RN-01","Todo dado pertence a um cliente; consultas sempre filtradas por cliente."],["RN-02","Colaborador inativo mantém histórico, mas sai de novos ciclos."],
 ["RN-03","Ciclo só inicia com formulário publicado, participantes e pesos somando 100%."],["RN-04","Médias por perspectiva só aparecem com mínimo de respondentes (padrão 3; anônimas k≥5)."],
 ["RN-05","Resposta N/A não entra no cálculo."],["RN-06","Calibragem guarda nota original, calibrada, autor e justificativa."],
 ["RN-07","Resultado só é liberado ao avaliado após aprovação do consultor."],["RN-08","9 Box usa eixos e cortes por ciclo; mudanças geram nova versão."],
 ["RN-09","Formulário publicado é imutável; alteração cria nova versão."],["RN-10","Contrato vencido bloqueia novos ciclos e gera alerta de renovação."],
 ["RN-11","Todo PDI tem ao menos uma ação, responsável e prazo; revisão trimestral."],["RN-12","Dados pessoais exigem consentimento ou base legal registrada."],
 ["RN-13","Exclusão de titular anonimiza dados e preserva agregados."],["RN-14","DISC é apoio ao autoconhecimento e não é critério único de decisão."]
];
const PERMISSOES = [
 ["Carteira de clientes","CRUD","Atribuídos","Leitura","Atribuídos","—","—","—"],
 ["Contratos/financeiro","CRUD","Leitura","Leitura","—","Ver o seu","—","—"],
 ["Config. de avaliações","CRUD","CRUD","Apoio","Treinamentos","Solicitar","—","—"],
 ["Resultados individuais 360","Total","Atribuídos","—","—","Liberados","Seu time liberado","O seu liberado"],
 ["Respostas identificadas","Restrito","Restrito","—","—","—","—","—"],
 ["NR-01","Total","Atribuídos","—","—","Agregado k≥5","Agregado do departamento","—"],
 ["Documentos","CRUD","CRUD","CRUD","Compartilhados","Compartilhados","Compartilhados","—"]
];
