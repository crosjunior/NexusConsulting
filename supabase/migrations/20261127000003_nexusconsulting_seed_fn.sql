-- =====================================================================
-- NexusConsulting · Dados de demonstração (opcional)
-- Uso, depois de criar sua conta no app (você vira "dono" de uma consultoria):
--   select public.seed_demo_data((select tenant_id from public.profiles where email = 'SEU_EMAIL'));
-- =====================================================================
create or replace function public.seed_demo_data(p_tenant uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  cl uuid[] := '{}'; c uuid; u uuid; e uuid; s uuid; sv uuid[] := '{}'; ct uuid; pj uuid; i uuid; sec uuid; q uuid; q2 uuid; r uuid; cp uuid; v int;
  nomes text[] := array['Ana Ribeiro','Bruno Alves','Carla Mendes','Diego Rocha','Elisa Prado','Fábio Neves','Gabriela Lima','Hugo Martins','Isabela Costa','João Pedro Dias','Karen Souza','Lucas Ferreira','Mariana Lopes','Nicolas Araújo','Olívia Santos','Paulo Henrique','Quésia Moura','Rafael Teixeira','Sabrina Melo','Tiago Barros'];
  unidades text[] := array['Operação','Administrativo','Comercial','Liderança'];
  k int; n int; resp jsonb; un text; bias numeric; qrow record;
begin
  if p_tenant is null then raise exception 'Informe o tenant_id.'; end if;
  if exists (select 1 from clients where tenant_id = p_tenant) then return 'Tenant já possui dados — seed ignorado.'; end if;
  perform setseed(0.42);
  update tenants set nome = 'Conexão Ágil', consultor_principal = coalesce(consultor_principal,'Carlos Silva Jr') where id = p_tenant;
  perform seed_tenant_defaults(p_tenant);

  -- clientes
  insert into clients (tenant_id, razao_social, nome_fantasia, cnpj, segmento, porte, n_colaboradores, cidade, uf, status, responsavel_legal, ponto_contato, email, nps, dores, cor) values
   (p_tenant,'Vértice Logística S.A.','Vértice Logística','12.345.678/0001-90','Logística','Grande',640,'Contagem','MG','ativo','Renato Vieira','Patrícia Gomes','rh@vertice.com.br',9,'Turnover na operação e lideranças sem preparo','#465fff'),
   (p_tenant,'Clínica Santa Aurora Ltda.','Santa Aurora','23.456.789/0001-01','Saúde','Médio',210,'Belo Horizonte','MG','ativo','Dra. Helena Castro','Fábio Neves','pessoas@santaaurora.com.br',8,'Riscos psicossociais e escalas','#12b76a'),
   (p_tenant,'Metalúrgica Horizonte S.A.','Metalúrgica Horizonte','34.567.890/0001-12','Indústria','Grande',480,'Betim','MG','ativo','Sérgio Paiva','Laura Freitas','rh@mhorizonte.com.br',7,'Avaliação de desempenho e cargos','#f79009'),
   (p_tenant,'TechNova Sistemas Ltda.','TechNova','45.678.901/0001-23','Tecnologia','Pequeno',85,'Nova Lima','MG','ativo','André Moura','Camila Reis','people@technova.dev',9,'Trilhas de desenvolvimento','#7a5af8'),
   (p_tenant,'Sabor & Cia Alimentos Ltda.','Sabor & Cia','56.789.012/0001-34','Varejo/Alimentação','Médio',320,'Belo Horizonte','MG','prospect','Igor Pena','Igor Pena','rh@saborecia.com.br',null,'Onboarding fraco e turnover nas lojas','#ee46bc');
  select array_agg(id order by n_colaboradores desc nulls last) into cl from clients where tenant_id = p_tenant;
  -- ordem: Vértice(640), Horizonte(480), Sabor(320), Santa Aurora(210), TechNova(85)

  -- unidades e colaboradores
  foreach c in array cl loop
    foreach un in array unidades loop
      insert into units (tenant_id, client_id, nome, headcount_previsto) values (p_tenant, c, un, 10 + floor(random()*40)) returning id into u;
      for k in 1..4 loop
        insert into employees (tenant_id, client_id, unit_id, nome, email, cargo, nivel, admissao, vinculo, lider)
          values (p_tenant, c, u, nomes[1 + floor(random()*20)::int], null, case when k = 1 then 'Coordenador(a) de ' || un else 'Analista de ' || un end,
                  case when k = 1 then 'Liderança' else 'Pleno' end, current_date - (120 + floor(random()*3000))::int, 'CLT', k = 1) returning id into e;
        if k = 1 then update units set gestor_id = e where id = u; end if;
      end loop;
    end loop;
  end loop;

  -- serviços
  insert into services (tenant_id, codigo, nome, categoria, modalidade_preco, preco, horas_estimadas, descricao, entregaveis) values
   (p_tenant,'DIAG','Diagnóstico Organizacional SINAPSE','DHO','projeto',18000,60,'Mapa de maturidade com lacunas priorizadas e plano.','{Relatório executivo,Mapa de maturidade,Plano de ação}'),
   (p_tenant,'AVAL','Avaliação de Desempenho 180/360','Avaliações','projeto',28000,110,'Ciclo SINAPSE com calibragem e PDI.','{Ciclo configurado,Relatórios individuais,Calibragem}'),
   (p_tenant,'CARG','Cargos e Salários','Cargos e Salários','projeto',32000,140,'Descrições, faixas e política salarial.','{Descrições de cargo,Tabela salarial}'),
   (p_tenant,'LIDR','Liderança para Resultados','T&D','participante',1800,7,'Programa de 7h para lideranças.','{Workshop,Plano individual}'),
   (p_tenant,'CULT','Cultura e Valores','DHO','projeto',22000,80,'Diagnóstico e evolução cultural.','{Mapa cultural,Rituais}'),
   (p_tenant,'CLIM','Pesquisa de Clima e eNPS','Clima','projeto',9500,30,'Pulso de clima com devolutiva.','{Painel de resultados,Devolutiva}'),
   (p_tenant,'NR01','Riscos Psicossociais NR-01','NR-01','projeto',24320,80,'Inventário psicossocial e plano para o PGR.','{Inventário,Plano de ação,Relatório com hash}'),
   (p_tenant,'RS','Recrutamento por Competências','R&S','projeto',6500,24,'Seleção estruturada por competências.','{Perfil da vaga,Shortlist}'),
   (p_tenant,'TD','Estruturação de T&D','T&D','projeto',26000,100,'LNT, trilhas e avaliação de eficácia.','{LNT,Trilhas,Indicadores}'),
   (p_tenant,'PA','People Analytics','DHO','mensalidade',3500,12,'Indicadores de pessoas mensais.','{Dashboard,Leitura mensal}'),
   (p_tenant,'OKR','Implementação de OKRs','DHO','projeto',19000,70,'Ciclo de OKRs com rituais.','{OKRs,Rituais,Check-ins}'),
   (p_tenant,'DISC','Mapeamento DISC','Avaliações','participante',180,1,'Perfil comportamental para autoconhecimento.','{Relatório individual,Mapa do time}'),
   (p_tenant,'MENT','Mentoria Executiva','Mentoria','hora',650,1,'Sessões individuais de mentoria.','{Plano de desenvolvimento}');
  select array_agg(id order by codigo) into sv from services where tenant_id = p_tenant;

  -- contratos, parcelas e projetos (exceto prospect)
  n := 0;
  foreach c in array cl loop
    continue when (select status from clients where id = c) = 'prospect';
    n := n + 1;
    insert into contracts (tenant_id, client_id, numero, tipo, status, valor_total, mensalidade, inicio, fim, horas_previstas, indice_reajuste, sla, multa, foro, clausula_lgpd, assinado_em)
      values (p_tenant, c, 'CA-2026-0' || (10 + n), (case when n % 2 = 1 then 'recorrente' else 'projeto' end)::contrato_tipo, 'assinado', 48000 + n*9000, case when n % 2 = 1 then 6000 else 0 end,
              current_date - 200, current_date + (array[24,95,55,300])[n], 180, 'IPCA', 'Resposta em 48h', '10%', 'Belo Horizonte/MG', 'Consultoria operadora; cliente controlador', now() - interval '200 days')
      returning id into ct;
    for k in 0..7 loop
      insert into contract_installments (tenant_id, contract_id, vencimento, valor, marco, pago_em)
        values (p_tenant, ct, (date_trunc('month', current_date) - (k || ' month')::interval + interval '9 days')::date, 6000 + n*500, 'Parcela ' || (8-k),
                case when k = 0 then null when k = 1 and n = 2 then null else (date_trunc('month', current_date) - (k || ' month')::interval + interval '11 days')::date end);
    end loop;
    insert into projects (tenant_id, client_id, contract_id, service_id, nome, fase, risco, inicio, prazo, avanco)
      values (p_tenant, c, ct, sv[1 + n], 'Projeto ' || (select nome_fantasia from clients where id = c), (array['execucao','diagnostico','entrega','execucao'])[n]::projeto_fase,
              (array['medio','baixo','alto','baixo'])[n]::risco, current_date - 90, current_date + 30 + n*10, 35 + n*12) returning id into pj;
    insert into project_tasks (tenant_id, project_id, titulo, responsavel, vencimento, prioridade, status) values
      (p_tenant, pj, 'Reunião de alinhamento com sponsor', 'Carlos Silva Jr', current_date - 3, 'alta', 'concluida'),
      (p_tenant, pj, 'Consolidar dados do diagnóstico', 'Marina Costa', current_date - 2, 'media', 'em_andamento'),
      (p_tenant, pj, 'Apresentar devolutiva executiva', 'Carlos Silva Jr', current_date + 10, 'alta', 'a_fazer');
    for k in 1..8 loop
      insert into time_entries (tenant_id, project_id, data, horas, descricao) values (p_tenant, pj, current_date - floor(random()*40)::int, 2 + floor(random()*5), 'Atividades do projeto');
    end loop;
    insert into events (tenant_id, client_id, project_id, titulo, tipo, inicio) values (p_tenant, c, pj, 'Sessão de acompanhamento', 'reuniao', date_trunc('day', now()) + ((9 + n) || ' hours')::interval);
  end loop;

  -- CRM
  insert into opportunities (tenant_id, client_id, empresa, contato, cargo, etapa, valor, data_prevista, origem, dor, motivo_perda) values
   (p_tenant, cl[3], 'Sabor & Cia', 'Igor Pena', 'Coordenador de RH', 'proposta', 32000, current_date + 18, 'Indicação', 'Onboarding fraco e turnover nas lojas', null),
   (p_tenant, cl[4], 'Clínica Santa Aurora', 'Fábio Neves', 'Gerente de Pessoas', 'negociacao', 21600, current_date + 9, 'Upsell', 'Lideranças de enfermagem sem formação', null),
   (p_tenant, null, 'Construtora Alicerce', 'Renata Brito', 'Diretora Administrativa', 'qualificacao', 45000, current_date + 45, 'LinkedIn', 'Sem plano de cargos e salários', null),
   (p_tenant, null, 'Grupo Delta Varejo', 'Marcos Lima', 'Diretor de RH', 'lead', 60000, current_date + 70, 'Evento', 'Clima e retenção', null),
   (p_tenant, cl[5], 'TechNova', 'Camila Reis', 'People Lead', 'ganho', 26000, current_date - 20, 'Indicação', 'Trilhas de carreira', null),
   (p_tenant, null, 'Hotel Serra Azul', 'Júlia Andrade', 'Gerente Geral', 'perdido', 18000, current_date - 30, 'Site', 'Treinamento de atendimento', 'Preço');

  -- ===== Estúdio: instrumentos =====
  -- Clima (publicado v2)
  insert into instruments (tenant_id, nome, metodologia, tipo, versao, status, tempo_estimado, anonimo) values (p_tenant,'Pesquisa de Clima e Engajamento 2026','clima','Clima e eNPS',2,'rascunho','8 min',true) returning id into i;
  insert into instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao) values (p_tenant,i,0,'Perfil','Perfil') returning id into sec;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes) values (p_tenant,i,sec,0,'Qual é a sua área?','unica', to_jsonb(unidades)) returning id into q;
  k := 1;
  for qrow in select * from (values ('Liderança','Meu gestor me dá feedback com frequência.'),('Liderança','Confio nas decisões da liderança.'),('Reconhecimento','Sinto que meu trabalho é reconhecido.'),('Reconhecimento','A remuneração é justa para o que faço.'),('Desenvolvimento','Tenho oportunidades de aprender e crescer.'),('Bem-estar','Consigo equilibrar trabalho e vida pessoal.')) t(dim, txt) loop
    select id into sec from instrument_sections where instrument_id = i and nome = qrow.dim;
    if sec is null then insert into instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao) values (p_tenant,i,k,qrow.dim,qrow.dim) returning id into sec; k := k + 1; end if;
    insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, permite_na) values (p_tenant,i,sec,(select count(*) from questions where section_id = sec),qrow.txt,'escala5',true);
  end loop;
  insert into instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao) values (p_tenant,i,k,'eNPS','eNPS') returning id into sec;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo) values (p_tenant,i,sec,0,'De 0 a 10, quanto você recomendaria a empresa como lugar para trabalhar?','nps') returning id into q2;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, obrigatoria) values (p_tenant,i,sec,1,'O que nos impede de ser nota 10?','texto',false) returning id into u;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, obrigatoria) values (p_tenant,i,sec,2,'O que mais faria diferença no seu dia a dia?','texto',false);
  insert into rules (tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao, alvo_question_id) values (p_tenant,i,1,q2,'le','6','mostrar',u) returning id into r;
  insert into rules (tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao, pontos) values (p_tenant,i,2,q,'eq','Liderança','score',2);
  insert into rule_tests (tenant_id, instrument_id, rule_id, nome, entrada, esperado) values
    (p_tenant,i,r,'Detrator mostra pergunta aberta','3',true),(p_tenant,i,r,'Neutro (7) não mostra','7',false),(p_tenant,i,r,'Limite 6 é detrator','6',true);
  insert into instrument_versions (tenant_id, instrument_id, versao, status, snapshot, hash_sha256, nota, autor_nome, publicado_em)
    values (p_tenant,i,1,'arquivado', instrument_snapshot(i) #- '{secoes,1,perguntas,1}', encode(digest('v1'||i::text,'sha256'),'hex'),'Primeira versão do pulso de clima','Carlos Silva Jr', now() - interval '380 days'),
           (p_tenant,i,2,'publicado', instrument_snapshot(i), encode(digest(instrument_snapshot(i)::text||'2','sha256'),'hex'),'Inclui confiança na liderança e regras de score','Marina Costa', now() - interval '35 days');
  update instruments set status = 'publicado' where id = i;

  -- campanhas de clima com respostas sintéticas (Vértice)
  insert into campaigns (tenant_id, client_id, instrument_id, versao, nome, acesso, publico, unidades, volume, prazo, status)
    values (p_tenant, cl[1], i, 2, 'Clima Vértice 2026', 'lista', 'Todos os colaboradores ativos', unidades, 96, current_date + 9, 'ativa') returning id into cp;
  for k in 1..61 loop
    un := case when k > 58 then 'Liderança' else unidades[1 + (k % 3)] end;
    bias := case un when 'Operação' then -0.35 when 'Administrativo' then 0.25 when 'Liderança' then 0.5 else 0.05 end;
    resp := jsonb_build_object(q::text, un);
    for qrow in select id, tipo from questions where instrument_id = i loop
      if qrow.tipo = 'escala5' then resp := resp || jsonb_build_object(qrow.id::text, greatest(1, least(5, round(3.4 + bias + (random()-0.5)*2.4))));
      elsif qrow.tipo = 'nps' then resp := resp || jsonb_build_object(qrow.id::text, greatest(0, least(10, round(7 + bias*2 + (random()-0.5)*5))));
      elsif qrow.tipo = 'texto' and random() < 0.5 then resp := resp || jsonb_build_object(qrow.id::text, (array['Mais feedback da liderança','Salário abaixo do mercado','Carga de trabalho alta no fechamento','Mais reconhecimento pelas entregas','Flexibilidade de horário','Faltam oportunidades de crescimento'])[1 + floor(random()*6)::int]);
      end if;
    end loop;
    insert into responses (tenant_id, campaign_id, versao, token_hash, unidade, respostas, consentimento_versao, created_at)
      values (p_tenant, cp, 2, encode(digest(gen_random_uuid()::text,'sha256'),'hex'), un, resp, 'v2.1', now() - ((floor(random()*18)) || ' days')::interval);
  end loop;

  -- NR-01 (publicado v1) e LNT (publicado v1) e 360 (rascunho com regra quebrada)
  insert into instruments (tenant_id, nome, metodologia, tipo, versao, status, tempo_estimado, anonimo) values (p_tenant,'Inventário Psicossocial NR-01','nr01','NR-01',1,'rascunho','12 min',true) returning id into i;
  k := 0;
  foreach un in array array['Demandas','Controle','Apoio da gestão','Apoio dos colegas','Relacionamentos','Clareza de papel','Gestão de mudanças'] loop
    insert into instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao) values (p_tenant,i,k,un,un) returning id into sec; k := k + 1;
    insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo) values (p_tenant,i,sec,0,'Avalie: ' || lower(un) || ' no meu trabalho é adequado.','escala5'),(p_tenant,i,sec,1,'Sinto suporte suficiente em relação a ' || lower(un) || '.','escala5');
  end loop;
  insert into instrument_versions (tenant_id, instrument_id, versao, snapshot, hash_sha256, nota, autor_nome) values (p_tenant,i,1,instrument_snapshot(i),encode(digest(instrument_snapshot(i)::text||'1','sha256'),'hex'),'Versão inicial do inventário','Carlos Silva Jr');
  update instruments set status = 'publicado' where id = i;
  insert into campaigns (tenant_id, client_id, instrument_id, versao, nome, acesso, publico, unidades, volume, prazo, status)
    values (p_tenant, cl[4], i, 1, 'NR-01 Santa Aurora', 'link_publico', 'Assistencial e administrativo', unidades, 70, current_date + 14, 'ativa');

  insert into instruments (tenant_id, nome, metodologia, tipo, versao, status, tempo_estimado) values (p_tenant,'LNT com diagnóstico de causa','td','T&D / PDI',1,'rascunho','6 min') returning id into i;
  insert into instrument_sections (tenant_id, instrument_id, ordem, nome) values (p_tenant,i,0,'Diagnóstico de causa') returning id into sec;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes) values (p_tenant,i,sec,0,'Qual é a principal causa do gap de desempenho observado?','unica','["Conhecimento","Processo","Recurso","Contexto"]') returning id into q;
  insert into instrument_sections (tenant_id, instrument_id, ordem, nome) values (p_tenant,i,1,'Necessidade de treinamento') returning id into sec;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes) values (p_tenant,i,sec,0,'Tema prioritário de desenvolvimento','unica','["Liderança","Comunicação","Ferramentas digitais","Técnico da função"]'),(p_tenant,i,sec,1,'Formato preferido','multipla','["Presencial","Online ao vivo","EAD","Mentoria"]');
  insert into rules (tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao, terminal) values (p_tenant,i,1,q,'ne','Conhecimento','encerrar',true) returning id into r;
  insert into rule_tests (tenant_id, instrument_id, rule_id, nome, entrada, esperado) values (p_tenant,i,r,'Processo encerra (gap não instrucional)','Processo',true),(p_tenant,i,r,'Conhecimento segue para LNT','Conhecimento',false);
  insert into instrument_versions (tenant_id, instrument_id, versao, snapshot, hash_sha256, nota, autor_nome) values (p_tenant,i,1,instrument_snapshot(i),encode(digest(instrument_snapshot(i)::text||'1','sha256'),'hex'),'Fluxo com diagnóstico de causa','Ana Souza');
  update instruments set status = 'publicado' where id = i;

  insert into instruments (tenant_id, nome, metodologia, tipo, versao, status, tempo_estimado) values (p_tenant,'Avaliação 360° — Lideranças','360','Avaliação 360°',1,'rascunho','15 min') returning id into i;
  insert into instrument_sections (tenant_id, instrument_id, ordem, nome) values (p_tenant,i,0,'Relação') returning id into sec;
  insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes) values (p_tenant,i,sec,0,'Qual é a sua relação com a pessoa avaliada?','unica','["Autoavaliação","Gestor","Par","Liderado"]');
  k := 1;
  foreach un in array array['Senso de responsabilidade','Inteligência emocional e relacional','Novas aprendizagens','Autogestão','Performance','Sinergia','Ética e cultura'] loop
    insert into instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao) values (p_tenant,i,k,un,un) returning id into sec; k := k + 1;
    insert into questions (tenant_id, instrument_id, section_id, ordem, enunciado, tipo, permite_na) values (p_tenant,i,sec,0,'Demonstra ' || lower(un) || ' no dia a dia.','escala5',true) returning id into q2;
  end loop;
  insert into rules (tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao, alvo_question_id) values (p_tenant,i,1,null,'le','2','mostrar',q2);  -- referência quebrada (demonstração do validador)

  -- avaliação 180° (Horizonte)
  insert into cycles (tenant_id, client_id, nome, tipo, inicio, prazo, status) values (p_tenant, cl[2], 'Ciclo SINAPSE 2026 — Horizonte', '180', current_date - 20, current_date + 12, 'em_andamento') returning id into u;
  insert into cycle_participants (cycle_id, employee_id, tenant_id) select u, id, p_tenant from employees where client_id = cl[2] and ativo limit 12;

  -- competências
  insert into competencies (tenant_id, nome, tipo, definicao, indicadores) values
   (p_tenant,'Comunicação','comportamental','Transmite ideias com clareza e adapta a mensagem ao público.','{Estrutura mensagens,Checa entendimento}'),
   (p_tenant,'Trabalho em equipe','comportamental','Colabora para objetivos comuns.','{Oferece ajuda,Compartilha informações}'),
   (p_tenant,'Orientação a resultados','resultado','Foca em metas e entrega no prazo.','{Define prioridades,Cumpre prazos}'),
   (p_tenant,'Liderança de pessoas','lideranca','Desenvolve e engaja o time.','{Dá feedback,Delega com clareza}');

  -- conformidade
  insert into controls (tenant_id, codigo, dominio, nome, metodologia, responsavel, validade, status) values
   (p_tenant,'CT-01','Privacidade','Termo de consentimento LGPD vigente (v2.1)','Todas','Carlos Silva Jr',current_date+120,'conforme'),
   (p_tenant,'CT-02','Privacidade','Política de retenção de dados aprovada','Todas','Marina Costa',current_date-6,'conforme'),
   (p_tenant,'CT-03','Metodologia','Validação do instrumento de clima (alfa de Cronbach)','Clima','Marina Costa',current_date+210,'conforme'),
   (p_tenant,'CT-04','NR-01','Inventário psicossocial com plano de ação por grupo','NR-01','Carlos Silva Jr',current_date+12,'atencao'),
   (p_tenant,'CT-05','NR-01','Texto normativo conferido com publicação vigente do MTE','NR-01','Ana Souza',current_date-20,'atencao'),
   (p_tenant,'CT-06','Psicometria','Licença do instrumento DISC para uso decisório','DISC','Carlos Silva Jr',current_date+9,'pendente'),
   (p_tenant,'CT-07','Decisão','Revisão humana obrigatória em decisões de alto impacto','9 Box','Marina Costa',current_date+300,'conforme'),
   (p_tenant,'CT-08','Segurança','MFA ativo para perfis com acesso a respostas identificadas','Todas','Carlos Silva Jr',current_date+45,'conforme'),
   (p_tenant,'CT-09','Governança','Matriz de permissões revisada no trimestre','Todas','Carlos Silva Jr',current_date+25,'atencao'),
   (p_tenant,'CT-10','Metodologia','Mínimo de respondentes por perspectiva (360°) configurado','360°','Ana Souza',current_date+160,'conforme');
  insert into control_evidences (tenant_id, control_id, nome, hash_sha256)
    select p_tenant, id, lower(replace(codigo,'-','_')) || '_evidencia.pdf', encode(digest(codigo,'sha256'),'hex') from controls where tenant_id = p_tenant and codigo in ('CT-01','CT-02','CT-03','CT-04','CT-07','CT-08','CT-10');
  insert into action_plans (tenant_id, codigo, control_id, titulo, descricao, responsavel, responsavel_escalonamento, limite_escalonamento_dias, prazo, prioridade, status, progresso, evidencia, criterio_conclusao)
    select p_tenant, x.cod, (select id from controls where tenant_id = p_tenant and codigo = x.ctl), x.tit, x.dsc, x.resp, x.esc, x.lim, current_date + x.pz, x.pri::prioridade, x.st::plano_status, x.prog, x.ev, 'Evidência anexada e validada pelo responsável'
    from (values
     ('PA-01','CT-02','Renovar política de retenção','Revisar prazos de retenção por finalidade e aprovar com o jurídico.','Marina Costa','Carlos Silva Jr',3,4,'alta','em_execucao',60,null),
     ('PA-02','CT-05','Conferir texto normativo NR-01','Comparar redação do relatório com a NR-01 vigente e registrar fonte.','Ana Souza','Carlos Silva Jr',3,-5,'alta','em_execucao',40,null),
     ('PA-03','CT-06','Adquirir licença do instrumento DISC','Cotar e contratar instrumento licenciado para uso em seleção.','Carlos Silva Jr','Administrador',5,7,'media','planejado',10,null),
     ('PA-04','CT-04','Planos por grupo de exposição — Santa Aurora','Cadastrar ação para cada grupo com risco alto.','Carlos Silva Jr','Marina Costa',3,15,'alta','bloqueado',25,null),
     ('PA-05','CT-09','Revisão trimestral da matriz de permissões','Validar perfis e acessos de usuários ativos.','Carlos Silva Jr','Administrador',7,1,'media','planejado',0,null),
     ('PA-06','CT-01','Publicar termo LGPD v2.1','Atualizar termo e coletar novo aceite nos instrumentos ativos.','Marina Costa','Carlos Silva Jr',3,-40,'alta','concluido',100,'termo_lgpd_v2.1.pdf')
    ) as x(cod, ctl, tit, dsc, resp, esc, lim, pz, pri, st, prog, ev);
  insert into progress_snapshots (tenant_id, mes, progresso_medio)
    select p_tenant, (date_trunc('month', current_date) - (g || ' month')::interval)::date, (array[37,35,33,31,28,26,24,21,18,15,12])[g] from generate_series(1,11) g;
  perform process_notifications(p_tenant);

  return 'Dados de demonstração criados para o tenant ' || p_tenant;
end $$;
revoke execute on function public.seed_demo_data(uuid) from public, anon, authenticated;
