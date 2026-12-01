/* ================= DADOS DE EXEMPLO (fictícios) ================= */
const HOJE = new Date(); HOJE.setHours(0,0,0,0);
const iso = d => new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const addD = (n, base=HOJE) => { const d = new Date(base); d.setDate(d.getDate()+n); return iso(d); };
const addM = (n, base=HOJE) => { const d = new Date(base); d.setMonth(d.getMonth()+n); return iso(d); };
let _seed = 42; const rnd = () => (_seed = (_seed*9301+49297)%233280)/233280;
const pick = a => a[Math.floor(rnd()*a.length)];
const rint = (a,b) => a + Math.floor(rnd()*(b-a+1));
const rid = p => p + Math.floor(rnd()*1e9).toString(36);

const SERVICOS_SEED = [
 {id:"s_diag",codigo:"DHO-01",nome:"Diagnóstico Organizacional SINAPSE",categoria:"DHO",descricao:"Leitura completa de liderança, cultura, retenção, T&D e indicadores, com mapa de maturidade e plano de ação.",publico:"Diretoria e RH",objetivo:"Identificar lacunas e prioridades de gestão de pessoas",resultado:"Mapa de maturidade, relatório executivo e roadmap de 6 meses",duracao:"4 semanas",formato:"Híbrido",precoModo:"Por projeto",preco:14800,horas:48,custoHora:120,status:"Ativo",
  etapas:[{passo:"Kick-off e alinhamento",resp:"Consultor",prazo:"Semana 1",saida:"Ata e cronograma",evid:"Ata assinada"},{passo:"Aplicação do formulário SINAPSE",resp:"Analista",prazo:"Semana 1-2",saida:"Respostas",evid:"Relatório de adesão"},{passo:"Entrevistas com lideranças",resp:"Consultor",prazo:"Semana 2-3",saida:"Notas de entrevista",evid:"Registros"},{passo:"Análise e mapa de maturidade",resp:"Consultor",prazo:"Semana 3",saida:"Mapa e lacunas",evid:"Relatório"},{passo:"Devolutiva executiva",resp:"Consultor",prazo:"Semana 4",saida:"Roadmap",evid:"Aceite do cliente"}],
  entregaveis:["Relatório executivo","Mapa de maturidade por dimensão","Roadmap de 6 meses"],riscos:"Baixa adesão das lideranças",premissas:"Patrocínio da diretoria; acesso a dados de RH"},
 {id:"s_aval",codigo:"AVA-01",nome:"Avaliação de Desempenho 180°/360° SINAPSE",categoria:"Avaliações",descricao:"Implantação de ciclo de avaliação com IDS, ICP, calibragem, relatórios individuais e PDI.",publico:"Todos os colaboradores",objetivo:"Dar clareza de desempenho e alimentar o desenvolvimento",resultado:"Relatórios individuais, 9 Box e PDIs",duracao:"8 semanas",formato:"Online",precoModo:"Por participante",preco:180,horas:80,custoHora:120,status:"Ativo",
  etapas:[{passo:"Desenho do modelo e pesos",resp:"Consultor",prazo:"Semana 1",saida:"Formulário publicado",evid:"Aprovação do RH"},{passo:"Comunicação e treinamento de avaliadores",resp:"Consultor",prazo:"Semana 2",saida:"Avaliadores preparados",evid:"Lista de presença"},{passo:"Aplicação e lembretes",resp:"Analista",prazo:"Semana 3-5",saida:"Respostas",evid:"Painel de engajamento"},{passo:"Calibragem em comitê",resp:"Consultor",prazo:"Semana 6",saida:"Notas calibradas",evid:"Ata do comitê"},{passo:"Devolutivas e PDI",resp:"Gestores",prazo:"Semana 7-8",saida:"PDIs",evid:"PDIs registrados"}],
  entregaveis:["Relatórios individuais","Relatório consolidado","9 Box calibrado","PDIs"],riscos:"Viés de avaliadores",premissas:"Organograma e cargos atualizados"},
 {id:"s_cargos",codigo:"CS-01",nome:"Estruturação de Cargos, Salários e Organograma",categoria:"Cargos e Salários",descricao:"Descrição de cargos, organograma, pesquisa salarial e faixas com política de movimentação.",publico:"RH e diretoria",objetivo:"Dar clareza de papéis e equidade salarial",resultado:"Manual de cargos, organograma e tabela salarial",duracao:"10 semanas",formato:"Híbrido",precoModo:"Por projeto",preco:28500,horas:110,custoHora:120,status:"Ativo",etapas:[{passo:"Levantamento de cargos",resp:"Analista",prazo:"Semana 1-3",saida:"Inventário",evid:"Planilha validada"},{passo:"Descrições e organograma",resp:"Consultor",prazo:"Semana 4-6",saida:"Manual",evid:"Aprovação"},{passo:"Pesquisa salarial e faixas",resp:"Consultor",prazo:"Semana 7-9",saida:"Tabela",evid:"Relatório"},{passo:"Política e implantação",resp:"Consultor",prazo:"Semana 10",saida:"Política",evid:"Ata"}],entregaveis:["Manual de cargos","Organograma","Tabela salarial","Política de movimentação"],riscos:"Expectativas de reajuste",premissas:"Acesso à folha"},
 {id:"s_lider",codigo:"TD-02",nome:"Programa de Liderança para Resultados",categoria:"T&D",descricao:"Formação de líderes em 1:1, feedback, PDI, segurança psicológica e gestão por indicadores.",publico:"Líderes e gestores",objetivo:"Formar líderes que desenvolvem pessoas",resultado:"Líderes com rotina de gestão e PDI do time",duracao:"16h + 3 mentorias",formato:"Presencial",precoModo:"Por participante",preco:1450,horas:30,custoHora:150,status:"Ativo",etapas:[{passo:"Diagnóstico de liderança",resp:"Consultor",prazo:"Semana 1",saida:"Perfil do grupo",evid:"Relatório"},{passo:"Módulos presenciais",resp:"Consultor",prazo:"Semana 2-5",saida:"Plano do líder",evid:"Presença"},{passo:"Mentorias em grupo",resp:"Consultor",prazo:"Semana 6-9",saida:"Aplicação",evid:"Registros"}],entregaveis:["Material do participante","Plano de ação do líder","Relatório de eficácia"],riscos:"Agenda dos líderes",premissas:"Turmas de até 20 pessoas"},
 {id:"s_cultura",codigo:"DHO-02",nome:"Cultura e Valores na Prática",categoria:"DHO",descricao:"Revisão de missão, visão e valores com tradução em comportamentos e rituais.",publico:"Toda a empresa",objetivo:"Alinhar cultura à estratégia",resultado:"Código de cultura e rituais",duracao:"6 semanas",formato:"Híbrido",precoModo:"Por projeto",preco:18900,horas:60,custoHora:120,status:"Ativo",etapas:[],entregaveis:["Código de cultura","Matriz valor × comportamento"],riscos:"",premissas:""},
 {id:"s_clima",codigo:"CL-01",nome:"Pesquisa de Clima e eNPS",categoria:"Clima",descricao:"Pesquisa anônima com recorte por setor (k≥5), eNPS e plano de ação.",publico:"Todos os colaboradores",objetivo:"Medir engajamento e priorizar ações",resultado:"Relatório por setor e plano de ação",duracao:"4 semanas",formato:"Online",precoModo:"Por participante",preco:45,horas:24,custoHora:120,status:"Ativo",etapas:[],entregaveis:["Relatório de clima","Plano de ação"],riscos:"Baixa adesão",premissas:"Mínimo de 5 respondentes por setor"},
 {id:"s_nr01",codigo:"NR-01",nome:"Gestão de Riscos Psicossociais (NR-01)",categoria:"NR-01",descricao:"Inventário de riscos psicossociais com instrumento validado, matriz de risco e plano de ação.",publico:"Toda a empresa",objetivo:"Atender a NR-01 e cuidar da saúde mental",resultado:"Inventário, mapa de calor e plano de ação",duracao:"6 semanas",formato:"Online",precoModo:"Por participante",preco:38,horas:40,custoHora:130,status:"Ativo",etapas:[],entregaveis:["Inventário de riscos","Mapa de calor","Plano de ação"],riscos:"Confidencialidade",premissas:"Validar texto normativo vigente com o MTE"},
 {id:"s_rs",codigo:"RS-01",nome:"Recrutamento e Seleção por Competências",categoria:"R&S",descricao:"Desenho de processo seletivo, perfil da vaga, entrevistas por competências e onboarding.",publico:"RH e gestores",objetivo:"Contratar melhor e reduzir turnover inicial",resultado:"Processo seletivo estruturado",duracao:"Por vaga",formato:"Online",precoModo:"Por projeto",preco:4200,horas:20,custoHora:110,status:"Ativo",etapas:[],entregaveis:["Perfil da vaga","Shortlist","Parecer"],riscos:"",premissas:""},
 {id:"s_td",codigo:"TD-01",nome:"Estruturação de T&D e Universidade Corporativa",categoria:"T&D",descricao:"LNT, trilhas, calendário, indicadores Kirkpatrick e governança de T&D.",publico:"RH/T&D",objetivo:"Tornar o T&D estratégico",resultado:"Plano anual de T&D com indicadores",duracao:"8 semanas",formato:"Híbrido",precoModo:"Por projeto",preco:22000,horas:90,custoHora:120,status:"Ativo",etapas:[],entregaveis:["LNT","Trilhas","Plano anual"],riscos:"",premissas:""},
 {id:"s_people",codigo:"DHO-03",nome:"People Analytics e Indicadores de RH",categoria:"DHO",descricao:"Painel de indicadores de RH com turnover, absenteísmo, T&D e engajamento.",publico:"RH e diretoria",objetivo:"Decidir com dados",resultado:"Dashboard e rotina de análise",duracao:"6 semanas",formato:"Online",precoModo:"Por projeto",preco:16500,horas:56,custoHora:130,status:"Ativo",etapas:[],entregaveis:["Dashboard","Dicionário de indicadores"],riscos:"",premissas:""},
 {id:"s_okr",codigo:"EST-01",nome:"OKR Essencial e Planejamento Estratégico",categoria:"Palestras",descricao:"Workshop e implantação de OKRs com cadência de check-ins.",publico:"Diretoria e gestores",objetivo:"Alinhar estratégia e execução",resultado:"OKRs publicados e ritos",duracao:"8h + 3 meses",formato:"Híbrido",precoModo:"Por projeto",preco:12000,horas:36,custoHora:150,status:"Ativo",etapas:[],entregaveis:["OKRs","Painel"],riscos:"",premissas:""},
 {id:"s_disc",codigo:"AVA-02",nome:"Mapeamento DISC de Equipes",categoria:"Avaliações",descricao:"Aplicação DISC, relatórios individuais, mapa do time e workshop de comunicação.",publico:"Times e lideranças",objetivo:"Autoconhecimento e comunicação",resultado:"Relatórios e mapa do time",duracao:"2 semanas",formato:"Online",precoModo:"Por participante",preco:120,horas:12,custoHora:120,status:"Ativo",etapas:[],entregaveis:["Relatórios DISC","Mapa do time"],riscos:"Uso como critério único (vedado)",premissas:"Instrumento próprio/licenciado"},
 {id:"s_mentoria",codigo:"MEN-01",nome:"Mentoria de Líderes Executivos",categoria:"Mentoria",descricao:"Sessões individuais com plano de desenvolvimento executivo.",publico:"Executivos",objetivo:"Acelerar a evolução de líderes",resultado:"Plano de desenvolvimento executivo",duracao:"6 encontros",formato:"Online",precoModo:"Mensalidade",preco:3200,horas:8,custoHora:200,status:"Ativo",etapas:[],entregaveis:["Plano executivo"],riscos:"",premissas:""}
];

const NOMES = ["Ana Ribeiro","Bruno Castro","Camila Nunes","Diego Moreira","Eduarda Lima","Felipe Rocha","Gabriela Teixeira","Henrique Alves","Isabela Duarte","João Pedro Melo","Karina Souza","Lucas Martins","Mariana Prado","Nícolas Freitas","Olívia Barros","Paulo Henrique Dias","Rafaela Campos","Samuel Pires","Tatiane Gomes","Vinícius Araújo","Yasmin Correia","Thiago Mendes","Letícia Cardoso","Rodrigo Farias","Juliana Pacheco","Marcelo Viana","Patrícia Lopes","André Batista"];

function seedState(){
  _seed = 42;
  const clientes = [
   {id:"cl1",razao:"Vértice Logística Integrada S.A.",fantasia:"Vértice Logística",cnpj:"12.345.678/0001-90",segmento:"Logística",porte:"Grande",colab:640,tempoMercado:22,cidade:"Contagem",uf:"MG",status:"Ativo",consultor:"Carlos Silva Jr",nps:9,tags:["Recorrente","Estratégico"],respLegal:"Roberto Andrade",contato:"Luciana Faria",whats:"(31) 98888-1001",email:"rh@vertice.exemplo",regime:"Lucro Real",sindicato:"SETCEMG",obs:"Expansão para 2 novos CDs em 2027.",dores:"Alto turnover operacional e líderes sem preparo",cor:"#2f6bff"},
   {id:"cl2",razao:"Clínica Santa Aurora Ltda.",fantasia:"Santa Aurora",cnpj:"23.456.789/0001-01",segmento:"Saúde",porte:"Médio",colab:210,tempoMercado:15,cidade:"Belo Horizonte",uf:"MG",status:"Ativo",consultor:"Marina Costa",nps:10,tags:["NR-01"],respLegal:"Dra. Helena Prates",contato:"Fábio Neves",whats:"(31) 97777-2002",email:"pessoas@santaaurora.exemplo",regime:"Lucro Presumido",sindicato:"SINDHOMG",obs:"",dores:"Exaustão das equipes de enfermagem e plantões",cor:"#14a37f"},
   {id:"cl3",razao:"Metalúrgica Horizonte Indústria e Comércio Ltda.",fantasia:"Metalúrgica Horizonte",cnpj:"34.567.890/0001-12",segmento:"Indústria",porte:"Grande",colab:480,tempoMercado:38,cidade:"Betim",uf:"MG",status:"Ativo",consultor:"Carlos Silva Jr",nps:7,tags:["Avaliação 180"],respLegal:"José Horizonte Filho",contato:"Sandra Mello",whats:"(31) 96666-3003",email:"dho@horizonte.exemplo",regime:"Lucro Real",sindicato:"Sindimetal",obs:"Sucessão familiar em andamento.",dores:"Falta de sucessores e cargos desatualizados",cor:"#e0473f"},
   {id:"cl4",razao:"TechNova Software Ltda.",fantasia:"TechNova",cnpj:"45.678.901/0001-23",segmento:"Tecnologia",porte:"Pequeno",colab:85,tempoMercado:6,cidade:"Nova Lima",uf:"MG",status:"Ativo",consultor:"Marina Costa",nps:8,tags:["Startup"],respLegal:"Pedro Lago",contato:"Bia Rezende",whats:"(31) 95555-4004",email:"people@technova.exemplo",regime:"Simples Nacional",sindicato:"SINDINFOR",obs:"",dores:"Crescimento rápido sem estrutura de cargos",cor:"#8a5cf6"},
   {id:"cl5",razao:"Rede Sabor & Cia Alimentação Ltda.",fantasia:"Sabor & Cia",cnpj:"56.789.012/0001-34",segmento:"Varejo/Alimentação",porte:"Médio",colab:320,tempoMercado:11,cidade:"Belo Horizonte",uf:"MG",status:"Prospect",consultor:"Carlos Silva Jr",nps:null,tags:["Lead quente"],respLegal:"Carla Sabóia",contato:"Igor Pena",whats:"(31) 94444-5005",email:"rh@saborecia.exemplo",regime:"Lucro Presumido",sindicato:"SINDHORB",obs:"",dores:"Onboarding fraco nas lojas",cor:"#f2a31b"}
  ];
  const contatos = [];
  clientes.forEach(c => { contatos.push({id:rid("ct"),cliente:c.id,nome:c.contato,cargo:"Gerente de RH",email:c.email,whats:c.whats,papel:"Ponto de contato"},{id:rid("ct"),cliente:c.id,nome:c.respLegal,cargo:"Diretor(a)",email:"diretoria@"+c.email.split("@")[1],whats:"",papel:"Responsável legal / Sponsor"}); });

  const SETORES = {cl1:["Operações","Armazém","Transporte","Comercial","Administrativo"],cl2:["Enfermagem","Recepção","Administrativo","Clínico"],cl3:["Produção","Manutenção","Qualidade","Comercial","Administrativo"],cl4:["Engenharia","Produto","Customer Success","Administrativo"],cl5:["Lojas","Cozinha central","Administrativo"]};
  const setores = [], colaboradores = [];
  const CARGOS_BASE = [["Analista","Pleno"],["Assistente","Júnior"],["Supervisor(a)","Liderança"],["Coordenador(a)","Liderança"],["Especialista","Sênior"],["Operador(a)","Júnior"]];
  let ni = 0;
  clientes.forEach(c => {
    SETORES[c.id].forEach((s,si) => {
      const sid = c.id+"_s"+si;
      setores.push({id:sid,cliente:c.id,nome:s,pai:"",gestor:"",cc:"CC-"+(100+si*10),headPrev:rint(8,60),headReal:0});
      if (c.status==="Prospect") return;
      const n = c.id==="cl2"&&si===1 ? 4 : rint(3,5);
      let gestorId = "";
      for (let k=0;k<n;k++){
        const nome = NOMES[ni++ % NOMES.length], lider = k===0;
        const cb = lider ? CARGOS_BASE[pick([2,3])] : CARGOS_BASE[pick([0,1,4,5])];
        const id = rid("p");
        colaboradores.push({id,cliente:c.id,nome:nome,email:nome.toLowerCase().split(" ")[0]+"@"+c.email.split("@")[1],cargo:cb[0]+" "+(lider?"de "+s:""),nivel:cb[1],setor:sid,gestor:lider?"":gestorId,admissao:addD(-rint(120,3200)),vinculo:pick(["CLT","CLT","CLT","PJ","Estágio"]),status:"Ativo",lider});
        if (lider){ gestorId = id; setores[setores.length-1].gestor = id; }
      }
      setores[setores.length-1].headReal = n;
    });
  });

  /* Contratos */
  const contratos = [
   {id:"ct1",numero:"CA-2026-014",cliente:"cl1",servicos:["s_aval","s_lider"],tipo:"Recorrente",valor:86400,mensal:7200,inicio:addM(-10),fim:addD(24),renovAuto:false,reajuste:"IPCA",status:"Assinado",horasPrev:220,horasUsadas:188,sla:"Resposta em 48h",multa:"10%",lgpd:"Consultor operador; cliente controlador",foro:"Belo Horizonte/MG"},
   {id:"ct2",numero:"CA-2026-021",cliente:"cl2",servicos:["s_nr01","s_clima"],tipo:"Projeto",valor:24600,mensal:0,inicio:addM(-3),fim:addM(3),renovAuto:false,reajuste:"IPCA",status:"Assinado",horasPrev:64,horasUsadas:30,sla:"",multa:"10%",lgpd:"Consultor operador",foro:"Belo Horizonte/MG"},
   {id:"ct3",numero:"CA-2026-009",cliente:"cl3",servicos:["s_aval","s_cargos"],tipo:"Projeto",valor:58900,mensal:0,inicio:addM(-6),fim:addD(55),renovAuto:false,reajuste:"IGP-M",status:"Assinado",horasPrev:190,horasUsadas:162,sla:"",multa:"10%",lgpd:"Consultor operador",foro:"Betim/MG"},
   {id:"ct4",numero:"CA-2026-030",cliente:"cl4",servicos:["s_mentoria","s_disc"],tipo:"Recorrente",valor:38400,mensal:3200,inicio:addM(-2),fim:addM(10),renovAuto:true,reajuste:"IPCA",status:"Assinado",horasPrev:96,horasUsadas:18,sla:"",multa:"",lgpd:"Consultor operador",foro:"Nova Lima/MG"},
   {id:"ct5",numero:"CA-2026-033",cliente:"cl1",servicos:["s_nr01"],tipo:"Projeto",valor:24320,mensal:0,inicio:addD(10),fim:addM(3,new Date(Date.now()+10*864e5)),renovAuto:false,reajuste:"IPCA",status:"Em assinatura",horasPrev:40,horasUsadas:0,sla:"",multa:"10%",lgpd:"Consultor operador",foro:"Belo Horizonte/MG"}
  ];
  contratos.forEach(c => {
    c.parcelas = []; c.aditivos = []; c.hash = "";
    c.signatarios = [{nome:"Carlos Silva Jr (Conexão Ágil)",status:"Assinado"},{nome:clientes.find(x=>x.id===c.cliente).respLegal,status:c.status==="Assinado"?"Assinado":"Pendente"}];
    const n = c.tipo==="Recorrente" ? 6 : 3; const v = Math.round(c.valor/(c.tipo==="Recorrente"?12:3));
    for (let i=0;i<n;i++){ const dt = c.tipo==="Recorrente" ? addM(i-3) : addM(i*1-1, new Date(c.inicio)); c.parcelas.push({id:rid("pa"),data:dt,valor:v,marco:c.tipo==="Recorrente"?"Mensalidade":["Assinatura","Entrega diagnóstico","Encerramento"][i],nf:new Date(dt)<HOJE?"NF "+rint(1200,1900):"",status:new Date(dt)<HOJE?(rnd()<.15?"Atrasado":"Pago"):"A vencer"}); }
  });
  contratos[0].aditivos.push({data:addM(-4),motivo:"Inclusão de turma extra de liderança",novoValor:86400,novoFim:contratos[0].fim,aprovador:"Roberto Andrade",anterior:79200});

  /* CRM */
  const oportunidades = [
   {id:"op1",empresa:"Sabor & Cia",cliente:"cl5",contato:"Igor Pena",cargo:"Coordenador de RH",etapa:"Proposta",valor:32000,prob:50,dataPrev:addD(18),origem:"Indicação",resp:"Carlos Silva Jr",dor:"Onboarding fraco e turnover nas lojas",servicos:["s_td","s_rs"],concorrente:"Consultoria local",interacoes:[{data:addD(-12),tipo:"Reunião",txt:"Diagnóstico inicial com a diretoria."},{data:addD(-3),tipo:"E-mail",txt:"Proposta v1 enviada."}]},
   {id:"op2",empresa:"Clínica Santa Aurora",cliente:"cl2",contato:"Fábio Neves",cargo:"Gerente de Pessoas",etapa:"Negociação",valor:21600,prob:70,dataPrev:addD(9),origem:"Upsell",resp:"Marina Costa",dor:"Lideranças de enfermagem sem formação",servicos:["s_lider"],concorrente:"",interacoes:[{data:addD(-6),tipo:"Reunião",txt:"Ajuste de escopo para 2 turmas."}]},
   {id:"op3",empresa:"Construtora Alicerce",cliente:"",contato:"Renata Brito",cargo:"Diretora Administrativa",etapa:"Qualificação",valor:45000,prob:20,dataPrev:addD(45),origem:"LinkedIn",resp:"Carlos Silva Jr",dor:"Sem plano de cargos e salários",servicos:["s_cargos"],concorrente:"",interacoes:[{data:addD(-2),tipo:"Ligação",txt:"Primeiro contato, agendar diagnóstico."}]},
   {id:"op4",empresa:"Farmácias Vida+",cliente:"",contato:"Otávio Reis",cargo:"Head de RH",etapa:"Lead",valor:18000,prob:10,dataPrev:addD(60),origem:"Palestra",resp:"Marina Costa",dor:"Clima ruim nas lojas",servicos:["s_clima"],concorrente:"",interacoes:[]},
   {id:"op5",empresa:"Metalúrgica Horizonte",cliente:"cl3",contato:"Sandra Mello",cargo:"Gerente de DHO",etapa:"Diagnóstico inicial",valor:26000,prob:35,dataPrev:addD(30),origem:"Upsell",resp:"Carlos Silva Jr",dor:"Sucessão e formação de líderes",servicos:["s_lider","s_mentoria"],concorrente:"",interacoes:[{data:addD(-1),tipo:"Reunião",txt:"Apresentado 9 Box do ciclo; interesse em programa de sucessão."}]},
   {id:"op6",empresa:"TechNova",cliente:"cl4",contato:"Bia Rezende",cargo:"People Lead",etapa:"Ganho",valor:38400,prob:100,dataPrev:addD(-60),origem:"Indicação",resp:"Marina Costa",dor:"Crescimento sem estrutura",servicos:["s_mentoria","s_disc"],concorrente:"",interacoes:[]},
   {id:"op7",empresa:"Hotel Serra Azul",cliente:"",contato:"Lúcia Matos",cargo:"Gerente Geral",etapa:"Perdido",valor:15000,prob:0,dataPrev:addD(-20),origem:"Site",resp:"Carlos Silva Jr",dor:"Treinamento de atendimento",servicos:["s_td"],concorrente:"Plataforma EAD",motivoPerda:"Preço",interacoes:[]}
  ];
  const propostas = [{id:"pr1",numero:"PROP-2026-041",oport:"op1",cliente:"cl5",empresa:"Sabor & Cia",versao:1,itens:[{serv:"s_td",qtd:1,preco:22000},{serv:"s_rs",qtd:2,preco:4200}],escopo:"Estruturação de onboarding e trilhas para lojas; 2 processos seletivos de gerentes.",premissas:"Acesso às lojas piloto",prazo:"10 semanas",validade:addD(15),condicoes:"40% na assinatura, 60% em 2 parcelas",status:"Enviada",data:addD(-3)}];

  /* Projetos */
  const mkT = (t,r,v,p,s) => ({id:rid("t"),titulo:t,resp:r,venc:addD(v),prio:p,status:s});
  const projetos = [
   {id:"pj1",nome:"Ciclo SINAPSE 180° 2026",cliente:"cl1",contrato:"ct1",servico:"s_aval",fase:"Execução",avanco:68,inicio:addM(-2),prazo:addD(20),risco:"Médio",resp:"Carlos Silva Jr",tarefas:[mkT("Enviar lembretes aos avaliadores atrasados","Ana (Analista)",1,"Alta","A fazer"),mkT("Preparar comitê de calibragem","Carlos Silva Jr",8,"Alta","Em andamento"),mkT("Publicar formulário de lideranças","Carlos Silva Jr",-10,"Média","Concluída")],atas:[{data:addD(-7),tipo:"Reunião de status",duracao:60,resumo:"Engajamento em 74%. Gestores do armazém atrasados.",acoes:"RH reforça comunicação até sexta."}]},
   {id:"pj2",nome:"Inventário NR-01 Santa Aurora",cliente:"cl2",contrato:"ct2",servico:"s_nr01",fase:"Diagnóstico",avanco:45,inicio:addM(-1),prazo:addD(40),risco:"Baixo",resp:"Marina Costa",tarefas:[mkT("Validar instrumento com o SESMT","Marina Costa",3,"Alta","Em andamento"),mkT("Gerar tokens por setor","Ana (Analista)",5,"Média","A fazer")],atas:[]},
   {id:"pj3",nome:"Cargos e Salários Horizonte",cliente:"cl3",contrato:"ct3",servico:"s_cargos",fase:"Entrega",avanco:85,inicio:addM(-5),prazo:addD(-3),risco:"Alto",resp:"Carlos Silva Jr",tarefas:[mkT("Validar tabela salarial com diretoria","Carlos Silva Jr",-2,"Alta","Em andamento"),mkT("Simular impacto na folha","Ana (Analista)",2,"Alta","A fazer")],atas:[{data:addD(-14),tipo:"Comitê",duracao:90,resumo:"Faixas aprovadas com ajustes em Manutenção.",acoes:"Consultor revisa 4 cargos."}]},
   {id:"pj4",nome:"Mentoria executiva TechNova",cliente:"cl4",contrato:"ct4",servico:"s_mentoria",fase:"Execução",avanco:30,inicio:addM(-2),prazo:addM(8),risco:"Baixo",resp:"Marina Costa",tarefas:[mkT("Sessão 3 com CEO","Marina Costa",6,"Média","A fazer")],atas:[]},
   {id:"pj5",nome:"Liderança para Resultados — Turma 2",cliente:"cl1",contrato:"ct1",servico:"s_lider",fase:"Planejamento",avanco:10,inicio:addD(5),prazo:addM(2),risco:"Baixo",resp:"Carlos Silva Jr",tarefas:[mkT("Fechar lista de participantes","Luciana Faria (cliente)",4,"Média","A fazer")],atas:[]}
  ];
  const horas = [];
  for (let i=0;i<26;i++){ const p = pick(projetos.slice(0,4)); horas.push({id:rid("h"),data:addD(-rint(0,40)),projeto:p.id,horas:pick([1,1.5,2,3,4]),faturavel:rnd()<.85,desc:pick(["Reunião com RH","Análise de dados","Preparação de material","Workshop","Entrevistas","Relatório"])}); }
  const agenda = [
   {id:rid("a"),data:addD(0),hora:"09:00",titulo:"Status semanal — Ciclo SINAPSE",tipo:"Reunião",cliente:"cl1",local:"Google Meet"},
   {id:rid("a"),data:addD(0),hora:"14:30",titulo:"Devolutiva cargos (diretoria)",tipo:"Sessão",cliente:"cl3",local:"Presencial — Betim"},
   {id:rid("a"),data:addD(1),hora:"10:00",titulo:"Mentoria CEO — sessão 3",tipo:"Mentoria",cliente:"cl4",local:"Zoom"},
   {id:rid("a"),data:addD(2),hora:"08:30",titulo:"Workshop Liderança — Módulo 1",tipo:"Workshop",cliente:"cl1",local:"CD Contagem"},
   {id:rid("a"),data:addD(4),hora:"16:00",titulo:"Reunião de negociação — Santa Aurora",tipo:"Comercial",cliente:"cl2",local:"Teams"}
  ];

  /* Ciclos de avaliação SINAPSE 180 */
  const ciclos = [];
  [["cl1","Ciclo SINAPSE 180° 2026","Em andamento"],["cl3","Avaliação 180° Horizonte 2026","Calibragem"]].forEach(([cid,nome,st],ix) => {
    const parts = colaboradores.filter(p=>p.cliente===cid);
    const av = {};
    parts.forEach((p,pi) => {
      const base = 2.2 + rnd()*2.4; const viesAuto = rnd()*.9;
      const g = {}, a = {};
      SINAPSE.forEach(d => { g[d.id] = Math.max(1,Math.min(5,+(base+(rnd()-.5)*1.4).toFixed(1))); a[d.id] = Math.max(1,Math.min(5,+(g[d.id]+viesAuto-.2+(rnd()-.5)).toFixed(1))); });
      const recebeu = ix===1 || pi%4!==3;
      av[p.id] = {gestor:recebeu?g:null, auto:(ix===1||pi%5!==4)?a:null, calib:null, liberado:false, potencial:pick([1,2,2,3]), comentarios:recebeu?[pick(["Muito comprometido com o time.","Precisa dar mais feedback à equipe.","Referência técnica no setor.","Pode assumir mais responsabilidades.","Melhorar a organização da rotina."])]:[]};
    });
    ciclos.push({id:"cy"+(ix+1),nome,cliente:cid,tipo:"180°",modelo:"SINAPSE 180°",periodo:"Jan-Dez 2026",prazo:ix===0?addD(6):addD(-5),pesos:{gestor:70,auto:30,pares:0,sub:0},status:st,participantes:parts.map(p=>p.id),av,minRespondentes:3});
  });

  const disc = colaboradores.filter(p=>["cl4","cl1"].includes(p.cliente)).slice(0,14).map(p => {
    const v = [rnd(),rnd(),rnd(),rnd()].map(x=>Math.round(x*60+20)); return {id:rid("d"),colab:p.id,cliente:p.cliente,data:addD(-rint(5,90)),D:v[0],I:v[1],S:v[2],C:v[3]};
  });

  const cargos = [
   {id:"cg1",cliente:"cl3",nome:"Supervisor(a) de Produção",nivel:"Liderança",cbo:"3101-05",faixaMin:6200,faixaMid:7400,faixaMax:8600,comps:{c3:4,c4:4,c8:3,c2:4,c9:3}},
   {id:"cg2",cliente:"cl3",nome:"Analista de Qualidade",nivel:"Pleno",cbo:"3912-05",faixaMin:4300,faixaMid:5100,faixaMax:5900,comps:{c7:4,c3:3,c1:3,c2:3,c9:3}},
   {id:"cg3",cliente:"cl1",nome:"Coordenador(a) de Operações",nivel:"Liderança",cbo:"1416-10",faixaMin:8200,faixaMid:9800,faixaMax:11400,comps:{c4:4,c5:3,c3:5,c7:3,c1:4}},
   {id:"cg4",cliente:"cl4",nome:"Engenheiro(a) de Software",nivel:"Sênior",cbo:"2124-05",faixaMin:11000,faixaMid:13500,faixaMax:16000,comps:{c11:4,c7:4,c2:4,c9:4,c1:3}}
  ];
  const salarios = colaboradores.filter(p=>p.cliente==="cl3").slice(0,6).map((p,i)=>({colab:p.id,cargo:i%2?"cg2":"cg1",salario:i%2?rint(4000,6100):rint(5900,8900)}));

  const treinamentos = [
   {id:rid("tr"),cliente:"cl1",tema:"Liderança para Resultados — Turma 1",carga:16,instrutor:"Carlos Silva Jr",modalidade:"Presencial",custo:21750,data:addD(-40),competencia:"c4",inscritos:18,presentes:16,reacao:9.1,aprendizagem:82,comportamento:68,resultado:"Turnover do armazém -4 p.p.",obrig:false,validade:""},
   {id:rid("tr"),cliente:"cl1",tema:"NR-11 Operação de empilhadeiras",carga:8,instrutor:"Parceiro técnico",modalidade:"Presencial",custo:4800,data:addD(-70),competencia:"c8",inscritos:24,presentes:24,reacao:8.4,aprendizagem:90,comportamento:null,resultado:"",obrig:true,validade:addD(30)},
   {id:rid("tr"),cliente:"cl2",tema:"Comunicação não violenta para equipes de saúde",carga:6,instrutor:"Marina Costa",modalidade:"Híbrido",custo:6200,data:addD(12),competencia:"c1",inscritos:30,presentes:0,reacao:null,aprendizagem:null,comportamento:null,resultado:"",obrig:false,validade:""},
   {id:rid("tr"),cliente:"cl3",tema:"Feedback e 1:1 para supervisores",carga:8,instrutor:"Carlos Silva Jr",modalidade:"Presencial",custo:9800,data:addD(-15),competencia:"c4",inscritos:14,presentes:13,reacao:9.4,aprendizagem:78,comportamento:null,resultado:"",obrig:false,validade:""},
   {id:rid("tr"),cliente:"cl4",tema:"Gestão de produto orientada a dados",carga:12,instrutor:"Parceiro",modalidade:"Online",custo:7400,data:addD(-25),competencia:"c7",inscritos:12,presentes:11,reacao:8.8,aprendizagem:74,comportamento:60,resultado:"",obrig:false,validade:""}
  ];
  const pdis = colaboradores.filter(p=>["cl1","cl3"].includes(p.cliente)).slice(0,9).map((p,i) => ({id:rid("pdi"),colab:p.id,cliente:p.cliente,competencia:pick(["c1","c4","c3","c7","c9"]),objetivo:pick(["Conduzir 1:1 quinzenais com o time","Apresentar indicadores do setor mensalmente","Melhorar a organização da rotina","Assumir a gestão de um projeto de melhoria"]),acoes:[{txt:"Projeto prático no setor",tipo:70,prazo:addD(rint(20,90)),status:pick(["A fazer","Em andamento","Concluída"])},{txt:"Mentoria com líder sênior",tipo:20,prazo:addD(rint(20,90)),status:pick(["A fazer","Em andamento"])},{txt:"Curso de "+pick(["comunicação","Excel avançado","liderança","gestão do tempo"]),tipo:10,prazo:addD(rint(20,90)),status:pick(["A fazer","Concluída"])}],resp:"Gestor imediato",status:"Ativo",revisao:addD(rint(-10,60))}));

  const clima = [
   {cliente:"cl1",ciclo:"2026-Q3",resp:412,convidados:560,enps:{prom:38,neut:34,detr:28},dims:{"Liderança":3.4,"Reconhecimento":2.9,"Desenvolvimento":3.2,"Bem-estar":3.1},hist:[12,6,10]},
   {cliente:"cl2",ciclo:"2026-Q3",resp:168,convidados:200,enps:{prom:44,neut:31,detr:25},dims:{"Liderança":3.6,"Reconhecimento":3.3,"Desenvolvimento":3.5,"Bem-estar":2.6},hist:[15,18,19]},
   {cliente:"cl3",ciclo:"2026-Q2",resp:301,convidados:470,enps:{prom:30,neut:36,detr:34},dims:{"Liderança":3.0,"Reconhecimento":2.7,"Desenvolvimento":2.9,"Bem-estar":3.3},hist:[-8,-2,-4]},
   {cliente:"cl4",ciclo:"2026-Q3",resp:74,convidados:85,enps:{prom:58,neut:30,detr:12},dims:{"Liderança":4.1,"Reconhecimento":3.8,"Desenvolvimento":4.2,"Bem-estar":3.5},hist:[40,42,46]}
  ];
  const nr01 = [
   {cliente:"cl2",instrumento:"HSE Management Standards",data:addD(-8),versao:2,setores:[{nome:"Enfermagem",n:62,v:[3.8,2.4,2.9,3.4,3.0,3.6,2.5]},{nome:"Recepção",n:4,v:[3.1,3.0,3.2,3.6,3.5,3.8,3.0]},{nome:"Administrativo",n:21,v:[2.6,3.4,3.5,3.7,3.6,3.9,3.1]},{nome:"Clínico",n:38,v:[3.5,2.9,3.1,3.5,3.2,3.4,2.8]}],
    acoes:[{risco:"Demandas elevadas — Enfermagem",acao:"Revisar dimensionamento de plantões",resp:"Coordenação de Enfermagem",prazo:addD(30),status:"Em andamento"},{risco:"Baixo controle — Enfermagem",acao:"Escala participativa e pausas programadas",resp:"RH + Enfermagem",prazo:addD(45),status:"A fazer"}]},
   {cliente:"cl1",instrumento:"COPSOQ II (versão curta)",data:addD(-30),versao:1,setores:[{nome:"Operações",n:120,v:[3.4,2.8,3.0,3.5,3.1,3.2,2.7]},{nome:"Armazém",n:210,v:[3.9,2.3,2.6,3.3,2.8,3.0,2.4]},{nome:"Transporte",n:95,v:[3.6,2.6,2.7,3.1,3.0,3.3,2.9]},{nome:"Comercial",n:28,v:[3.2,3.4,3.3,3.6,3.5,3.7,3.2]}],acoes:[]}
  ];
  const documentos = [
   {id:rid("doc"),cliente:"cl1",nome:"Contrato CA-2026-014.pdf",tipo:"Contrato",versao:2,permissao:"Compartilhado",data:addM(-4)},
   {id:rid("doc"),cliente:"cl1",nome:"Relatório consolidado SINAPSE (prévia).pdf",tipo:"Relatório",versao:1,permissao:"Interno",data:addD(-5)},
   {id:rid("doc"),cliente:"cl3",nome:"Manual de cargos v3.docx",tipo:"Entregável",versao:3,permissao:"Compartilhado",data:addD(-12)},
   {id:rid("doc"),cliente:"cl2",nome:"Inventário NR-01 v2.pdf",tipo:"Relatório",versao:2,permissao:"Compartilhado",data:addD(-8)},
   {id:rid("doc"),cliente:"",nome:"Política de Privacidade da Consultoria v4.pdf",tipo:"Política",versao:4,permissao:"Interno",data:addM(-6)}
  ];
  const entregaveis = [
   {id:rid("e"),cliente:"cl3",projeto:"pj3",nome:"Tabela salarial 2027",versao:2,status:"Aguardando aprovação",aprovador:"",data:addD(-2)},
   {id:rid("e"),cliente:"cl1",projeto:"pj1",nome:"Formulário SINAPSE — Lideranças",versao:1,status:"Aprovado",aprovador:"Luciana Faria",data:addD(-30)},
   {id:rid("e"),cliente:"cl2",projeto:"pj2",nome:"Plano de comunicação NR-01",versao:1,status:"Aguardando aprovação",aprovador:"",data:addD(-1)}
  ];
  const usuarios = [
   {id:"u1",nome:"Carlos Silva Jr",email:"carlos@nexusconsulting.exemplo",perfil:"Dono",clientes:"Todos",mfa:true,ultimo:addD(0)},
   {id:"u2",nome:"Marina Costa",email:"marina@conexaoagil.exemplo",perfil:"Consultor",clientes:"Santa Aurora, TechNova",mfa:true,ultimo:addD(-1)},
   {id:"u3",nome:"Ana Souza",email:"ana@conexaoagil.exemplo",perfil:"Analista",clientes:"Todos (operacional)",mfa:false,ultimo:addD(-2)},
   {id:"u4",nome:"Luciana Faria",email:"rh@vertice.exemplo",perfil:"RH Cliente",clientes:"Vértice Logística",mfa:true,ultimo:addD(-3)}
  ];
  const consentimentos = colaboradores.slice(0,8).map(p => ({titular:p.nome,cliente:p.cliente,finalidade:"Avaliação de desempenho e desenvolvimento",versao:"Termo v2.1",data:addD(-rint(10,90)),ip:"177.12."+rint(1,250)+"."+rint(1,250),base:"Execução de contrato / legítimo interesse"}));
  const auditoria = [
   {data:new Date(Date.now()-36e5*3).toISOString(),user:"Carlos Silva Jr",acao:"Visualizou respostas identificadas",obj:"Ciclo SINAPSE 180° 2026",just:"Preparação do comitê de calibragem"},
   {data:new Date(Date.now()-36e5*26).toISOString(),user:"Marina Costa",acao:"Exportou relatório NR-01",obj:"Santa Aurora v2",just:""},
   {data:new Date(Date.now()-36e5*50).toISOString(),user:"Ana Souza",acao:"Importou colaboradores (CSV)",obj:"Metalúrgica Horizonte",just:""}
  ];
  const aplicacoes = [
   {id:"ap1",form:"f_org",cliente:"cl5",data:addD(-10),resp:{o1:"Não",o2:"Parcial",o3:"Não",o4:2,o5:"Gerentes de loja promovidos sem preparo.",o6:"Parcial",o7:"Não",o8:"Sim",o9:3,o10:"Sim",o11:"corrido, amigável, instável",o12:"Parcial",o13:"Não",o14:"Não",o15:2,o16:"Não",o17:"Não",o18:"Parcial",o19:3,o20:"Não",o21:"Parcial",o22:2,o23:"Reduzir turnover; padronizar onboarding; formar gerentes",o24:"Sim"}},
   {id:"ap2",form:"f_td",cliente:"cl1",data:addD(-20),resp:{est_q1:3,est_q2:2,est_q3:3,proc_q1:2,proc_q2:2,proc_q3:1,cont_q1:3,cont_q2:3,cont_q3:2,tec_q1:3,tec_q2:2,tec_q3:1,eng_q1:2,eng_q2:3,eng_q3:2,perf_q1:2,perf_q2:1,perf_q3:1,orc_q1:3,orc_q2:2,orc_q3:3,cult_q1:3,cult_q2:2,cult_q3:2}}
  ];
  const ninebox = []; // derivado dos ciclos + ajustes de comitê
  const formularios = [];
  const feedbacks = [{id:rid("fb"),colab:colaboradores[1].id,cliente:"cl1",data:addD(-6),topicos:"Metas do trimestre; rotina de 1:1",acoes:"Apresentar painel semanal",humor:"Positivo"}];
  const mentorias = [{id:rid("m"),mentor:"Carlos Silva Jr",mentorado:"Pedro Lago (CEO)",cliente:"cl4",objetivo:"Estruturar o time de liderança para escalar",sessoes:6,realizadas:2,horas:4}];
  return {v:2,updatedAt:0,exemplo:true,tenant:{nome:"Conexão Ágil",consultor:"Carlos Silva Jr"},perfil:"Dono",clienteSel:"",
    clientes,contatos,setores,colaboradores,servicos:JSON.parse(JSON.stringify(SERVICOS_SEED)),oportunidades,propostas,contratos,projetos,horas,agenda,ciclos,disc,cargos,salarios,treinamentos,pdis,clima,nr01,documentos,entregaveis,usuarios,consentimentos,auditoria,aplicacoes,ninebox,formularios,feedbacks,mentorias,npsConsultor:[10,9,9,8,10,7,9]};
}
