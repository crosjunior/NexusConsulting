/* =====================================================================
   NEXUSCONSULTING — Experiência Guiada Passo a Passo
   - Guia de início rápido no Painel (persistido em user_preferences)
   - Assistente Passo a Passo de Criação de Diagnósticos (#assistente-diag)
   - Central Unificada de Resultados (Links Públicos + Campanhas, #resultados & #respub-<id>)
   - Assistente Passo a Passo de Relatórios com Histórico no Banco (#relatorios)
   - CRUDs faltantes para tenants reais (NR-01, Avaliações, Competências, Salários, Mentorias)
   ===================================================================== */
(function(){

  /* ===================================================================
     1) GUIA DE INÍCIO RÁPIDO NO PAINEL (auto-explicativo, 5 marcos)
     =================================================================== */
  function nxMilestones(){
    const m = (typeof DB !== "undefined" && DB.onboarding && DB.onboarding.milestones) || {};
    const links = (typeof DB !== "undefined" && DB.publicLinks) || [];
    const reps = (typeof DB !== "undefined" && DB.reports && DB.reports.length) || (S.relatoriosSalvos || []).length;
    const hasRespCamp = (S.campanhas || []).some(c => (c.respostas || []).length > 0);
    const hasRespPub = links.some(l => (l.n || l.total || 0) > 0) || (S.formularios || []).some(f => f.link && (f.link.n || 0) > 0);
    const hasRespAval = (S.ciclos || []).some(cy => Object.values(cy.av || {}).some(a => a && (a.gestor || a.auto)));
    const hasEnvio = (S.formularios || []).some(f => isPub(f) || f.link) || links.length > 0 || (S.ciclos || []).length > 0 || (S.campanhas || []).length > 0;
    return {
      cli: !!m.has_client || (S.clientes || []).length > 0,
      ct: (S.contratos || []).some(c => (c.servicos || []).length > 0) || (S.contratos || []).length > 0,
      pes: (S.colaboradores || []).length > 0,
      env: !!m.has_published || hasEnvio,
      resp: !!m.has_response || hasRespCamp || hasRespPub || hasRespAval || (S.disc || []).length > 0,
      rep: !!m.has_report || reps > 0
    };
  }

  window.nxOnboardingHtml = function(){
    if (!can("editar")) return "";
    const ob = (typeof DB !== "undefined" && DB.onboarding) || {};
    const ms = nxMilestones();
    const steps = [
      {k:"cli", n:1, t:"1. Cadastrar Cliente", d:"Cadastre a empresa cliente para iniciar o atendimento.", ok:ms.cli, act:"cli-novo", r:"clientes", cta:"Novo cliente"},
      {k:"ct", n:2, t:"2. Contrato e Serviços", d:"Crie o contrato e selecione os serviços contratados.", ok:ms.ct, act:"contrato-novo", r:"contratos", cta:"Novo contrato"},
      {k:"pes", n:3, t:"3. Cadastrar Profissionais", d:"Cadastre os colaboradores do cliente (com acesso/convite).", ok:ms.pes, act:"pes-novo", r:"clientes", cta:"Novo colaborador"},
      {k:"env", n:4, t:"4. Enviar Pesquisa / Avaliação", d:"Crie um ciclo de desempenho, DISC ou pesquisa com link.", ok:ms.env, r:"assistente-diag", cta:"Criar e enviar"},
      {k:"resp", n:5, t:"5. Profissional Responde", d:"O profissional responde em Minhas pesquisas ou pelo link.", ok:ms.resp, r:"minhas", cta:"Abrir Minhas pesquisas"},
      {k:"rep", n:6, t:"6. Visualizar Resultados", d:"Acompanhe gráficos, notas, gaps e gere relatórios PDF.", ok:ms.rep, r:"resultados", cta:"Ver resultados"}
    ];
    const done = steps.filter(s => s.ok).length;
    if (ob.dismissed){
      return done < steps.length
        ? `<div class="row between card flat" style="padding:10px 14px;margin-bottom:18px"><span class="xs muted">${ico("spark",14)} Guia passo a passo: <b>${done} de ${steps.length}</b> etapas concluídas.</span><button class="btn sm ghost" data-act="onb-show">Mostrar guia</button></div>`
        : "";
    }
    const next = steps.find(s => !s.ok);
    const pctDone = Math.round(done / steps.length * 100);
    return `<section class="card nx-onb fade-up" aria-label="Guia de início rápido">
      <div class="row between" style="gap:12px;margin-bottom:12px">
        <div>
          <div class="row" style="gap:8px;align-items:center">
            <span class="pill p-acc">${ico("spark",12)} Guia passo a passo</span>
            <span class="xs muted num"><b>${done} de ${steps.length}</b> etapas (${pctDone}%)</span>
          </div>
          <h3 style="margin-top:6px">${next ? `Próximo passo: ${esc(next.t)}` : "Jornada completa! Sua consultoria está operando de ponta a ponta."}</h3>
          <p class="xs muted" style="margin-top:2px">${next ? esc(next.d) : "Você já pode criar novos diagnósticos, acompanhar respostas e emitir relatórios versionados."}</p>
        </div>
        <div class="row" style="gap:8px">
          ${next ? (next.act ? `<button class="btn sm primary" data-act="${next.act}">${esc(next.cta)} ${ico("arrow",14)}</button>` : `<a class="btn sm primary" href="#${next.r}">${esc(next.cta)} ${ico("arrow",14)}</a>`) : ""}
          <button class="btn sm ghost" data-act="onb-hide" title="Ocultar este guia">Ocultar</button>
        </div>
      </div>
      <div class="bar" style="margin-bottom:14px"><i style="width:${pctDone}%;background:var(--ok)"></i></div>
      <div class="nx-onb-grid">${steps.map(s => `<a class="nx-onb-item ${s.ok?"ok":""} ${next && next.k===s.k?"cur":""}" href="#${s.r}" ${s.act && !s.ok ? `data-act="${s.act}"` : ""}>
        <span class="nx-onb-num">${s.ok ? ico("check",13) : s.n}</span>
        <div style="min-width:0"><div class="small b truncate">${esc(s.t)}</div><div class="xs muted truncate">${esc(s.d)}</div></div>
      </a>`).join("")}</div>
    </section>`;
  };

  /* ===================================================================
     2) ASSISTENTE PASSO A PASSO DE CRIAÇÃO DE DIAGNÓSTICOS (#assistente-diag)
     =================================================================== */
  const WIZ = {step:1, fid:null, qid:null, modelo:"clima", busy:false, liveStats:null, ruleDraft:{src:"",op:"lte",val:"2",acao:"mostrar",alvo:""}};

  function wizForm(){
    if (WIZ.fid){
      const f = S.formularios.find(x => x.id === WIZ.fid);
      if (f) return prepInst(f);
    }
    return null;
  }

  function wizStepper(cur, labels, act){
    return `<div class="nx-steps" role="tablist">${labels.map((l, i) => {
      const n = i + 1, st = n < cur ? "done" : n === cur ? "cur" : "";
      return `<button type="button" class="nx-step ${st}" data-act="${act}" data-v="${n}" aria-selected="${n===cur}">
        <span class="nx-step-n">${n < cur ? ico("check",13) : n}</span>
        <span class="nx-step-l">${esc(l)}</span>
      </button>`;
    }).join("")}</div>`;
  }

  function wizEnsureFormFromStep1(){
    let f = wizForm();
    const nome = (($("#wzNome") || {}).value || "").trim();
    const desc = (($("#wzDesc") || {}).value || "").trim();
    const objetivo = (($("#wzObj") || {}).value || "").trim();
    const cliente = ($("#wzCli") || {}).value || "";
    const tempoMin = Math.max(0, parseInt(($("#wzTempo") || {}).value || "0", 10) || 0);
    const dtInicio = ($("#wzIni") || {}).value || "";
    const dtLimite = ($("#wzLim") || {}).value || "";

    if (!f){
      const m = metodById(WIZ.modelo || "clima");
      const b = m.build();
      f = prepInst({
        id: uid("f_"), nome: nome || (m.id === "branco" ? "Novo diagnóstico" : m.nome),
        tipo: m.nome, metodologia: m.id, versao: 1, status: "Rascunho",
        desc, objetivo, cliente, tempoMin,
        tempo: tempoMin > 0 ? tempoMin + " min" : "sem tempo definido",
        dtInicio, dtLimite, anon: ["nr01","clima"].includes(m.id),
        secoes: b.secoes, regras: b.regras, testes: [], versoes: []
      });
      S.formularios.push(f);
      WIZ.fid = f.id;
      S.stuSel = f.id;
      logX("Criou diagnóstico pelo assistente passo a passo", "Instrumento", f.nome, "", m.nome);
    } else if (!isPub(f) && !isArq(f)){
      if (nome) f.nome = nome;
      f.desc = desc; f.objetivo = objetivo; f.cliente = cliente;
      f.tempoMin = tempoMin; f.tempo = tempoMin > 0 ? tempoMin + " min" : "sem tempo definido";
      f.dtInicio = dtInicio; f.dtLimite = dtLimite;
    } else {
      if (nome) f.nome = nome;
      f.desc = desc; f.objetivo = objetivo; f.cliente = cliente;
      f.tempoMin = tempoMin; f.tempo = tempoMin > 0 ? tempoMin + " min" : "sem tempo definido";
      f.dtInicio = dtInicio; f.dtLimite = dtLimite;
    }
    if (typeof DB !== "undefined" && DB.saveInstrument) DB.saveInstrument(f);
    save();
    return f;
  }

  function vWizardDiag(){
    if (!can("editar")) return head("Diagnósticos","Assistente passo a passo","","") + `<div class="empty">Seu perfil (${esc(S.perfil)}) não possui permissão para criar ou editar diagnósticos.</div>`;
    const f = wizForm();
    const steps = ["1. Modelo e dados","2. Perguntas","3. Privacidade e regras","4. Publicar e link","5. Acompanhar"];
    const drafts = S.formularios.slice().sort((a,b) => (a.status==="Rascunho"?0:1) - (b.status==="Rascunho"?0:1));

    let body = "";
    if (WIZ.step === 1){
      const m = metodById(WIZ.modelo);
      body = `<div class="nx-hint">${ico("spark",16)}<div><b>Passo 1 de 5 — Escolha como começar:</b> selecione um modelo pronto (já com dimensões e perguntas validadas) ou continue um diagnóstico existente. Você poderá editar todas as perguntas no próximo passo.</div></div>`
      + (drafts.length ? `<div class="card flat" style="margin-bottom:18px;padding:12px 16px"><div class="row between" style="gap:10px;flex-wrap:wrap"><span class="small b">Continuar diagnóstico existente:</span><div class="row" style="gap:8px;flex-wrap:wrap"><select id="wzExist" style="width:auto;min-width:240px"><option value="">+ Criar um novo diagnóstico</option>${drafts.map(x => `<option value="${x.id}" ${f&&f.id===x.id?"selected":""}>${esc(x.nome)} (${esc(x.status)} v${x.versao})</option>`).join("")}</select><a class="btn sm" href="#importar">${ico("doc",14)} Importar Word/CSV/JSON</a></div></div></div>` : `<div class="row" style="justify-content:flex-end;margin-bottom:14px"><a class="btn sm" href="#importar">${ico("doc",14)} Já tenho o arquivo (Importar Word/CSV/JSON)</a></div>`)
      + (!f ? `<h3 style="margin-bottom:10px">Escolha o modelo base</h3>
         <div class="grid g3" style="margin-bottom:18px">${METODOS_DIAG.map(x => `<button type="button" class="card nx-model-card ${WIZ.modelo===x.id?"on":""}" data-act="wiz-mod" data-m="${x.id}">
           <div class="row between" style="width:100%"><span class="pill ${WIZ.modelo===x.id?"p-acc":"p-mut"}">${ico(x.i||"pulse",13)} ${esc(x.nome)}</span>${WIZ.modelo===x.id?`<span style="color:var(--accent)">${ico("check",16)}</span>`:""}</div>
           <p class="xs muted" style="margin-top:8px;line-height:1.45">${esc(x.escopo)}</p>
         </button>`).join("")}</div>` : "")
      + `<div class="card"><h3 style="margin-bottom:12px">Informações apresentadas ao respondente</h3>
         <div class="fgrid">
           <div class="field full"><label for="wzNome">Nome do diagnóstico *</label><input id="wzNome" value="${esc(f ? f.nome : (m.id==="branco"?"":m.nome + (S.clienteSel ? " — " + cliNome(S.clienteSel) : "")))}" placeholder="Ex.: Pesquisa de Clima Organizacional 2026"></div>
           <div class="field"><label for="wzCli">Cliente vinculado (opcional)</label><select id="wzCli"><option value="">Uso geral / sem cliente</option>${S.clientes.map(c => `<option value="${c.id}" ${(f ? f.cliente : S.clienteSel)===c.id?"selected":""}>${esc(c.fantasia)}</option>`).join("")}</select></div>
           <div class="field"><label for="wzTempo">Tempo estimado (minutos, 0 = livre)</label><input id="wzTempo" type="number" min="0" max="240" value="${f ? (f.tempoMin||0) : 10}"></div>
           <div class="field"><label for="wzIni">Data de abertura (opcional)</label><input id="wzIni" type="date" value="${esc(f ? f.dtInicio||"" : "")}"></div>
           <div class="field"><label for="wzLim">Data limite para respostas (opcional)</label><input id="wzLim" type="date" value="${esc(f ? f.dtLimite||"" : "")}"></div>
           <div class="field full"><label for="wzDesc">Descrição de boas-vindas</label><textarea id="wzDesc" style="min-height:68px" placeholder="Explique em 2 frases a importância da participação e a confidencialidade.">${esc(f ? f.desc||"" : "")}</textarea></div>
           <div class="field full"><label for="wzObj">Objetivo do diagnóstico</label><input id="wzObj" value="${esc(f ? f.objetivo||"" : "")}" placeholder="Ex.: Mapear fatores de engajamento e prioridades para o plano de ação semestral"></div>
         </div>
         <div class="row between" style="margin-top:18px"><a class="btn ghost" href="#biblioteca">Ver biblioteca completa</a><button class="btn primary" data-act="wiz-next" data-from="1">Salvar e montar perguntas ${ico("arrow",14)}</button></div>
        </div>`;
    }
    else if (WIZ.step === 2){
      if (!f){ WIZ.step = 1; return vWizardDiag(); }
      const lock = isPub(f) || isArq(f);
      const qs = qsDe(f);
      const selQ = qs.find(q => q.id === WIZ.qid) || qs[0] || null;
      if (selQ) WIZ.qid = selQ.id;
      body = `<div class="nx-hint">${ico("form",16)}<div><b>Passo 2 de 5 — Monte e revise suas perguntas:</b> use os botões rápidos em cada seção para adicionar perguntas prontas. Clique em qualquer pergunta para editar o enunciado e ver como o respondente irá visualizá-la.</div></div>`
      + (lock ? `<div class="card flat small" style="margin-bottom:14px;border-color:var(--warn)">${ico("lock",14)} Este instrumento está <b>${esc(f.status)} (v${f.versao})</b> e protegido contra edição direta (RN-09). <button class="btn sm primary" data-act="ver-derivar" data-id="${f.id}" style="margin-left:8px">Criar rascunho v${f.versao+1}</button></div>` : "")
      + `<div class="grid" style="grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:18px;align-items:start">
          <div class="stack">
            ${f.secoes.map((s, si) => `<div class="card" style="padding:16px">
              <div class="row between" style="gap:8px;margin-bottom:10px">
                <div style="flex:1;min-width:0">
                  <div class="xs muted">Seção ${si+1} · Dimensão do relatório</div>
                  ${lock ? `<b>${esc(s.nome)}</b>` : `<input class="mini" data-wz-sec="${s.id}" data-k="nome" value="${esc(s.nome)}" style="font-weight:700;margin-top:2px" aria-label="Nome da seção">`}
                </div>
                ${!lock && f.secoes.length > 1 ? `<button class="btn sm ghost" data-act="wiz-sec-rm" data-s="${s.id}" title="Remover seção">${ico("trash",13)}</button>` : ""}
              </div>
              ${s.perguntas.map((q, qi) => `<div class="row nowrap" style="gap:8px;padding:8px 10px;border-radius:10px;border:1px solid ${selQ&&selQ.id===q.id?"var(--accent)":"var(--line)"};background:${selQ&&selQ.id===q.id?"var(--accent-soft)":"transparent"};margin-bottom:6px;cursor:pointer" data-act="wiz-q-sel" data-id="${q.id}">
                <span class="tag num">${qi+1}</span>
                <div style="flex:1;min-width:0"><div class="small ${selQ&&selQ.id===q.id?"b":""} truncate">${esc(q.t)}</div><div class="xs muted">${esc(tipoNome(q.tipo))}${q.obrig?" · obrigatória":""}</div></div>
                ${!lock ? `<button class="btn sm ghost" data-act="wiz-q-rm" data-id="${q.id}" title="Remover pergunta">${ico("trash",13)}</button>` : ""}
              </div>`).join("") || `<p class="xs muted" style="padding:8px 0">Nenhuma pergunta nesta seção ainda.</p>`}
              ${!lock ? `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
                <span class="xs muted">Adicionar:</span>
                ${[["escala5","+ Escala 1–5"],["nps","+ eNPS 0–10"],["snp","+ Sim/Não"],["unica","+ Múltipla escolha"],["texto","+ Texto aberto"]].map(([tp, lb]) => `<button class="btn sm" data-act="wiz-q-add" data-s="${s.id}" data-t="${tp}">${lb}</button>`).join("")}
              </div>` : ""}
            </div>`).join("")}
            ${!lock ? `<button class="btn" data-act="wiz-sec-add">${ico("plus",14)} Nova seção / dimensão</button>` : ""}
          </div>
          <div class="card" style="position:sticky;top:84px">
            <div class="card-h"><h3>${selQ ? "Editar pergunta selecionada" : "Pré-visualização"}</h3><a class="xs" href="#form-${f.id}">Studio avançado</a></div>
            ${selQ ? `<div class="stack">
              <div class="field"><label for="wzQt">Enunciado da pergunta</label><textarea id="wzQt" data-wz-q="${selQ.id}" data-k="t" ${lock?"disabled":""} style="min-height:74px">${esc(selQ.t)}</textarea></div>
              <div class="fgrid">
                <div class="field"><label for="wzQTipo">Tipo de resposta</label><select id="wzQTipo" data-wz-q="${selQ.id}" data-k="tipo" ${lock?"disabled":""}>${TIPOS2.map(([k,l]) => `<option value="${k}" ${selQ.tipo===k?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
                <div class="field"><label>Opções</label><div class="stack" style="gap:6px;margin-top:4px">
                  <label class="row xs" style="gap:6px"><input type="checkbox" data-wz-q="${selQ.id}" data-k="obrig" ${selQ.obrig?"checked":""} ${lock?"disabled":""}> Resposta obrigatória</label>
                  <label class="row xs" style="gap:6px"><input type="checkbox" data-wz-q="${selQ.id}" data-k="na" ${selQ.na?"checked":""} ${lock?"disabled":""}> Permitir "Não se aplica"</label>
                </div></div>
              </div>
              ${COM_OPCOES.includes(selQ.tipo) ? `<div class="field"><label for="wzQOp">Alternativas (uma por linha)</label><textarea id="wzQOp" data-wz-q="${selQ.id}" data-k="opcoes" ${lock?"disabled":""} style="min-height:80px">${esc((selQ.opcoes||[]).join("\n"))}</textarea></div>` : ""}
              <div style="border-top:1px solid var(--line);padding-top:12px"><div class="xs muted b" style="margin-bottom:8px">COMO O RESPONDENTE VÊ:</div>${qInput(selQ, null, "prev", null)}</div>
            </div>` : `<p class="small muted">Adicione uma pergunta à esquerda para editar e pré-visualizar.</p>`}
          </div>
        </div>
        <div class="row between" style="margin-top:18px"><button class="btn" data-act="wiz-go" data-v="1">${ico("back",14)} Voltar</button><span class="xs muted num">${f.secoes.length} seção(ões) · ${qs.length} pergunta(s)</span><button class="btn primary" data-act="wiz-next" data-from="2">Próximo: Privacidade e regras ${ico("arrow",14)}</button></div>`;
    }
    else if (WIZ.step === 3){
      if (!f){ WIZ.step = 1; return vWizardDiag(); }
      const modo = (f.ident && f.ident.modo) || (f.anon ? "anonimo" : "identificado");
      const campos = (f.ident && f.ident.campos) || [];
      const qs = qsDe(f);
      body = `<div class="nx-hint">${ico("shield",16)}<div><b>Passo 3 de 5 — Privacidade, LGPD e lógica condicional:</b> defina se as respostas serão anônimas (recomendado para clima e NR-01) ou identificadas, e configure o que o respondente vê ao concluir.</div></div>`
      + `<div class="grid g2" style="margin-bottom:18px">
          <div class="card stack">
            <h3>Modo de participação</h3>
            <div class="grid g2">
              <button type="button" class="card flat nx-model-card ${modo==="anonimo"?"on":""}" data-act="wiz-modo" data-v="anonimo">
                <div class="row between" style="width:100%"><b>Anônimo (LGPD)</b>${modo==="anonimo"?ico("check",15):""}</div>
                <p class="xs muted" style="margin-top:4px">Sem vínculo ao nome. Grupos com menos de ${S.politicas.k||5} respostas ficam ocultos automaticamente.</p>
              </button>
              <button type="button" class="card flat nx-model-card ${modo==="identificado"?"on":""}" data-act="wiz-modo" data-v="identificado">
                <div class="row between" style="width:100%"><b>Identificado</b>${modo==="identificado"?ico("check",15):""}</div>
                <p class="xs muted" style="margin-top:4px">Solicita nome, e-mail e campos extras escolhidos para devolutiva individual.</p>
              </button>
            </div>
            ${modo==="identificado" ? `<div style="border-top:1px solid var(--line);padding-top:12px"><div class="xs muted b" style="margin-bottom:8px">CAMPOS DO RESPONDENTE</div>
              ${campos.map(c => `<div class="row between small" style="padding:5px 0;border-bottom:1px solid var(--line)">
                <label class="row" style="gap:8px"><input type="checkbox" data-act="wiz-cp-tog" data-k="${esc(c.k)}" ${c.ativo?"checked":""} ${c.fixo?"disabled":""}> ${esc(c.l)}${c.fixo?' <span class="xs muted">(obrigatório)</span>':""}</label>
                ${c.ativo && !c.fixo ? `<label class="row xs muted" style="gap:5px"><input type="checkbox" data-act="wiz-cp-ob" data-k="${esc(c.k)}" ${c.obrig?"checked":""}> obrigatório</label>` : ""}
              </div>`).join("")}</div>` : ""}
          </div>
          <div class="card stack">
            <h3>Ao concluir o diagnóstico</h3>
            <label class="row small" style="gap:10px;padding:10px;border:1px solid var(--line);border-radius:10px"><input type="checkbox" id="wzResEx" ${f.resExibir?"checked":""}> <div><b>Exibir resultado na tela final</b><div class="xs muted">Calculado com segurança no servidor a partir das respostas.</div></div></label>
            <label class="row small" style="gap:10px;padding:10px;border:1px solid var(--line);border-radius:10px"><input type="checkbox" id="wzResEm" ${f.resEmail?"checked":""}> <div><b>Enviar resultado por e-mail ao respondente</b><div class="xs muted">Disponível quando a participação for identificada.</div></div></label>
            <div class="field"><label for="wzMsgFim">Mensagem de agradecimento</label><textarea id="wzMsgFim" style="min-height:70px" placeholder="Obrigado por contribuir! Suas respostas ajudam a construir um ambiente melhor.">${esc(f.msgFim||"")}</textarea></div>
          </div>
        </div>
        <div class="card" style="margin-bottom:18px">
          <div class="card-h"><div><h3>Regras condicionais (opcional)</h3><p class="xs muted">Mostre ou oculte perguntas automaticamente conforme a nota dada.</p></div><div class="row" style="gap:8px"><a class="btn sm" href="#simulador" data-act="stu-abrir" data-id="${f.id}" data-r="simulador">${ico("play",14)} Testar no simulador</a><a class="btn sm ghost" href="#regras" data-act="stu-abrir" data-id="${f.id}" data-r="regras">Editor completo (${f.regras.length})</a></div></div>
          ${f.regras.length ? f.regras.map((r, i) => `<div class="row between small" style="padding:7px 0;border-top:1px solid var(--line)"><span><b>Regra ${i+1}:</b> se "${esc((qById(f,r.src)||{}).t||"—").slice(0,45)}" ${esc(opNome(r.op))} <b>${esc(r.val||"")}</b> → ${esc(acNome(r.acao))}</span><button class="btn sm ghost" data-act="wiz-regra-rm" data-id="${r.id}">${ico("trash",13)}</button></div>`).join("") : `<p class="xs muted">Nenhuma regra configurada — todas as perguntas aparecerão em sequência.</p>`}
          ${!isPub(f) && qs.length >= 2 ? `<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--line)">
            <select id="wzRSrc" style="width:auto;max-width:240px">${qs.map((q,i) => `<option value="${q.id}">P${i+1}: ${esc(q.t.slice(0,40))}</option>`).join("")}</select>
            <select id="wzROp" style="width:auto">${[["lte","for menor ou igual a"],["eq","for igual a"],["gte","for maior ou igual a"]].map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select>
            <input id="wzRVal" style="width:84px" value="2" placeholder="Valor">
            <select id="wzRAc" style="width:auto"><option value="mostrar">Mostrar pergunta</option><option value="ocultar">Ocultar pergunta</option></select>
            <select id="wzRAlvo" style="width:auto;max-width:240px">${qs.slice(1).map((q,i) => `<option value="${q.id}">P${i+2}: ${esc(q.t.slice(0,40))}</option>`).join("")}</select>
            <button class="btn sm" data-act="wiz-regra-add">${ico("plus",13)} Adicionar regra</button>
          </div>` : ""}
        </div>
        <div class="row between"><button class="btn" data-act="wiz-go" data-v="2">${ico("back",14)} Voltar</button><button class="btn primary" data-act="wiz-next" data-from="3">Próximo: Revisar e publicar ${ico("arrow",14)}</button></div>`;
    }
    else if (WIZ.step === 4){
      if (!f){ WIZ.step = 1; return vWizardDiag(); }
      const E = camposObrigatorios(f), V = validarRegras(f).filter(e => e.t === "crit"), qs = qsDe(f);
      const checks = [
        [!!(f.nome && f.nome.trim()), "Nome do diagnóstico preenchido", f.nome || "Informe um nome na Etapa 1"],
        [qs.length > 0, `${qs.length} pergunta(s) distribuída(s) em ${f.secoes.length} seção(ões)`, qs.length ? "Pronto para coleta" : "Adicione ao menos 1 pergunta na Etapa 2"],
        [!E.length, "Todos os enunciados e alternativas preenchidos", E.length ? E[0] : "Nenhum campo obrigatório pendente"],
        [!V.length, "Regras condicionais íntegras", V.length ? V[0].m : "Sem referências quebradas"],
        [can("publicar"), "Permissão para publicar", can("publicar") ? "Perfil " + S.perfil + " autorizado" : "Solicite a um Consultor ou Dono"]
      ];
      const pronto = checks.every(c => c[0]);
      const base = typeof PUB_BASE !== "undefined" ? PUB_BASE : (location.origin + location.pathname);
      const url = f.link && f.link.slug ? base + "#pub-" + f.link.slug : "";
      const qrImg = url && typeof qrDataUrl === "function" ? qrDataUrl(url, 6) : "";
      body = `<div class="nx-hint">${ico("send",16)}<div><b>Passo 4 de 5 — Publique e compartilhe com um clique:</b> ao publicar, salvamos toda a estrutura no banco de dados, congelamos a versão com assinatura SHA-256 (RN-09) e geramos automaticamente o link público e o QR Code.</div></div>`
      + `<div class="grid g2">
          <div class="card stack">
            <h3>Verificação automática pré-publicação</h3>
            ${checks.map(([ok, t, d]) => `<div class="row nowrap" style="gap:10px;padding:8px 0;border-top:1px solid var(--line);align-items:flex-start"><span style="color:var(--${ok?"ok":"crit"})">${ico(ok?"check":"alert",16)}</span><div><div class="small b">${esc(t)}</div><div class="xs muted">${esc(d)}</div></div></div>`).join("")}
            <div style="margin-top:8px">
              <button class="btn primary" style="width:100%;justify-content:center;height:44px" data-act="wiz-publicar" ${pronto && !WIZ.busy ? "" : "disabled"}>${ico("send",16)} ${WIZ.busy ? "Publicando no banco…" : (isPub(f) && url ? "Atualizar link público e QR Code" : "Publicar diagnóstico e gerar link + QR Code")}</button>
            </div>
          </div>
          <div class="card stack" style="text-align:center;justify-content:center">
            ${url ? `
              <span class="pill p-ok" style="margin:0 auto">${ico("check",13)} Publicado e pronto para receber respostas</span>
              <div style="margin:10px auto">${qrImg ? `<img src="${qrImg}" alt="QR Code do diagnóstico" width="184" height="184" style="image-rendering:pixelated;border-radius:12px;border:1px solid var(--line);background:#fff;padding:8px">` : ""}</div>
              <input readonly value="${esc(url)}" style="text-align:center;font-size:12px" aria-label="Link público do diagnóstico">
              <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">
                <button class="btn sm primary" data-act="copy-txt" data-v="${esc(url)}">${ico("copy",14)} Copiar link</button>
                <a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${ico("play",14)} Testar página</a>
                ${qrImg ? `<a class="btn sm" href="${qrImg}" download="qrcode-${esc(f.link.slug)}.png">${ico("doc",14)} Baixar QR</a>` : ""}
                <a class="btn sm" href="https://wa.me/?text=${encodeURIComponent("Olá! Participe do diagnóstico "+f.nome+": "+url)}" target="_blank" rel="noopener">${ico("whats",14)} WhatsApp</a>
              </div>
              <p class="xs muted">Você também pode usar este diagnóstico em uma <a href="#campanhas">Campanha com convites e metas</a>.</p>
            ` : `
              <div style="padding:26px 12px"><span class="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-500" style="margin:0 auto 12px">${ico("link",24)}</span><h3>Seu link e QR Code aparecerão aqui</h3><p class="small muted" style="margin-top:6px">Clique em <b>Publicar diagnóstico</b> ao lado para gerar o link público real salvo no Supabase.</p></div>
            `}
          </div>
        </div>
        <div class="row between" style="margin-top:18px"><button class="btn" data-act="wiz-go" data-v="3">${ico("back",14)} Voltar</button><button class="btn primary" data-act="wiz-next" data-from="4" ${url?"":"disabled"}>Próximo: Acompanhar respostas ${ico("arrow",14)}</button></div>`;
    }
    else {
      if (!f){ WIZ.step = 1; return vWizardDiag(); }
      const st = WIZ.liveStats;
      body = `<div class="nx-hint">${ico("chart",16)}<div><b>Passo 5 de 5 — Coleta ao vivo e geração de relatório:</b> acompanhe as respostas entrando em tempo real no banco de dados e gere seu relatório executivo assim que tiver as primeiras participações.</div></div>`
      + `<div class="grid g3" style="margin-bottom:18px">
          ${kpi("Respostas recebidas", st ? st.total : (f.link ? (f.link.n||0) : 0), "gravadas no PostgreSQL", "users", "acc")}
          ${kpi("Índice geral atual", st && st.indice != null ? Math.round(st.indice) : "—", "escala 0 a 100", "chart", st && st.indice >= 70 ? "ok" : "warn")}
          ${kpi("Status do link", f.link && f.link.ativo ? "Ativo" : "Pausado", f.link ? "#pub-" + f.link.slug : "não publicado", "shield", f.link && f.link.ativo ? "ok" : "")}
        </div>
        <div class="card row between" style="flex-wrap:wrap;gap:12px">
          <div><h3>Próximas ações</h3><p class="small muted">Abra o painel analítico completo ou monte o relatório personalizado passo a passo.</p></div>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn" data-act="wiz-refresh">${ico("search",14)} Atualizar do banco</button>
            ${f.link && f.link.id ? `<a class="btn" href="#respub-${f.link.id}">${ico("chart",14)} Ver análise completa</a>` : `<a class="btn" href="#resultados">${ico("chart",14)} Ver resultados</a>`}
            <button class="btn primary" data-act="rel-abrir-fonte" data-src="${f.link && f.link.id ? "link:"+f.link.id : ""}">${ico("doc",14)} Gerar relatório passo a passo</button>
          </div>
        </div>
        <div class="row between" style="margin-top:18px"><button class="btn" data-act="wiz-go" data-v="4">${ico("back",14)} Voltar ao link e QR</button><button class="btn ghost" data-act="wiz-novo">${ico("plus",14)} Criar outro diagnóstico</button></div>`;
    }

    return head("Diagnósticos · Guia passo a passo", f ? f.nome : "Criar diagnóstico passo a passo",
      "Crie, configure privacidade, publique com QR Code e acompanhe as respostas sem precisar navegar por várias telas.",
      `<a class="btn" href="#biblioteca">${ico("form",14)} Novo Diagnóstico</a>${f ? `<a class="btn" href="#form-${f.id}">${ico("edit",14)} Modo avançado</a>` : ""}`)
    + wizStepper(WIZ.step, steps, "wiz-go")
    + body;
  }

  /* ===================================================================
     3) RESULTADOS UNIFICADOS (Links Públicos + Campanhas no Banco)
     =================================================================== */
  const RES_HUB = {loaded:false, loading:false, data:{links:[], campanhas:[]}, detail:{}};

  async function ensureResHub(force){
    if (RES_HUB.loading) return;
    if (RES_HUB.loaded && !force) return;
    RES_HUB.loading = true;
    try {
      RES_HUB.data = (typeof DB !== "undefined" && DB.fetchAnalytics) ? await DB.fetchAnalytics({force}) : {links:[], campanhas:[]};
      RES_HUB.loaded = true;
    } catch(e){ toast("Erro ao carregar resultados: " + (e.message || e)); }
    RES_HUB.loading = false;
    if (["resultados","relatorios"].includes(rota())) render(true);
  }

  async function ensureResPubDetail(linkId, force){
    if (!linkId) return;
    if (RES_HUB.detail[linkId] && !force) return;
    RES_HUB.detail[linkId] = {loading:true};
    try {
      const d = await DB.fetchAnalytics({linkId, force});
      RES_HUB.detail[linkId] = d;
    } catch(e){
      RES_HUB.detail[linkId] = {erro: e.message || String(e)};
    }
    if (rota() === "respub-" + linkId || rota() === "relatorios") render(true);
  }

  function instByRef(refId, instId){
    return (S.formularios || []).find(f => f.id === refId || f.dbId === instId || f.id === instId)
      || (FORMS_NATIVOS || []).find(f => f.id === refId || f.id === instId) || null;
  }

  function localPubSources(){
    const bySlug = {};
    (S.respPub || []).forEach(r => {
      if (!r || !r.slug) return;
      (bySlug[r.slug] = bySlug[r.slug] || []).push(r);
    });
    const out = [];
    Object.entries(bySlug).forEach(([slug, rows]) => {
      const f = (S.formularios || []).find(x => x.link && x.link.slug === slug);
      if (f && f.link && f.link.db && (RES_HUB.data.links || []).some(l => l.slug === slug)) return;
      const indVals = rows.map(r => r.res && r.res.geral).filter(v => v != null).map(Number);
      out.push({
        id: "loc_" + slug, slug, nome: f ? f.nome : ("Link #" + slug),
        client_id: f ? f.cliente : null, instrument_id: f ? f.id : null,
        ativo: !f || !f.link || f.link.ativo !== false, anonimo: f ? f.anon : true,
        total: rows.length, indice: indVals.length ? Math.round(avg(indVals)) : null, local: true, rows, form: f
      });
    });
    return out;
  }

  function vResultadosUnificado(){
    if (!can("ver_resultados")){
      return head("Diagnósticos", "Central de resultados", "", "") + `<div class="empty">Seu perfil (${esc(perfilEfetivo())}) não tem permissão para visualizar resultados. Solicite liberação ao administrador.</div>`;
    }
    if (SB.ok && !RES_HUB.loaded && !RES_HUB.loading) setTimeout(() => ensureResHub(false), 30);
    if (SB.ok && !RGW.reportsLoaded && typeof DB !== "undefined" && DB.listReports){
      RGW.reportsLoaded = true;
      DB.listReports(S.clienteSel || null, false).then(() => { if (rota() === "resultados") render(true); });
    }
    const dbLinks = (RES_HUB.data.links || []).filter(l => (!S.clienteSel || !l.client_id || l.client_id === S.clienteSel) && canViewDiagResult(instByRef(l.instrument_ref, l.instrument_id), "resultado"));
    const locLinks = localPubSources().filter(l => (!S.clienteSel || !l.client_id || l.client_id === S.clienteSel) && canViewDiagResult(l.form, "resultado"));
    const links = [...dbLinks, ...locLinks];
    const camps = fc(S.campanhas || []).filter(c => c.respostas.length && canViewDiagResult(instByRef(c.form, c.form), "resultado"));
    const apls = fc(S.aplicacoes || []).filter(a => canViewDiagResult(instByRef(a.form, a.form), "resultado"));

    const totalLinksResp = sum(links, l => Number(l.total || 0));
    const totalCampResp = sum(camps, c => c.respostas.filter(r => r.ok).length);
    const fontes = [];
    links.forEach(l => fontes.push({
      tipo:"Link público", id:l.id, nome:l.nome, cliente: l.client_id ? cliNome(l.client_id) : "Link público",
      status: l.ativo ? '<span class="pill p-ok">Ativo</span>' : '<span class="pill p-mut">Pausado</span>',
      total: Number(l.total || 0), indice: l.indice != null ? Math.round(l.indice) : "—",
      rota: "respub-" + l.id, srcKey: "link:" + l.id
    }));
    camps.forEach(c => {
      const x = calcCamp(c);
      fontes.push({
        tipo:"Campanha", id:c.id, nome:c.nome, cliente:cliNome(c.cliente),
        status: campPill(c.status), total: x.R.length, indice: Math.round(x.indice),
        rota: "res-" + c.id, srcKey: "camp:" + c.id
      });
    });
    apls.forEach(a => {
      const f = formById(a.form), r = apurar(f, a.resp);
      fontes.push({
        tipo:"Aplicado", id:a.id, nome:f.nome, cliente:cliNome(a.cliente),
        status:'<span class="pill p-ok">Concluído</span>', total:1, indice:Math.round(r.pctGeral),
        rota:"diag-" + a.id, srcKey:"apl:" + a.id
      });
    });

    const saved = ((typeof DB !== "undefined" && DB.reports && DB.reports.length) ? DB.reports : (S.relatoriosSalvos || []));

    return head("Diagnósticos", "Central de resultados",
      "Resultados em tempo real de todos os diagnósticos (Links Públicos, Campanhas e Aplicados), respeitando k-anonimato e visibilidade.",
      `<button class="btn" data-act="res-refresh">${ico("search",14)} Atualizar</button><a class="btn" href="#biblioteca">${ico("plus",14)} Novo diagnóstico</a>${can("ver_relatorios")?`<a class="btn primary" href="#relatorios">${ico("doc",14)} Relatórios</a>`:""}`)
    + `<div class="grid g4" style="margin-bottom:20px">
        ${kpi("Diagnósticos com dados", fontes.length, `${links.length} link(s) · ${camps.length} campanha(s) · ${apls.length} aplicado(s)`, "pulse", "acc")}
        ${kpi("Respostas em links públicos", totalLinksResp, "coleta por link / QR Code", "link", totalLinksResp ? "ok" : "")}
        ${kpi("Respostas em campanhas", totalCampResp, "coleta por convite", "users", totalCampResp ? "ok" : "")}
        ${kpi("Relatórios salvos", saved.length, "histórico versionado (SHA-256)", "doc", "g")}
      </div>`
    + (RES_HUB.loading ? `<div class="card small muted" style="text-align:center;padding:24px;margin-bottom:18px">Consultando resultados no banco de dados…</div>`
      : fontes.length ? `<div style="margin-bottom:20px">${tbl(["Diagnóstico","Canal","Cliente","Status",">Respostas",">Índice","Ações"], fontes.map(f => `<tr>
          <td class="b"><a href="#${f.rota}" style="color:inherit;text-decoration:none">${esc(f.nome)}</a></td>
          <td><span class="tag">${esc(f.tipo)}</span></td>
          <td>${esc(f.cliente)}</td>
          <td>${f.status}</td>
          <td class="r num b">${f.total}</td>
          <td class="r num b">${f.indice}</td>
          <td class="r"><div class="row" style="justify-content:flex-end;gap:6px">
            <a class="btn sm" href="#${f.rota}">${ico("chart",13)} Analisar</a>
            ${f.total > 0 && can("ver_relatorios") ? `<button class="btn sm primary" data-act="rel-abrir-fonte" data-src="${esc(f.srcKey)}">${ico("doc",13)} Relatório</button>` : ""}
          </div></td>
        </tr>`))}</div>`
      : `<div class="card" style="text-align:center;padding:36px;margin-bottom:20px">
          <span class="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-500" style="margin:0 auto 12px">${ico("chart",22)}</span>
          <h3>Nenhum diagnóstico com respostas visíveis ainda</h3>
          <p class="small muted" style="max-width:480px;margin:6px auto 16px">Crie e publique um diagnóstico em <b>Novo Diagnóstico</b> para gerar um link público ou QR Code e começar a receber respostas.</p>
          <a class="btn primary" href="#biblioteca">${ico("plus",14)} Novo Diagnóstico</a>
        </div>`)
    + (can("ver_relatorios") ? `<div class="card"><div class="card-h"><div><h3>Relatórios gerados</h3><p class="xs muted">Relatórios salvos disponíveis para visualização e impressão em PDF.</p></div><a class="btn sm" href="#relatorios">${ico("plus",13)} Gerar novo relatório</a></div>
        ${tbl(["Data","Título","Modelo","Assinatura","Ações"], saved.slice(0,10).map(r=>`<tr>
          <td class="num small">${new Date(r.created_at).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</td>
          <td class="b small">${esc(r.titulo)}</td>
          <td><span class="tag">${esc(r.modelo||"exec")}</span></td>
          <td class="xs muted num">${r.sha256?esc(r.sha256.slice(0,14))+"…":"—"}</td>
          <td class="r"><button class="btn sm" data-act="rep-ver" data-id="${esc(r.id)}">${ico("doc",13)} Abrir / PDF</button></td>
        </tr>`), {empty:"Nenhum relatório salvo ainda. Clique em <b>Relatório</b> em qualquer diagnóstico acima para gerar o primeiro."})}</div>` : "");
  }

  const RP_ST = {
    linkId: "", empresa: "", depto: "", cargo: "", prof: "",
    sortBy: "data", sortDir: "desc"
  };

  function rpResolveDetail(linkId){
    let d = RES_HUB.detail[linkId];
    if (linkId && linkId.startsWith("loc_")){
      const loc = localPubSources().find(x => x.id === linkId);
      if (loc){
        const dimsMap = {}, dailyMap = {};
        loc.rows.forEach(r => {
          (r.res && r.res.dims || []).forEach(dm => (dimsMap[dm.d] = dimsMap[dm.d] || []).push(Number(dm.pct)));
          const dia = String(r.data || "").slice(0,10);
          if (dia) dailyMap[dia] = (dailyMap[dia]||0)+1;
        });
        d = {
          fonte:"public_link", id:loc.id, client_id:loc.client_id, instrument_id:loc.instrument_id, slug:loc.slug, nome:loc.nome,
          ativo:loc.ativo, anonimo:loc.anonimo, k:S.politicas.k||5, total:loc.total, indice:loc.indice,
          favorabilidade:null, enps:null,
          dimensoes:Object.entries(dimsMap).map(([dm,vs])=>({d:dm,pct:Math.round(avg(vs)),n:vs.length})),
          diario:Object.entries(dailyMap).sort((a,b)=>a[0].localeCompare(b[0])).map(([dia,n])=>({dia,n})),
          respostas:loc.rows.map(r=>({data:r.data, anon:r.anon, ident:can("verIdent")?(r.ident||{}):{}, geral:r.res&&r.res.geral, dims:r.res&&r.res.dims}))
        };
      }
    }
    return d;
  }

  function rpTone(v){ return v == null ? "mut" : (v >= 70 ? "ok" : v >= 55 ? "warn" : "crit"); }
  function rpColor(v){ return v == null ? "var(--muted)" : (v >= 70 ? "var(--ok)" : v >= 55 ? "var(--warn)" : "var(--crit)"); }
  function rpFaixaLabel(v){ return v == null ? "—" : (v >= 70 ? "Saudável" : v >= 55 ? "Atenção" : "Crítico"); }

  function rpCompute(linkId){
    const d = rpResolveDetail(linkId);
    if (!d || d.loading || d.erro) return { d };
    const inst = instByRef(d.instrument_id, d.instrument_id);
    const cols = S.colaboradores || [];
    const sets = S.setores || [];
    const defaultCid = d.client_id || (inst && inst.cliente) || "";

    const enriched = (Array.isArray(d.respostas) ? d.respostas : []).map((r, idx) => {
      const ident = r.ident || {};
      const emailLow = String(ident.email || "").trim().toLowerCase();
      const nomeLow = String(ident.nome || "").trim().toLowerCase();
      let col = null;
      if (!r.anon){
        if (emailLow) col = cols.find(p => String(p.email || "").trim().toLowerCase() === emailLow) || null;
        if (!col && nomeLow) col = cols.find(p => String(p.nome || "").trim().toLowerCase() === nomeLow) || null;
        if (!col && nomeLow) col = cols.find(p => String(p.nome || "").trim().toLowerCase().startsWith(nomeLow + " ")) || null;
      }
      const setorObj = col && col.setor ? sets.find(s => s.id === col.setor || s.nome === col.setor) : null;
      const empId = (col && col.cliente) || ident.cliente_id || defaultCid || "";
      const empObj = empId ? CLI(empId) : null;
      const empresaNome = (empObj && empObj.fantasia) || ident.empresa || "Geral";
      const depto = (setorObj && setorObj.nome) || (col && col.setor && !col.setor.includes("_s") ? col.setor : "") || ident.setor || ident.departamento || "Não informado";
      const cargo = (col && col.cargo) || ident.cargo || "Não informado";
      const nomeCompleto = r.anon
        ? "Participante anônimo"
        : ((col && col.nome) || ident.nome || (can("verIdent") ? "Participante identificado" : "Protegido (LGPD)"));
      const foto = (col && col.foto) || ident.foto || "";
      const dimsRow = (Array.isArray(r.dims) ? r.dims : []).map(dm => ({ d: dm.d, pct: Math.round(Number(dm.pct || 0)) }));
      const geral = r.geral != null ? Math.round(Number(r.geral)) : (dimsRow.length ? Math.round(avg(dimsRow.map(x => x.pct))) : null);
      const dataMs = r.data ? (new Date(r.data).getTime() || 0) : 0;
      const personKey = r.anon ? ("anon_" + idx) : (col ? ("col_" + col.id) : (emailLow || nomeCompleto.toLowerCase()));
      return {
        idx, raw: r, anon: !!r.anon, col, personKey,
        nomeCompleto, foto, depto, cargo, empresaId: empId, empresaNome,
        data: r.data, dataMs, geral, dims: dimsRow
      };
    });

    const optEmps = [...new Set(enriched.map(x => x.empresaNome))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
    const optDeptos = [...new Set(enriched.map(x => x.depto))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
    const optCargos = [...new Set(enriched.map(x => x.cargo))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
    const optProfs = [...new Set(enriched.map(x => x.nomeCompleto))].filter(Boolean).sort((a,b)=>a.localeCompare(b));

    const hasFilter = !!(RP_ST.empresa || RP_ST.depto || RP_ST.cargo || RP_ST.prof);
    const qProf = (RP_ST.prof || "").trim().toLowerCase();
    const filtered = enriched.filter(x =>
      (!RP_ST.empresa || x.empresaNome === RP_ST.empresa) &&
      (!RP_ST.depto || x.depto === RP_ST.depto) &&
      (!RP_ST.cargo || x.cargo === RP_ST.cargo) &&
      (!qProf || x.nomeCompleto.toLowerCase().includes(qProf))
    );

    // Dimensões recalculadas conforme recorte
    let dims = [];
    if (!hasFilter && Array.isArray(d.dimensoes) && d.dimensoes.length){
      dims = d.dimensoes.map(x => ({ d: x.d, pct: Math.round(Number(x.pct || 0)), n: Number(x.n || 0) }));
    } else {
      const dmMap = {};
      filtered.forEach(r => r.dims.forEach(dm => (dmMap[dm.d] = dmMap[dm.d] || []).push(dm.pct)));
      dims = Object.entries(dmMap).map(([dm, vs]) => ({ d: dm, pct: Math.round(avg(vs)), n: vs.length }));
    }
    dims.sort((a,b) => a.pct - b.pct);

    const gerals = filtered.map(x => x.geral).filter(v => v != null);
    const total = hasFilter ? filtered.length : (d.total != null ? Number(d.total) : enriched.length);
    const indice = !hasFilter && d.indice != null ? Math.round(Number(d.indice)) : (gerals.length ? Math.round(avg(gerals)) : null);
    const favorabilidade = !hasFilter && d.favorabilidade != null
      ? Number(d.favorabilidade)
      : (dims.length ? Math.round(dims.filter(x => x.pct >= 70).length / dims.length * 100) : null);
    const enps = !hasFilter ? d.enps : null;

    // Diário
    const dayMap = {};
    filtered.forEach(r => { const k = String(r.data || "").slice(0,10); if (k) dayMap[k] = (dayMap[k] || 0) + 1; });
    const diario = (!hasFilter && Array.isArray(d.diario) && d.diario.length)
      ? d.diario.map(x => ({ l: String(x.dia || "").slice(5), v: Number(x.n || 0) }))
      : Object.entries(dayMap).sort((a,b)=>a[0].localeCompare(b[0])).slice(-14).map(([k,v]) => ({ l: k.slice(5), v }));

    // Ordenação
    const mul = RP_ST.sortDir === "asc" ? 1 : -1;
    const sorted = filtered.slice().sort((a, b) => {
      switch (RP_ST.sortBy){
        case "prof": return a.nomeCompleto.localeCompare(b.nomeCompleto) * mul;
        case "depto": return a.depto.localeCompare(b.depto) * mul;
        case "cargo": return a.cargo.localeCompare(b.cargo) * mul;
        case "geral": return ((a.geral ?? -1) - (b.geral ?? -1)) * mul;
        case "dims": {
          const avA = a.dims.length ? avg(a.dims.map(x=>x.pct)) : -1;
          const avB = b.dims.length ? avg(b.dims.map(x=>x.pct)) : -1;
          return (avA - avB) * mul;
        }
        case "data":
        default: return (a.dataMs - b.dataMs) * mul;
      }
    });

    return { d, inst, enriched, filtered, sorted, dims, total, indice, favorabilidade, enps, diario, hasFilter, optEmps, optDeptos, optCargos, optProfs };
  }

  function rpOpenKpiDrawer(linkId, kind){
    const st = rpCompute(linkId);
    if (!st.d) return;
    const { d, filtered, dims, total, indice, favorabilidade, enps, hasFilter } = st;
    const recorteTxt = hasFilter ? `Recorte filtrado (${filtered.length} de ${st.enriched.length} participações)` : `Visão completa (${total} participações)`;
    let body = "";
    if (kind === "respostas"){
      const byEmp = {}, byDep = {}, byCar = {};
      filtered.forEach(r => {
        byEmp[r.empresaNome] = (byEmp[r.empresaNome] || 0) + 1;
        byDep[r.depto] = (byDep[r.depto] || 0) + 1;
        byCar[r.cargo] = (byCar[r.cargo] || 0) + 1;
      });
      const mkGrp = (tit, obj) => `<div class="card flat" style="margin-bottom:12px"><b class="small" style="display:block;margin-bottom:8px">${tit}</b>
        ${Object.entries(obj).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div style="margin-bottom:7px"><div class="row between xs"><span>${esc(k)}</span><b>${n} (${filtered.length?Math.round(n/filtered.length*100):0}%)</b></div><div class="bar" style="height:6px;margin-top:3px"><i style="width:${filtered.length?Math.round(n/filtered.length*100):0}%;background:var(--accent)"></i></div></div>`).join("") || '<span class="xs muted">Sem registros.</span>'}</div>`;
      body = `<div class="grid g2" style="margin-bottom:14px">
        <div class="card flat"><div class="xs muted">Total no recorte</div><div style="font-size:26px;font-weight:700">${total}</div></div>
        <div class="card flat"><div class="xs muted">Modo de coleta</div><div style="font-size:15px;font-weight:600;margin-top:6px">${d.anonimo ? `Anônimo (k ≥ ${d.k||5})` : "Identificado"}</div></div>
      </div>` + mkGrp("Participações por empresa", byEmp) + mkGrp("Participações por departamento", byDep) + mkGrp("Participações por cargo", byCar);
    } else if (kind === "indice"){
      const gs = filtered.map(r => r.geral).filter(v => v != null).sort((a,b)=>a-b);
      const med = gs.length ? gs[Math.floor(gs.length/2)] : null;
      const minV = gs.length ? gs[0] : null, maxV = gs.length ? gs[gs.length-1] : null;
      const fOk = gs.filter(v=>v>=70).length, fWarn = gs.filter(v=>v>=55&&v<70).length, fCrit = gs.filter(v=>v<55).length;
      body = `<div class="grid g3" style="margin-bottom:14px">
        <div class="card flat"><div class="xs muted">Média geral</div><div style="font-size:24px;font-weight:700;color:${rpColor(indice)}">${indice ?? "—"}</div></div>
        <div class="card flat"><div class="xs muted">Mediana</div><div style="font-size:24px;font-weight:700">${med ?? "—"}</div></div>
        <div class="card flat"><div class="xs muted">Amplitude</div><div style="font-size:18px;font-weight:700;margin-top:4px">${minV!=null?`${minV} – ${maxV}`:"—"}</div></div>
      </div>
      <div class="card flat" style="margin-bottom:14px"><b class="small" style="display:block;margin-bottom:10px">Distribuição por faixa de desempenho</b>
        ${[["Saudável (70–100)", fOk, "var(--ok)"],["Atenção (55–69)", fWarn, "var(--warn)"],["Crítico (0–54)", fCrit, "var(--crit)"]].map(([l,n,c])=>`<div style="margin-bottom:8px"><div class="row between xs"><span>${l}</span><b>${n} profissional(is)</b></div><div class="bar" style="height:7px;margin-top:3px"><i style="width:${gs.length?Math.round(n/gs.length*100):0}%;background:${c}"></i></div></div>`).join("")}
      </div>
      <div class="card flat"><b class="small" style="display:block;margin-bottom:10px">Ranking de dimensões</b>
        ${dims.slice().sort((a,b)=>b.pct-a.pct).map(x=>`<div class="row between small" style="padding:5px 0;border-top:1px solid var(--line)"><span>${esc(x.d)}</span><span class="pill p-${rpTone(x.pct)}">${x.pct}/100</span></div>`).join("") || '<span class="xs muted">Sem dimensões.</span>'}
      </div>`;
    } else if (kind === "fav"){
      const favDims = dims.filter(x=>x.pct>=70), atenDims = dims.filter(x=>x.pct>=55&&x.pct<70), critDims = dims.filter(x=>x.pct<55);
      body = `<div class="card flat" style="margin-bottom:14px"><div class="xs muted">Índice de favorabilidade</div>
        <div style="font-size:30px;font-weight:700;color:var(--accent)">${favorabilidade != null ? pct(favorabilidade) : "—"}</div>
        <p class="xs muted" style="margin-top:6px">Representa a proporção de avaliações em zona favorável (respostas 4–5 ou dimensões ≥ 70).</p></div>
        <div class="grid g3" style="margin-bottom:14px">
          <div class="card flat"><div class="xs muted">Dimensões favoráveis</div><div style="font-size:20px;font-weight:700;color:var(--ok)">${favDims.length}</div></div>
          <div class="card flat"><div class="xs muted">Em atenção</div><div style="font-size:20px;font-weight:700;color:var(--warn)">${atenDims.length}</div></div>
          <div class="card flat"><div class="xs muted">Críticas</div><div style="font-size:20px;font-weight:700;color:var(--crit)">${critDims.length}</div></div>
        </div>
        <div class="card flat"><b class="small" style="display:block;margin-bottom:8px">Dimensões por favorabilidade</b>
          ${dims.slice().sort((a,b)=>b.pct-a.pct).map(x=>`<div style="margin-bottom:7px"><div class="row between xs"><span>${esc(x.d)}</span><b>${x.pct}%</b></div><div class="bar" style="height:6px;margin-top:3px"><i style="width:${x.pct}%;background:${rpColor(x.pct)}"></i></div></div>`).join("") || '<span class="xs muted">Sem dados.</span>'}
        </div>`;
    } else {
      const zona = enps == null ? "Não coletado neste instrumento" : (enps >= 50 ? "Zona de Excelência" : enps >= 30 ? "Zona de Qualidade" : enps >= 0 ? "Zona de Aperfeiçoamento" : "Zona Crítica");
      body = `<div class="card flat" style="margin-bottom:14px"><div class="xs muted">eNPS (Employee Net Promoter Score)</div>
        <div style="font-size:32px;font-weight:700;color:${enps==null?"var(--muted)":enps>=30?"var(--ok)":"var(--warn)"}">${enps != null ? Math.round(enps) : "—"}</div>
        <div class="small" style="margin-top:6px"><b>${zona}</b></div>
        <p class="xs muted" style="margin-top:6px">Calculado pela diferença entre % de promotores (notas 9–10) e % de detratores (notas 0–6) quando o instrumento inclui pergunta eNPS.</p></div>`;
    }
    const titMap = { respostas:"Detalhes · Respostas válidas", indice:"Detalhes · Índice geral", fav:"Detalhes · Favorabilidade", enps:"Detalhes · eNPS" };
    uxDrawer(`<div class="row between" style="margin-bottom:12px"><div><div class="xs muted">${esc(d.nome)}</div><h2 style="margin:2px 0 0">${titMap[kind]||"Detalhes do indicador"}</h2><div class="xs muted" style="margin-top:2px">${esc(recorteTxt)}</div></div><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>${body}`, false);
  }

  function rpOpenDimDrawer(linkId, dimName){
    const st = rpCompute(linkId);
    if (!st.d) return;
    const dimObj = st.dims.find(x => x.d === dimName);
    const items = st.filtered.map(r => {
      const hit = r.dims.find(dm => dm.d === dimName);
      return hit ? { r, pct: hit.pct } : null;
    }).filter(Boolean).sort((a,b) => a.pct - b.pct);
    const html = `<div class="row between" style="margin-bottom:14px">
      <div><div class="xs muted">Dimensão · ${esc(st.d.nome)}</div><h2 style="margin:2px 0 0">${esc(dimName)}</h2></div>
      <button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button>
    </div>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="card flat"><div class="xs muted">Média</div><div style="font-size:26px;font-weight:700;color:${rpColor(dimObj&&dimObj.pct)}">${dimObj?dimObj.pct:"—"}</div></div>
      <div class="card flat"><div class="xs muted">Classificação</div><div style="margin-top:6px"><span class="pill p-${rpTone(dimObj&&dimObj.pct)}">${rpFaixaLabel(dimObj&&dimObj.pct)}</span></div></div>
      <div class="card flat"><div class="xs muted">Avaliações</div><div style="font-size:24px;font-weight:700">${items.length}</div></div>
    </div>
    ${can("editar") ? `<div class="row" style="margin-bottom:14px"><button class="btn sm primary" data-act="plano-de-dim" data-t="${esc(dimName + " — " + st.d.nome)}">${ico("plus",14)} Criar plano de ação para esta dimensão</button></div>` : ""}
    <div class="card flat"><b class="small" style="display:block;margin-bottom:10px">Resultados por participante (clique para abrir o perfil)</b>
      ${items.map(it => `<button type="button" class="rp-dim-row" style="width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);cursor:pointer" data-act="rp-prof-drawer" data-link="${esc(linkId)}" data-idx="${it.r.idx}" data-dim="${esc(dimName)}">
        <div class="row between nowrap" style="gap:10px">
          <div class="row nowrap" style="gap:8px;min-width:0">${avatar(it.r.nomeCompleto,"sm",it.r.foto)}<div style="min-width:0"><div class="small b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.r.nomeCompleto)}</div><div class="xs muted">${esc(it.r.depto)} · ${esc(it.r.cargo)}</div></div></div>
          <span class="pill p-${rpTone(it.pct)}">${it.pct}/100</span>
        </div>
        <div class="bar" style="height:6px;margin-top:6px"><i style="width:${it.pct}%;background:${rpColor(it.pct)}"></i></div>
      </button>`).join("") || '<p class="xs muted">Nenhum participante com pontuação nesta dimensão.</p>'}
    </div>`;
    uxDrawer(html, false);
  }

  function rpOpenProfDrawer(linkId, respIdx, focusDim){
    const st = rpCompute(linkId);
    if (!st.d) return;
    const item = st.enriched.find(x => x.idx === Number(respIdx));
    if (!item) return;
    const mesmas = st.enriched.filter(x => x.personKey === item.personKey).sort((a,b) => b.dataMs - a.dataMs);
    const dimMediaMap = {};
    st.dims.forEach(dm => { dimMediaMap[dm.d] = dm.pct; });
    const selDim = focusDim || (item.dims[0] ? item.dims[0].d : "");
    const selDimObj = item.dims.find(x => x.d === selDim) || null;
    const mediaGrupoDim = selDimObj && dimMediaMap[selDimObj.d] != null ? dimMediaMap[selDimObj.d] : null;
    const deltaDim = selDimObj && mediaGrupoDim != null ? (selDimObj.pct - mediaGrupoDim) : null;

    const radarHtml = item.dims.length >= 3
      ? `<div class="card flat" style="margin-bottom:14px"><b class="small" style="display:block;margin-bottom:4px">Radar individual × Média do grupo</b>
          ${chartRadar(item.dims.map(x=>x.d), [
            { name: item.nomeCompleto.split(" ")[0], vals: item.dims.map(x=>x.pct), c: "#465fff" },
            { name: "Média do grupo", vals: item.dims.map(x=>dimMediaMap[x.d] ?? 0), c: "#94a3b8", dash: true }
          ], { max: 100, h: 320, size: 115, fontSize: "11px" })}</div>`
      : "";

    const dimDetailHtml = selDimObj ? `<div class="card flat" style="margin-bottom:14px;border-left:4px solid ${rpColor(selDimObj.pct)}">
      <div class="row between" style="gap:8px;margin-bottom:8px">
        <div><div class="xs muted">Detalhes do resultado selecionado</div><h3 style="margin:2px 0 0">${esc(selDimObj.d)}</h3></div>
        <span class="pill p-${rpTone(selDimObj.pct)}" style="font-size:13px">${selDimObj.pct}/100 · ${rpFaixaLabel(selDimObj.pct)}</span>
      </div>
      <div class="grid g3" style="margin-bottom:10px">
        <div class="card flat" style="padding:10px"><div class="xs muted">Nota individual</div><div style="font-size:20px;font-weight:700;color:${rpColor(selDimObj.pct)}">${selDimObj.pct}</div></div>
        <div class="card flat" style="padding:10px"><div class="xs muted">Média do recorte</div><div style="font-size:20px;font-weight:700">${mediaGrupoDim != null ? mediaGrupoDim : "—"}</div></div>
        <div class="card flat" style="padding:10px"><div class="xs muted">Diferença (Δ)</div><div style="font-size:20px;font-weight:700;color:${deltaDim==null?"var(--muted)":deltaDim>=0?"var(--ok)":"var(--crit)"}">${deltaDim==null?"—":(deltaDim>=0?"+":"")+deltaDim}</div></div>
      </div>
      <p class="xs muted" style="margin:0 0 10px">${selDimObj.pct >= 70 ? "Ponto forte consolidado neste recorte. Recomenda-se potencializar e compartilhar boas práticas." : selDimObj.pct >= 55 ? "Desempenho em faixa de atenção. Recomenda-se alinhamento com a liderança e ações direcionadas no PDI." : "Oportunidade prioritária de desenvolvimento. Recomenda-se plano de ação imediato e acompanhamento próximo."}</p>
      ${can("editar") ? `<button class="btn sm" data-act="plano-de-dim" data-t="${esc(selDimObj.d + " — " + item.nomeCompleto)}">${ico("plus",13)} Criar ação para ${esc(selDimObj.d)}</button>` : ""}
    </div>` : "";

    const html = `<div class="row between" style="align-items:flex-start;margin-bottom:14px">
      <div class="row nowrap" style="gap:12px;align-items:center">
        ${avatar(item.nomeCompleto, "lg", item.foto)}
        <div>
          <h2 style="margin:0;font-size:20px">${esc(item.nomeCompleto)}</h2>
          <div class="xs muted" style="margin-top:3px">${esc(item.cargo)} · ${esc(item.depto)}</div>
          <div class="row" style="gap:6px;margin-top:6px">
            <span class="pill p-g">${ico("building",11)} ${esc(item.empresaNome)}</span>
            <span class="pill p-mut">${ico("cal",11)} ${item.data ? new Date(item.data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}) : "—"}</span>
          </div>
        </div>
      </div>
      <button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button>
    </div>
    ${mesmas.length > 1 ? `<div style="margin-bottom:12px"><div class="xs muted" style="margin-bottom:6px">Participações deste profissional (${mesmas.length}):</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${mesmas.map(m => `<button type="button" class="btn sm ${m.idx===item.idx?"primary":""}" data-act="rp-prof-drawer" data-link="${esc(linkId)}" data-idx="${m.idx}">${m.data?new Date(m.data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):"Execução"} · ${m.geral??"—"}</button>`).join("")}</div></div>` : ""}
    <div class="grid g2" style="margin-bottom:14px">
      <div class="card flat"><div class="xs muted">Índice geral individual</div><div style="font-size:28px;font-weight:700;color:${rpColor(item.geral)}">${item.geral != null ? item.geral : "—"} <span class="xs muted" style="font-weight:500">/ 100</span></div></div>
      <div class="card flat"><div class="xs muted">Classificação</div><div style="margin-top:8px"><span class="pill p-${rpTone(item.geral)}" style="font-size:13px">${rpFaixaLabel(item.geral)}</span></div></div>
    </div>
    ${dimDetailHtml}
    <div class="card flat" style="margin-bottom:14px">
      <div class="row between" style="margin-bottom:8px"><b class="small">Todos os resultados por dimensão</b><span class="xs muted">Clique em uma dimensão para detalhar</span></div>
      ${item.dims.length ? item.dims.slice().sort((a,b)=>a.pct-b.pct).map(dm => {
        const mg = dimMediaMap[dm.d];
        const dl = mg != null ? dm.pct - mg : null;
        const on = dm.d === selDim;
        return `<button type="button" class="rp-prof-dim ${on?"on":""}" data-act="rp-prof-drawer" data-link="${esc(linkId)}" data-idx="${item.idx}" data-dim="${esc(dm.d)}">
          <div class="row between small" style="gap:8px">
            <span class="b">${esc(dm.d)}</span>
            <span class="row nowrap" style="gap:6px">
              ${dl!=null?`<span class="xs" style="color:${dl>=0?"var(--ok)":"var(--crit)"}">${dl>=0?"+":""}${dl} vs grupo</span>`:""}
              <b class="num" style="color:${rpColor(dm.pct)}">${dm.pct}</b>
            </span>
          </div>
          <div class="bar" style="height:7px;margin-top:5px"><i style="width:${Math.min(100,Math.max(0,dm.pct))}%;background:${rpColor(dm.pct)}"></i></div>
        </button>`;
      }).join("") : '<p class="xs muted">Sem dimensões registradas nesta participação.</p>'}
    </div>
    ${radarHtml}`;

    uxDrawer(html, true);
  }

  function vResPub(){
    const linkId = rota().slice(7);
    if (RP_ST.linkId !== linkId){
      RP_ST.linkId = linkId; RP_ST.empresa = ""; RP_ST.depto = ""; RP_ST.cargo = ""; RP_ST.prof = "";
      RP_ST.sortBy = "data"; RP_ST.sortDir = "desc";
    }
    const st = rpCompute(linkId);
    const d = st.d;
    if (!d && SB.ok){ setTimeout(() => ensureResPubDetail(linkId, false), 30); return head("Resultados","Carregando diagnóstico…","","") + `<div class="card small muted" style="padding:28px;text-align:center">Buscando respostas e indicadores no banco de dados…</div>`; }
    if (!d || d.loading) return head("Resultados","Carregando diagnóstico…","","") + `<div class="card small muted" style="padding:28px;text-align:center">Calculando indicadores…</div>`;
    if (d.erro) return head("Resultados","Não foi possível carregar","","") + `<div class="empty">${esc(d.erro)} <a href="#resultados">Voltar</a></div>`;

    const inst = st.inst;
    if (!canViewDiagResult(inst, "resultado")){
      return head("Resultados","Acesso restrito","","") + `<div class="empty">O administrador restringiu a visualização dos resultados deste diagnóstico. <a href="#resultados">Voltar</a></div>`;
    }
    const rc = (inst && inst.resultConfig) || {};
    const showIdx = rc.mostrar_indice !== false && rc.formato !== "qualitativo";
    const showDims = rc.mostrar_dimensoes !== false && rc.formato !== "resumo" && rc.formato !== "qualitativo";
    const { dims, total, indice, favorabilidade, enps, diario, sorted, enriched, hasFilter, optEmps, optDeptos, optCargos } = st;
    const base = typeof PUB_BASE !== "undefined" ? PUB_BASE : (location.origin + location.pathname);
    const pubUrl = d.slug ? base + "#pub-" + d.slug : "";

    const kpiBtn = (kind, label, val, sub, icn, tone) => {
      const t = TONE[tone];
      return `<button type="button" class="card kpi fade-up rp-kpi-click" data-act="rp-kpi" data-link="${esc(linkId)}" data-k="${kind}" title="Clique para ver detalhes de ${esc(label)}">
        <div class="row between" style="width:100%"><div class="ic" style="${t?`color:var(--${t})`:""}">${ico(icn,22)}</div><span class="xs muted rp-kpi-hint">Detalhes →</span></div>
        <span class="small muted">${esc(label)}</span>
        <span class="v num">${val}</span>
        ${sub?`<span class="xs muted" style="margin-top:4px">${sub}</span>`:""}
      </button>`;
    };

    const sortTh = (col, label, right) => {
      const active = RP_ST.sortBy === col;
      const arrow = active ? (RP_ST.sortDir === "asc" ? "↑" : "↓") : "⇅";
      return `<th class="${right?"r":""}"><button type="button" class="rp-sort-th ${active?"on":""}" data-act="rp-sort" data-col="${col}">${esc(label)} <span class="rp-sort-ic">${arrow}</span></button></th>`;
    };

    const melhorDim = dims.length ? dims[dims.length - 1] : null;
    const menorDim = dims.length ? dims[0] : null;

    const miniBarsHtml = (rDims) => {
      if (!showDims) return '<span class="xs muted">Oculto pela configuração</span>';
      if (!rDims || !rDims.length) return '<span class="xs muted">—</span>';
      const top = rDims.slice(0, 4);
      return `<div class="rp-mini-bars">${top.map(dm => {
        const curto = dm.d.length > 22 ? dm.d.slice(0, 20) + "…" : dm.d;
        return `<div class="rp-mini-row" title="${esc(dm.d)}: ${dm.pct}/100">
          <span class="rp-mini-lbl">${esc(curto)}</span>
          <div class="bar rp-mini-track"><i style="width:${Math.min(100,Math.max(0,dm.pct))}%;background:${rpColor(dm.pct)}"></i></div>
          <b class="num rp-mini-val" style="color:${rpColor(dm.pct)}">${dm.pct}</b>
        </div>`;
      }).join("")}${rDims.length > 4 ? `<div class="xs muted" style="margin-top:2px">+${rDims.length - 4} dimensão(ões) no painel</div>` : ""}</div>`;
    };

    return `<div class="crumbs" style="margin-bottom:8px"><a href="#resultados">Resultados</a> / ${esc(d.nome)}</div>`
    + head("Resultados · Link público", esc(d.nome), `${total} resposta(s) válidas · ${d.anonimo ? "Participação anônima (k ≥ " + (d.k||5) + ")" : "Participação identificada"} · Formato: ${esc(rc.formato||"completo")}`,
      `<button class="btn" data-act="respub-refresh" data-id="${esc(linkId)}">${ico("search",14)} Atualizar</button>${pubUrl?`<button class="btn" data-act="copy-txt" data-v="${esc(pubUrl)}">${ico("link",14)} Copiar link</button>`:""}${can("ver_relatorios")?`<button class="btn primary" data-act="rel-abrir-fonte" data-src="link:${esc(linkId)}">${ico("doc",14)} Gerar relatório</button>`:""}`)
    + (d.anonimo && d.total > 0 && d.total < (d.k || 5) ? `<div class="banner info"><span><b>Proteção LGPD (k-anonimato):</b> este diagnóstico tem ${d.total} resposta(s), abaixo do limiar k=${d.k||5}. Aguarde mais participações antes de compartilhar recortes por área.</span></div>` : "")
    + `<div class="card" style="padding:14px 16px;margin-bottom:18px">
        <div class="row between" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">
          <div class="row" style="gap:8px">${ico("filter",16)}<b class="small">Filtros da visão completa</b><span class="pill p-g">${sorted.length} de ${enriched.length} participação(ões)</span></div>
          ${hasFilter ? `<button type="button" class="btn sm ghost" data-act="rp-clear-filters">Limpar filtros</button>` : `<span class="xs muted">Filtre por empresa, departamento, cargo ou profissional</span>`}
        </div>
        <div class="grid g4" style="gap:10px">
          <div class="field" style="margin:0"><label for="rpFiltEmp" class="xs muted">Empresa</label>
            <select id="rpFiltEmp"><option value="">Todas as empresas (${optEmps.length})</option>${optEmps.map(e=>`<option value="${esc(e)}" ${RP_ST.empresa===e?"selected":""}>${esc(e)}</option>`).join("")}</select>
          </div>
          <div class="field" style="margin:0"><label for="rpFiltDep" class="xs muted">Departamento</label>
            <select id="rpFiltDep"><option value="">Todos os departamentos (${optDeptos.length})</option>${optDeptos.map(dp=>`<option value="${esc(dp)}" ${RP_ST.depto===dp?"selected":""}>${esc(dp)}</option>`).join("")}</select>
          </div>
          <div class="field" style="margin:0"><label for="rpFiltCar" class="xs muted">Cargo</label>
            <select id="rpFiltCar"><option value="">Todos os cargos (${optCargos.length})</option>${optCargos.map(cg=>`<option value="${esc(cg)}" ${RP_ST.cargo===cg?"selected":""}>${esc(cg)}</option>`).join("")}</select>
          </div>
          <div class="field" style="margin:0"><label for="rpFiltProf" class="xs muted">Profissional</label>
            <input id="rpFiltProf" type="search" value="${esc(RP_ST.prof)}" placeholder="Buscar por nome completo…">
          </div>
        </div>
      </div>`
    + `<div class="grid g4" style="margin-bottom:18px">
        ${kpiBtn("respostas", "Respostas válidas", total, hasFilter ? "no recorte filtrado" : "coletadas pelo link", "users", total >= (d.k||5) ? "ok" : "warn")}
        ${showIdx ? kpiBtn("indice", "Índice geral", indice != null ? indice : "—", "média 0–100 das dimensões", "chart", indice == null ? "" : (indice >= 70 ? "ok" : indice >= 55 ? "warn" : "crit")) : ""}
        ${showIdx ? kpiBtn("fav", "Favorabilidade", favorabilidade != null ? pct(favorabilidade) : "—", "respostas favoráveis (4–5)", "heart", "acc") : ""}
        ${showIdx ? kpiBtn("enps", "eNPS", enps != null ? Math.round(enps) : "—", "promotores − detratores", "star", enps == null ? "" : (enps >= 30 ? "ok" : "warn")) : ""}
      </div>`
    + (showDims ? `<div class="grid g2" style="margin-bottom:18px;align-items:stretch">
        <div class="card" style="display:flex;flex-direction:column">
          <div class="card-h"><h3>${ico("chart",17)} Resultado por dimensão</h3><span class="xs muted">horizontal · menor → maior</span></div>
          ${dims.length ? `<div style="flex:1;display:flex;flex-direction:column;gap:6px">${dims.map(x => `<div class="rp-dim-row" data-act="rp-dim-drawer" data-link="${esc(linkId)}" data-d="${esc(x.d)}" title="Clique para detalhar ${esc(x.d)}">
            <div class="row between nowrap" style="gap:8px;margin-bottom:4px">
              <div class="row nowrap" style="gap:6px;min-width:0"><b class="small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.d)}</b><span class="xs muted">(${x.n})</span></div>
              <div class="row nowrap" style="gap:6px">
                <span class="pill p-${rpTone(x.pct)}" style="padding:1px 8px;font-size:12px">${x.pct}</span>
                ${can("editar") && x.pct < 65 ? `<button type="button" class="btn sm ghost" style="padding:2px 7px;font-size:11px" data-act="plano-de-dim" data-t="${esc(x.d + " — " + d.nome)}" title="Criar plano de ação">${ico("plus",11)} Ação</button>` : ""}
              </div>
            </div>
            <div class="bar" style="height:9px"><i style="width:${Math.min(100,Math.max(0,x.pct))}%;background:${rpColor(x.pct)}"></i></div>
          </div>`).join("")}</div>` : `<p class="small muted">Sem perguntas pontuáveis com respostas neste recorte.</p>`}
        </div>
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div class="card-h"><h3>${ico("target",17)} ${dims.length >= 3 ? "Radar das dimensões" : "Evolução de respostas (14 dias)"}</h3>${dims.length>=3?`<span class="xs muted">escala 0–100</span>`:""}</div>
          <div style="flex:1;display:flex;align-items:center;justify-content:center;min-height:410px">
            ${dims.length >= 3
              ? `<div style="width:100%">${chartRadar(dims.map(x => x.d), [{name:"Média do recorte", vals:dims.map(x => Math.round(x.pct)), c:"#465fff"}], {max:100, h:430, size:155, fontSize:"12px"})}</div>`
              : (diario.length ? `<div style="width:100%">${chartCols(diario, {h:280, name:"Respostas"})}</div>` : `<p class="small muted">Aguardando mais respostas para exibir o gráfico.</p>`)}
          </div>
          ${melhorDim && menorDim && dims.length >= 3 ? `<div class="row between" style="gap:10px;padding-top:10px;border-top:1px solid var(--line);flex-wrap:wrap">
            <span class="xs">${ico("check",13)} <b>Destaque:</b> ${esc(melhorDim.d)} <span class="pill p-ok">${melhorDim.pct}</span></span>
            <span class="xs">${ico("alert",13)} <b>Prioridade:</b> ${esc(menorDim.d)} <span class="pill p-${rpTone(menorDim.pct)}">${menorDim.pct}</span></span>
          </div>` : ""}
        </div>
      </div>` : "")
    + (showDims && dims.length >= 3 && diario.length ? `<div class="card" style="margin-bottom:18px"><div class="card-h"><h3>${ico("cal",16)} Respostas por dia</h3><span class="xs muted">Últimos 14 dias</span></div>${chartCols(diario, {h:170, name:"Respostas"})}</div>` : "")
    + `<div class="card">
        <div class="card-h">
          <div><h3 style="margin:0">${ico("users",17)} Participantes (${sorted.length})</h3><div class="xs muted" style="margin-top:2px">Clique em qualquer profissional para abrir o painel lateral com todos os resultados detalhados</div></div>
          <span class="pill p-g">${d.anonimo ? "Modo anônimo" : (can("verIdent") ? "Identificação ativa" : "Protegido (LGPD)")}</span>
        </div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr>
            ${sortTh("prof","Profissional")}
            ${sortTh("depto","Departamento")}
            ${sortTh("cargo","Cargo")}
            ${sortTh("data","Data e hora")}
            ${showIdx ? sortTh("geral","Índice geral", true) : ""}
            ${sortTh("dims","Resumo das dimensões")}
            <th class="r">Ações</th>
          </tr></thead>
          <tbody>${sorted.length ? sorted.map(r => `<tr class="click" data-act="rp-prof-drawer" data-link="${esc(linkId)}" data-idx="${r.idx}">
            <td><div class="row nowrap" style="gap:10px;align-items:center">
              ${avatar(r.nomeCompleto, "sm", r.foto)}
              <div style="min-width:0"><div class="small b" style="color:var(--ink)">${esc(r.nomeCompleto)}</div><div class="xs muted">${esc(r.empresaNome)}</div></div>
            </div></td>
            <td><span class="tag">${esc(r.depto)}</span></td>
            <td class="small">${esc(r.cargo)}</td>
            <td class="num small" style="white-space:nowrap">${r.data ? new Date(r.data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}) : "—"}</td>
            ${showIdx ? `<td class="r"><span class="pill p-${rpTone(r.geral)}" style="font-weight:700;min-width:44px;justify-content:center">${r.geral != null ? r.geral : "—"}</span></td>` : ""}
            <td style="min-width:230px">${miniBarsHtml(r.dims)}</td>
            <td class="r"><button type="button" class="btn sm" data-act="rp-prof-drawer" data-link="${esc(linkId)}" data-idx="${r.idx}">${ico("eye",13)} Visualizar</button></td>
          </tr>`).join("") : `<tr><td colspan="${showIdx?7:6}" class="small muted" style="text-align:center;padding:24px">Nenhuma participação encontrada para os filtros selecionados.</td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  /* ===================================================================
     4) ASSISTENTE PASSO A PASSO DE RELATÓRIOS + HISTÓRICO NO BANCO (#relatorios)
     =================================================================== */
  const RGW = {
    step: 1, src: "", cli: "", cliManual: false, modelo: "exec", setor: "", titulo: "", nota: "",
    secoes: {kpis:true, dims:true, forcas:true, alertas:true, comentarios:true, planos:true},
    saving: false, reportsLoaded: false, reportsCli: "__init__"
  };

  window.nxSyncRelatorioCliente = function(cid){
    const next = cid || "";
    if (RGW.cli !== next){
      RGW.cli = next;
      RGW.src = "";
      RGW.titulo = "";
      RGW.reportsLoaded = false;
      RGW.reportsCli = "__init__";
    }
    RGW.cliManual = false;
  };

  function rgwCliMatch(cid, itemClientId, empNome){
    if (!cid) return true;
    const cliObj = CLI(cid);
    if (itemClientId){
      if (itemClientId === cid) return true;
      if (cliObj && cliObj.dbId && itemClientId === cliObj.dbId) return true;
    }
    if (empNome && cliObj && cliObj.fantasia){
      if (String(empNome).trim().toLowerCase() === String(cliObj.fantasia).trim().toLowerCase()) return true;
    }
    return false;
  }

  function rgwRespBelongsToClient(r, defaultCid, cid){
    if (!cid) return true;
    const ident = r.ident || {};
    const emailLow = String(ident.email || "").trim().toLowerCase();
    const nomeLow = String(ident.nome || "").trim().toLowerCase();
    const cols = S.colaboradores || [];
    let col = null;
    if (!r.anon){
      if (emailLow) col = cols.find(p => String(p.email || "").trim().toLowerCase() === emailLow) || null;
      if (!col && nomeLow) col = cols.find(p => String(p.nome || "").trim().toLowerCase() === nomeLow) || null;
      if (!col && nomeLow) col = cols.find(p => String(p.nome || "").trim().toLowerCase().startsWith(nomeLow + " ")) || null;
    }
    const empId = (col && col.cliente) || ident.cliente_id || defaultCid || "";
    const empObj = empId ? CLI(empId) : null;
    const empNome = (empObj && empObj.fantasia) || ident.empresa || "";
    return rgwCliMatch(cid, empId, empNome);
  }

  function rgwFilterLinkMetrics(d, inst, cid){
    if (!d) return null;
    const defaultCid = d.client_id || (inst && inst.cliente) || "";
    if (!cid){
      const dims = (d.dimensoes || []).map(x => ({d:x.d, pct:Number(x.pct||0), n:Number(x.n||0)}));
      return {
        total: Number(d.total || 0),
        indice: d.indice != null ? Math.round(Number(d.indice)) : "—",
        fav: d.favorabilidade != null ? pct(d.favorabilidade) : "—",
        enps: d.enps != null ? Math.round(Number(d.enps)) : "—",
        dims
      };
    }
    const allResp = Array.isArray(d.respostas) ? d.respostas : [];
    if (!allResp.length){
      if (rgwCliMatch(cid, defaultCid, "")){
        const dims = (d.dimensoes || []).map(x => ({d:x.d, pct:Number(x.pct||0), n:Number(x.n||0)}));
        return {
          total: Number(d.total || 0),
          indice: d.indice != null ? Math.round(Number(d.indice)) : "—",
          fav: d.favorabilidade != null ? pct(d.favorabilidade) : "—",
          enps: d.enps != null ? Math.round(Number(d.enps)) : "—",
          dims
        };
      }
      return { total: 0, indice: "—", fav: "—", enps: "—", dims: [] };
    }
    const filt = allResp.filter(r => rgwRespBelongsToClient(r, defaultCid, cid));
    const dmMap = {};
    const gerals = [];
    filt.forEach(r => {
      const rDims = Array.isArray(r.dims) ? r.dims : [];
      rDims.forEach(dm => (dmMap[dm.d] = dmMap[dm.d] || []).push(Number(dm.pct || 0)));
      if (r.geral != null && !isNaN(Number(r.geral))) gerals.push(Number(r.geral));
      else if (rDims.length) gerals.push(avg(rDims.map(x => Number(x.pct || 0))));
    });
    const dims = Object.entries(dmMap).map(([dm, vs]) => ({d: dm, pct: avg(vs), n: vs.length}));
    const indice = gerals.length ? Math.round(avg(gerals)) : "—";
    const favVal = dims.length ? Math.round(dims.filter(x => x.pct >= 70).length / dims.length * 100) : null;
    const isDedicatedLink = rgwCliMatch(cid, defaultCid, "") && filt.length === allResp.length;
    return {
      total: filt.length,
      indice,
      fav: isDedicatedLink && d.favorabilidade != null ? pct(d.favorabilidade) : (favVal != null ? pct(favVal) : "—"),
      enps: isDedicatedLink && d.enps != null ? Math.round(Number(d.enps)) : "—",
      dims
    };
  }

  function rgwAllSources(cidOverride){
    const cid = cidOverride !== undefined ? cidOverride : (RGW.cli || "");
    const cliObj = cid ? CLI(cid) : null;
    const out = [];
    ((RES_HUB.data && RES_HUB.data.links) || []).forEach(l => {
      const inst = instByRef(l.instrument_ref, l.instrument_id);
      if (Number(l.total || 0) <= 0 || !canViewDiagResult(inst, "relatorio")) return;
      const linkCid = l.client_id || (inst && inst.cliente) || "";
      if (cid){
        if (linkCid){
          if (!rgwCliMatch(cid, linkCid, "")) return;
          out.push({key:"link:"+l.id, kind:"link", id:l.id, nome:l.nome, sub:`Link público · ${l.total} resposta(s) · ${cliObj ? cliObj.fantasia : cliNome(linkCid)}`, client_id:linkCid, instrument_id:l.instrument_id, instrument_ref:l.instrument_ref, total:Number(l.total||0), rc:(inst&&inst.resultConfig)||null});
        } else {
          const det = RES_HUB.detail[l.id];
          if (!det){
            if (SB.ok) setTimeout(() => ensureResPubDetail(l.id, false), 30);
            out.push({key:"link:"+l.id, kind:"link", id:l.id, nome:l.nome, sub:`Link público · verificando respostas de ${cliObj ? cliObj.fantasia : "cliente"}…`, client_id:cid, instrument_id:l.instrument_id, instrument_ref:l.instrument_ref, total:Number(l.total||0), loading:true, rc:(inst&&inst.resultConfig)||null});
          } else if (det.loading){
            out.push({key:"link:"+l.id, kind:"link", id:l.id, nome:l.nome, sub:`Link público · verificando respostas…`, client_id:cid, instrument_id:l.instrument_id, instrument_ref:l.instrument_ref, total:Number(l.total||0), loading:true, rc:(inst&&inst.resultConfig)||null});
          } else if (!det.erro){
            const m = rgwFilterLinkMetrics(det, inst, cid);
            if (m && m.total > 0){
              out.push({key:"link:"+l.id, kind:"link", id:l.id, nome:l.nome, sub:`Link público · ${m.total} resposta(s) · ${cliObj ? cliObj.fantasia : ""}`, client_id:cid, instrument_id:l.instrument_id, instrument_ref:l.instrument_ref, total:m.total, rc:(inst&&inst.resultConfig)||null});
            }
          }
        }
        return;
      }
      const empTag = linkCid ? ` · ${cliNome(linkCid)}` : "";
      out.push({key:"link:"+l.id, kind:"link", id:l.id, nome:l.nome, sub:`Link público · ${l.total} resposta(s)${empTag}`, client_id:linkCid || null, instrument_id:l.instrument_id, instrument_ref:l.instrument_ref, total:Number(l.total||0), rc:(inst&&inst.resultConfig)||null});
    });
    localPubSources().forEach(l => {
      if (l.total <= 0 || !canViewDiagResult(l.form, "relatorio")) return;
      const defaultCid = l.client_id || (l.form && l.form.cliente) || "";
      if (cid){
        const filtRows = (l.rows || []).filter(r => rgwRespBelongsToClient(r, defaultCid, cid));
        if (!filtRows.length) return;
        out.push({key:"link:"+l.id, kind:"link_local", id:l.id, nome:l.nome, sub:`Link público (local) · ${filtRows.length} resposta(s) · ${cliObj ? cliObj.fantasia : ""}`, client_id:cid, instrument_id:l.instrument_id, total:filtRows.length, loc:{...l, rows:filtRows, total:filtRows.length}, rc:(l.form&&l.form.resultConfig)||null});
        return;
      }
      out.push({key:"link:"+l.id, kind:"link_local", id:l.id, nome:l.nome, sub:`Link público (local) · ${l.total} resposta(s)${defaultCid ? " · " + cliNome(defaultCid) : ""}`, client_id:l.client_id, instrument_id:l.instrument_id, total:l.total, loc:l, rc:(l.form&&l.form.resultConfig)||null});
    });
    (S.campanhas || []).filter(c => (c.respostas || []).length > 0).forEach(c => {
      const inst = instByRef(c.form, c.form);
      if (!canViewDiagResult(inst, "relatorio")) return;
      if (cid && !rgwCliMatch(cid, c.cliente, "")) return;
      out.push({key:"camp:"+c.id, kind:"camp", id:c.id, nome:c.nome, sub:`Campanha · ${c.respostas.filter(r=>r.ok).length} resposta(s) · ${cliNome(c.cliente)}`, client_id:c.cliente, instrument_id:c.form, total:c.respostas.filter(r=>r.ok).length, rc:(inst&&inst.resultConfig)||null});
    });
    (S.aplicacoes || []).forEach(a => {
      const f = formById(a.form);
      if (!canViewDiagResult(f, "relatorio")) return;
      if (cid && !rgwCliMatch(cid, a.cliente, "")) return;
      out.push({key:"apl:"+a.id, kind:"apl", id:a.id, nome:`${f.nome} — ${cliNome(a.cliente)}`, sub:`Diagnóstico aplicado · ${fd(a.data)}`, client_id:a.cliente, instrument_id:a.form, total:1, apl:a, rc:(f&&f.resultConfig)||null});
    });
    return out;
  }

  function rgwBuildHtml(srcObj){
    const wm = S.politicas.marcaDagua ? `<div class="wm">CONFIDENCIAL · ${esc(S.tenant.nome)} · ${esc(S.perfil)} · ${new Date().toLocaleDateString("pt-BR")}</div>` : "";
    const modLabel = {exec:"Relatório Executivo", gestor:"Relatório para Gestor", ind:"Devolutiva Individual", nr01:"Relatório NR-01 · Riscos Psicossociais"}[RGW.modelo] || "Relatório";
    const cid = RGW.cli || "";
    const cliObj = cid ? CLI(cid) : null;
    const cliSuffix = cliObj && !String(srcObj.nome || "").toLowerCase().includes(String(cliObj.fantasia || "").toLowerCase()) ? ` · ${cliObj.fantasia}` : "";
    const titulo = (RGW.titulo || "").trim() || (srcObj.nome + cliSuffix + " — " + modLabel);
    const notaHtml = (RGW.nota || "").trim() ? `<div style="background:#f8fafc;border-left:3px solid #465fff;padding:12px 14px;border-radius:0 8px 8px 0;margin:14px 0"><div style="font-size:11px;font-weight:700;color:#465fff;text-transform:uppercase;letter-spacing:.05em">Análise do consultor</div><p style="font-size:13px;line-height:1.6;margin:4px 0 0;white-space:pre-line">${esc(RGW.nota)}</p></div>` : "";
    const rc = srcObj.rc || {};

    if (srcObj.kind === "apl"){
      const a = srcObj.apl, f = formById(a.form), r = apurar(f, a.resp);
      const dims = Object.entries(r.por || {}).map(([d, v]) => ({d, pct:(v-1)/4*100, n:1}));
      const forc = dims.slice().sort((x,y) => y.pct - x.pct).slice(0, 3);
      const risc = dims.slice().sort((x,y) => x.pct - y.pct).slice(0, 3);
      const planos = S.planos.filter(p => (p.origem || "").includes(a.id) || (p.titulo || "").includes(f.nome));
      return rgwComposeEditorial({wm, modLabel, titulo, sub:`${cliNome(a.cliente)} · ${f.nome} · ${fd(a.data)}`,
        indice: Math.round(r.pctGeral), fav: "—", enps: "—", total: 1,
        dims, forc, risc, alertas: r.gaps.slice(0,5).map(g=>`${g.d}: ${g.q.t}`), temas: [], planos, notaHtml, k: 1, isNr01: RGW.modelo === "nr01", rc});
    }

    if (srcObj.kind === "link_local"){
      const loc = srcObj.loc, dimsMap = {};
      const rows = loc.rows || [];
      rows.forEach(r => (r.res && r.res.dims || []).forEach(dm => (dimsMap[dm.d] = dimsMap[dm.d] || []).push(Number(dm.pct))));
      const dims = Object.entries(dimsMap).map(([d, vs]) => ({d, pct:avg(vs), n:vs.length}));
      const indVals = rows.map(r => r.res && r.res.geral).filter(v => v != null).map(Number);
      const indiceCalc = indVals.length ? Math.round(avg(indVals)) : (dims.length ? Math.round(avg(dims.map(x => x.pct))) : "—");
      const forc = dims.slice().sort((a,b) => b.pct - a.pct).slice(0, 3);
      const risc = dims.slice().sort((a,b) => a.pct - b.pct).slice(0, 3);
      const cliPrefix = cliObj ? `${cliObj.fantasia} · ` : "";
      return rgwComposeEditorial({wm, modLabel, titulo, sub:`${cliPrefix}Link público (#pub-${loc.slug}) · ${rows.length} resposta(s)`,
        indice: indiceCalc, fav: "—", enps: "—", total: rows.length,
        dims, forc, risc, alertas: [], temas: [], planos: [], notaHtml, k: S.politicas.k||5, isNr01: RGW.modelo === "nr01", rc});
    }

    /* Campanha local/relacional */
    if (srcObj.kind === "camp"){
      const c = CAMP(srcObj.id);
      if (!c) return `<div class="relpage"><p>Campanha não encontrada.</p></div>`;
      const x = calcCamp(c);
      if (RGW.modelo === "gestor" || RGW.modelo === "ind"){
        RELST.c = c.id; RELST.setor = RGW.setor || x.setores[0] || "";
        return relHtml(c, x, RGW.modelo).replace("</div>", notaHtml + "</div>");
      }
      const dims = x.dimL.filter(d => d.d !== "eNPS");
      const forc = dims.slice().sort((a,b) => b.pct - a.pct).slice(0, 3);
      const risc = dims.slice().sort((a,b) => a.pct - b.pct).slice(0, 3);
      const planos = S.planos.filter(p => p.origem === c.id || (p.titulo || "").includes(c.nome));
      return rgwComposeEditorial({wm, modLabel, titulo, sub:`${cliNome(c.cliente)} · ${x.f.nome} v${c.versao} · ${x.R.length} respostas · k ≥ ${x.k}`,
        indice: Math.round(x.indice), fav: pct(x.fav), enps: x.enps == null ? "—" : Math.round(x.enps), total: x.R.length,
        dims, forc, risc, alertas: x.alertas.map(a => a.m), temas: x.temas, planos, notaHtml, k: x.k, isNr01: RGW.modelo === "nr01", rc});
    }

    /* Link Público (dados reais do PostgreSQL via nx_diagnostic_analytics) */
    const d = RES_HUB.detail[srcObj.id];
    if (!d || d.loading) return `<div class="relpage"><p style="color:#667085">Carregando indicadores do banco de dados…</p></div>`;
    if (d.erro) return `<div class="relpage"><p style="color:#d92d20">${esc(d.erro)}</p></div>`;
    if (RGW.modelo === "ind" && d.anonimo){
      return `<div class="relpage">${wm}<h2>${esc(titulo)}</h2><p style="font-size:14px;margin-top:10px">Este diagnóstico foi configurado como <b>anônimo</b> (LGPD). Devolutivas individuais ficam bloqueadas automaticamente para proteger a identidade dos participantes (R-P2).</p></div>`;
    }
    const inst = instByRef(srcObj.instrument_ref || d.instrument_id, d.instrument_id);
    const met = rgwFilterLinkMetrics(d, inst, cid);
    if (cid && (!met || met.total === 0)){
      return `<div class="relpage">${wm}<h2>${esc(titulo)}</h2><p style="font-size:14px;margin-top:10px;color:#667085">Nenhuma resposta encontrada para <b>${esc(cliObj ? cliObj.fantasia : "esta empresa")}</b> neste diagnóstico. Selecione <b>Todos os clientes</b> acima para visualizar o consolidado completo.</p></div>`;
    }
    const dims = met.dims || [];
    const forc = dims.slice().sort((a,b) => b.pct - a.pct).slice(0, 3);
    const risc = dims.slice().sort((a,b) => a.pct - b.pct).slice(0, 3);
    const alertas = [];
    if (d.anonimo && met.total < (d.k || 5)) alertas.push(`Base atual com ${met.total} resposta(s), abaixo do limiar de anonimato k=${d.k||5}.`);
    const planos = S.planos.filter(p => ((p.origem || "").includes(srcObj.id) || (p.titulo || "").includes(d.nome)) && (!cid || !p.cliente || rgwCliMatch(cid, p.cliente, "")));
    const cliPrefix = cliObj ? `${cliObj.fantasia} · ` : (d.client_id ? `${cliNome(d.client_id)} · ` : "");
    return rgwComposeEditorial({wm, modLabel, titulo, sub:`${cliPrefix}Link público (#pub-${d.slug}) · ${met.total} resposta(s) · ${d.anonimo ? "Anônimo (k ≥ "+(d.k||5)+")" : "Identificado"}`,
      indice: met.indice, fav: met.fav,
      enps: met.enps, total: met.total,
      dims, forc, risc, alertas, temas: [], planos, notaHtml, k: d.k || 5, isNr01: RGW.modelo === "nr01", rc});
  }

  function rgwComposeEditorial(p){
    const s = RGW.secoes, rc = p.rc || {};
    const showKpis = s.kpis && rc.mostrar_indice !== false && rc.formato !== "qualitativo";
    const showDims = s.dims && rc.mostrar_dimensoes !== false && rc.formato !== "resumo" && rc.formato !== "qualitativo";
    const showForc = s.forcas && rc.mostrar_forcas_riscos !== false && rc.formato !== "resumo";
    const showPlanos = s.planos && rc.mostrar_recomendacoes !== false;
    const showCom = s.comentarios && rc.mostrar_comentarios !== false;
    const bar = d => `<tr><td style="padding:6px 0">${esc(d.d)}</td><td style="width:52%;padding:6px 10px"><div style="height:8px;border-radius:9px;background:#eef1f5"><div style="height:8px;border-radius:9px;width:${Math.min(100,Math.max(0,d.pct))}%;background:${d.pct>=70?"#12b76a":d.pct>=55?"#f79009":"#f04438"}"></div></div></td><td style="text-align:right;font-weight:700">${Math.round(d.pct)}${p.isNr01 ? ` <span style="font-size:11px;color:${d.pct<55?"#d92d20":d.pct<70?"#b54708":"#027a48"}">(${d.pct<55?"Risco alto":d.pct<70?"Moderado":"Baixo"})</span>`:""}</td></tr>`;
    return `<div class="relpage">${p.wm}
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #465fff;padding-bottom:12px;margin-bottom:16px">
        <div><div style="font-size:11px;color:#465fff;font-weight:700;text-transform:uppercase;letter-spacing:.06em">${esc(p.modLabel)}</div><h2 style="margin:4px 0 0;font-size:22px;color:#101828">${esc(p.titulo)}</h2><div style="font-size:12px;color:#667085;margin-top:3px">${esc(p.sub)}</div></div>
        <div style="text-align:right;font-size:12px;color:#667085"><b style="color:#465fff">${esc(S.tenant.nome)}</b><br>${new Date().toLocaleDateString("pt-BR")}</div>
      </div>
      ${p.notaHtml}
      ${showKpis ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px">${[["Respostas válidas",p.total],["Índice geral",p.indice],["Favorabilidade",p.fav],["eNPS",p.enps]].map(([l,v])=>`<div style="border:1px solid #e4e7ec;border-radius:10px;padding:10px 12px"><div style="font-size:11px;color:#667085">${l}</div><div style="font-size:21px;font-weight:700;color:#101828;margin-top:2px">${v}</div></div>`).join("")}</div>` : ""}
      ${showDims && p.dims.length ? `<h3 style="font-size:14px;margin:14px 0 6px;color:#101828">${p.isNr01 ? "Matriz de fatores psicossociais (NR-01)" : "Pontuação por dimensão (0–100)"}</h3><table style="width:100%;font-size:13px;border-collapse:collapse">${p.dims.map(bar).join("")}</table>` : ""}
      ${showForc && p.dims.length ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px">
        <div style="border:1px solid #d1fadf;background:#f6fef9;border-radius:10px;padding:12px"><h3 style="font-size:13px;color:#027a48;margin:0 0 6px">Principais forças</h3><ul style="font-size:13px;margin:0;padding-left:18px">${p.forc.map(d=>`<li><b>${esc(d.d)}</b> (${Math.round(d.pct)}/100)</li>`).join("")}</ul></div>
        <div style="border:1px solid #fee4e2;background:#fffbfa;border-radius:10px;padding:12px"><h3 style="font-size:13px;color:#b42318;margin:0 0 6px">${p.isNr01 ? "Fatores de risco prioritários (PGR)" : "Pontos de atenção"}</h3><ul style="font-size:13px;margin:0;padding-left:18px">${p.risc.map(d=>`<li><b>${esc(d.d)}</b> (${Math.round(d.pct)}/100)</li>`).join("")}</ul></div>
      </div>` : ""}
      ${s.alertas && p.alertas.length ? `<div style="margin-top:14px;padding:10px 12px;border-radius:8px;background:#fffaeb;border:1px solid #fedf89;font-size:12px;color:#b54708"><b>Observações metodológicas e LGPD:</b><ul style="margin:4px 0 0 18px">${p.alertas.map(a=>`<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
      ${showCom && p.temas.length ? `<h3 style="font-size:14px;margin:16px 0 6px">Temas mais citados nos comentários</h3><ul style="font-size:13px">${p.temas.slice(0,5).map(t=>`<li><b>${esc(t.n)}</b> (${t.c.length} menções)</li>`).join("")}</ul>` : ""}
      ${showPlanos ? `<h3 style="font-size:14px;margin:16px 0 6px">Plano de ação vinculado</h3>${p.planos.length ? `<ul style="font-size:13px">${p.planos.map(a=>`<li><b>${esc(a.titulo)}</b> — ${esc(a.resp)}, prazo ${fd(a.prazo)} (${esc(a.status)})</li>`).join("")}</ul>` : `<p style="font-size:13px;color:#667085">Nenhuma ação vinculada ainda. Recomenda-se registrar ações para os pontos de atenção acima.</p>`}` : ""}
      <p style="font-size:11px;color:#98a2b3;margin-top:20px;border-top:1px solid #f2f4f7;padding-top:10px">Documento gerado pelo NexusConsulting em ${new Date().toLocaleString("pt-BR")}. Grupos com menos de ${p.k} respondentes são omitidos conforme LGPD. ${p.isNr01 ? "Valide medidas de prevenção junto ao SESMT/PGR conforme NR-01 vigente." : "Este relatório apoia decisões técnicas com revisão profissional obrigatória."}</p>
    </div>`;
  }

  function vRelatoriosGuiado(){
    if (!can("ver_relatorios")){
      return head("Diagnósticos", "Relatórios e exportações", "", "") + `<div class="empty">Seu perfil (${esc(perfilEfetivo())}) não tem permissão para visualizar relatórios. Solicite liberação ao administrador.</div>`;
    }
    if (!RGW.cliManual){
      const ctxCli = S.clienteSel || (typeof AND_CLI !== "undefined" && AND_CLI.cid) || "";
      const validCtx = ctxCli && S.clientes.some(c => c.id === ctxCli) ? ctxCli : "";
      if (RGW.cli !== validCtx){
        RGW.cli = validCtx;
        RGW.src = "";
        RGW.reportsLoaded = false;
        RGW.reportsCli = "__init__";
      }
    }
    if (RGW.cli && !S.clientes.some(c => c.id === RGW.cli)) RGW.cli = "";
    const cliId = RGW.cli || "";
    const cliObj = cliId ? CLI(cliId) : null;

    if (SB.ok && !RES_HUB.loaded && !RES_HUB.loading) setTimeout(() => ensureResHub(false), 30);
    if (SB.ok && (!RGW.reportsLoaded || RGW.reportsCli !== cliId) && typeof DB !== "undefined" && DB.listReports){
      RGW.reportsLoaded = true;
      RGW.reportsCli = cliId;
      DB.listReports(cliId || null, true).then(() => { if (rota() === "relatorios") render(true); });
    }
    const fontes = rgwAllSources(cliId);
    if ((!RGW.src || !fontes.some(x => x.key === RGW.src)) && fontes.length) RGW.src = fontes[0].key;
    const srcObj = fontes.find(x => x.key === RGW.src) || fontes[0] || null;
    if (srcObj && srcObj.kind === "link" && !RES_HUB.detail[srcObj.id] && SB.ok){
      setTimeout(() => ensureResPubDetail(srcObj.id, false), 30);
    }

    const modelos = [
      ["exec","Executivo","Para diretoria e patrocinadores. KPIs consolidados, dimensões, forças, riscos e plano de ação.","chart"],
      ["gestor","Gestor / Área","Recorte por unidade/departamento, protegido automaticamente pelo limiar de k-anonimato.","users"],
      ["nr01","NR-01 / PGR","Enquadramento de fatores de risco psicossocial com criticidade e base para o PGR.","shield"],
      ["ind","Individual","Devolutiva individual (disponível apenas para diagnósticos identificados, R-P2).","star"]
    ];
    const savedAll = ((typeof DB !== "undefined" && DB.reports && DB.reports.length) ? DB.reports : (S.relatoriosSalvos || []));
    const saved = cliId ? savedAll.filter(r => rgwCliMatch(cliId, r.client_id, "")) : savedAll;

    const cliBar = `<div class="card" style="margin-bottom:16px;padding:14px 16px">
      <div class="row between" style="gap:12px;flex-wrap:wrap;align-items:flex-end">
        <div class="f" style="min-width:260px;flex:1;max-width:420px">
          <label for="rgwCliSel">Empresa (Cliente)</label>
          <select id="rgwCliSel">
            <option value="" ${!cliId?"selected":""}>Todos os clientes (${S.clientes.length}) — resultados completos</option>
            ${S.clientes.map(c => `<option value="${esc(c.id)}" ${cliId===c.id?"selected":""}>${esc(c.fantasia)}${c.status&&c.status!=="Ativo"?" · "+esc(c.status):""}</option>`).join("")}
          </select>
        </div>
        <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">
          ${cliObj
            ? `<span class="pill p-acc">${ico("building",13)} ${esc(cliObj.fantasia)}</span><button type="button" class="btn sm" data-act="rgw-cli-all">Todos os clientes</button><a class="btn sm ghost" href="#andamento">${ico("back",13)} Voltar ao cliente</a>`
            : `<span class="xs muted">Exibindo resultados completos de todos os clientes da consultoria</span>`}
        </div>
      </div>
    </div>`;

    let body = "";
    if (!srcObj){
      body = `<div class="card" style="text-align:center;padding:36px;margin-bottom:20px">
        <span class="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-500" style="margin:0 auto 12px">${ico("doc",22)}</span>
        <h3>${cliObj ? `Nenhum diagnóstico com respostas para ${esc(cliObj.fantasia)}` : "Nenhum diagnóstico com respostas ainda"}</h3>
        <p class="small muted" style="max-width:500px;margin:6px auto 16px">${cliObj ? `Não foram encontradas respostas vinculadas a <b>${esc(cliObj.fantasia)}</b>. Você pode selecionar <b>Todos os clientes</b> acima para ver os resultados completos da consultoria ou enviar um diagnóstico para esta empresa.` : "Assim que um diagnóstico por Link Público ou Campanha receber respostas, você poderá montar, salvar e exportar relatórios executivos aqui em 3 passos."}</p>
        <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap">${cliObj ? `<button class="btn primary" data-act="rgw-cli-all">${ico("users",14)} Ver todos os clientes</button>` : ""}<a class="btn ${cliObj?"":"primary"}" href="#assistente-diag">${ico("spark",14)} Criar diagnóstico passo a passo</a><button class="btn" data-act="res-refresh">${ico("search",14)} Verificar novas respostas</button></div>
      </div>`;
    } else {
      const htmlPrev = rgwBuildHtml(srcObj);
      if (RGW.step === 1){
        body = `<div class="nx-hint">${ico("doc",16)}<div><b>Passo 1 de 3 — Escolha o diagnóstico e o modelo do relatório:</b> você pode gerar relatórios tanto de diagnósticos respondidos por <b>Link Público</b> quanto de <b>Campanhas</b>${cliObj ? ` para <b>${esc(cliObj.fantasia)}</b>` : ""}.</div></div>
        <div class="card" style="margin-bottom:18px">
          <div class="row between" style="margin-bottom:10px"><h3>1. Selecione o diagnóstico (fonte de dados)</h3><button class="btn sm ghost" data-act="res-refresh">${ico("search",13)} Atualizar fontes</button></div>
          <div class="grid g2">${fontes.map(f => `<button type="button" class="card flat nx-model-card ${srcObj.key===f.key?"on":""}" data-act="rgw-src" data-v="${esc(f.key)}">
            <div class="row between" style="width:100%"><span class="tag">${f.kind==="link"||f.kind==="link_local"?"Link público":f.kind==="apl"?"Aplicado":"Campanha"}</span>${srcObj.key===f.key?`<span style="color:var(--accent)">${ico("check",15)}</span>`:""}</div>
            <b style="margin-top:6px">${esc(f.nome)}</b>
            <span class="xs muted" style="margin-top:2px">${esc(f.sub)}</span>
          </button>`).join("")}</div>
        </div>
        <div class="card" style="margin-bottom:18px">
          <h3 style="margin-bottom:10px">2. Escolha o modelo do relatório</h3>
          <div class="grid g4">${modelos.map(([k,t,d,ic]) => `<button type="button" class="card flat nx-model-card ${RGW.modelo===k?"on":""}" data-act="rgw-mod" data-v="${k}">
            <div class="row between" style="width:100%"><span>${ico(ic,18)}</span>${RGW.modelo===k?`<span style="color:var(--accent)">${ico("check",15)}</span>`:""}</div>
            <b style="margin-top:8px">${t}</b>
            <p class="xs muted" style="margin-top:4px;line-height:1.45">${d}</p>
          </button>`).join("")}</div>
          <div class="row between" style="margin-top:18px"><span class="xs muted">Fonte selecionada: <b>${esc(srcObj.nome)}</b></span><button class="btn primary" data-act="rgw-go" data-v="2">Personalizar seções e pré-visualizar ${ico("arrow",14)}</button></div>
        </div>`;
      }
      else if (RGW.step === 2){
        const camp = srcObj.kind === "camp" ? CAMP(srcObj.id) : null;
        body = `<div class="nx-hint">${ico("edit",16)}<div><b>Passo 2 de 3 — Personalize e revise:</b> ative ou oculte blocos do relatório, adicione sua análise executiva e confira o resultado ao lado antes de salvar no banco ou exportar em PDF.</div></div>
        <div class="grid" style="grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:18px;align-items:start;margin-bottom:18px">
          <div class="card stack">
            <h3>Personalização</h3>
            <div class="field"><label for="rgwTit">Título do relatório</label><input id="rgwTit" value="${esc(RGW.titulo)}" placeholder="${esc(srcObj.nome)}"></div>
            ${camp && RGW.modelo === "gestor" ? `<div class="field"><label for="rgwSet">Unidade / setor</label><select id="rgwSet">${(camp.setores||[]).map(s => `<option ${RGW.setor===s?"selected":""}>${esc(s)}</option>`).join("")}</select></div>` : ""}
            <div class="field"><label>Blocos incluídos</label><div class="stack" style="gap:6px;margin-top:4px">${[["kpis","Indicadores (KPIs)"],["dims","Gráfico por dimensão"],["forcas","Forças e pontos de atenção"],["alertas","Alertas metodológicos e LGPD"],["comentarios","Temas dos comentários"],["planos","Plano de ação vinculado"]].map(([k,l]) => `<label class="row xs" style="gap:8px"><input type="checkbox" data-act="rgw-sec" data-k="${k}" ${RGW.secoes[k]?"checked":""}> ${l}</label>`).join("")}</div></div>
            <div class="field"><label for="rgwNota">Nota executiva do consultor</label><textarea id="rgwNota" style="min-height:96px" placeholder="Escreva sua leitura técnica, contexto organizacional e recomendações prioritárias...">${esc(RGW.nota)}</textarea></div>
            <div class="row between"><button class="btn sm" data-act="rgw-go" data-v="1">${ico("back",13)} Voltar</button><button class="btn sm primary" data-act="rgw-go" data-v="3">Avançar: Salvar e exportar ${ico("arrow",13)}</button></div>
          </div>
          <div class="card" style="padding:26px;background:#fff;color:#101828">${htmlPrev}</div>
        </div>`;
      }
      else {
        body = `<div class="nx-hint">${ico("check",16)}<div><b>Passo 3 de 3 — Salve no histórico do banco e exporte:</b> ao salvar no banco, o relatório recebe um hash SHA-256 imutável para auditoria e fica disponível para toda a equipe autorizada.</div></div>
        <div class="card" style="margin-bottom:18px">
          <div class="row between" style="gap:12px;flex-wrap:wrap">
            <div><h3>Entregar relatório</h3><p class="xs muted">Fonte: ${esc(srcObj.nome)}${cliObj ? " · " + esc(cliObj.fantasia) : ""} · ${S.politicas.marcaDagua ? "Marca d'água ativa" : "Sem marca d'água"} · Perfil ${esc(S.perfil)}</p></div>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button class="btn primary" data-act="rgw-save" ${RGW.saving?"disabled":""}>${ico("shield",14)} ${RGW.saving ? "Salvando no banco…" : "Salvar versão no banco (SHA-256)"}</button>
              <button class="btn" data-act="rgw-print" ${can("exportar")?"":"disabled"}>${ico("doc",14)} Imprimir / PDF</button>
              <button class="btn" data-act="rgw-html" ${can("exportar")?"":"disabled"}>HTML</button>
              <button class="btn" data-act="rgw-csv" ${can("exportar")?"":"disabled"}>CSV</button>
              <button class="btn" data-act="rgw-json" ${can("exportar")?"":"disabled"}>JSON</button>
            </div>
          </div>
        </div>
        <div class="card" style="padding:26px;background:#fff;color:#101828;margin-bottom:18px">${htmlPrev}</div>
        <div class="row between" style="margin-bottom:22px"><button class="btn" data-act="rgw-go" data-v="2">${ico("back",14)} Voltar e ajustar</button><button class="btn" data-act="rgw-plano">${ico("plus",14)} Criar plano de ação a partir deste relatório</button></div>`;
      }
    }

    const hist = `<div class="card" style="margin-bottom:20px"><div class="card-h"><div><h3>Relatórios salvos no banco</h3><p class="xs muted">Histórico versionado com assinatura SHA-256 (tabela <code>reports</code>)${cliObj ? ` · filtrado por ${esc(cliObj.fantasia)}` : ""}</p></div><span class="pill p-acc">${saved.length} salvo(s)</span></div>
      ${tbl(["Data","Título","Modelo","Assinatura SHA-256","Ações"], saved.map(r => `<tr>
        <td class="num small">${new Date(r.created_at).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</td>
        <td class="b small">${esc(r.titulo)}</td>
        <td><span class="tag">${esc(r.modelo || "exec")}</span></td>
        <td class="xs muted num">${r.sha256 ? esc(r.sha256.slice(0, 16)) + "…" : "—"}</td>
        <td class="r"><div class="row" style="justify-content:flex-end;gap:6px">
          <button class="btn sm" data-act="rep-ver" data-id="${esc(r.id)}">${ico("doc",13)} Abrir / PDF</button>
          ${can("editar") ? `<button class="btn sm ghost" data-act="rep-del" data-id="${esc(r.id)}" title="Excluir">${ico("trash",13)}</button>` : ""}
        </div></td>
      </tr>`), {empty:"Nenhum relatório salvo ainda. Conclua o Passo 3 acima para registrar a primeira versão."})}
    </div>`;

    const extras = `<div class="grid g3"><div class="card"><h3>Backup do workspace</h3><p class="xs muted" style="margin:6px 0 10px">JSON completo com instrumentos, versões, campanhas, controles e auditoria.</p><button class="btn sm" data-act="exp-backup">${ico("doc",14)} Baixar backup JSON</button></div>
      <div class="card"><h3>Trilha de auditoria</h3><p class="xs muted" style="margin:6px 0 10px">Eventos com usuário, perfil, ação, entidade e antes/depois.</p><button class="btn sm" data-act="exp-audit">${ico("doc",14)} Baixar CSV</button></div>
      <div class="card"><h3>Evidências de conformidade</h3><p class="xs muted" style="margin:6px 0 10px">Controles, evidências anexadas, validade e hash.</p><button class="btn sm" data-act="exp-evid">${ico("doc",14)} Baixar CSV</button></div></div>`;

    return head("Diagnósticos · Guia passo a passo", "Relatórios e exportações",
      "Monte relatórios executivos, para gestores, NR-01 ou individuais em 3 passos — a partir de links públicos ou campanhas.",
      `<a class="btn" href="#resultados">${ico("chart",14)} Ver resultados</a>`)
    + cliBar
    + (srcObj ? wizStepper(RGW.step, ["1. Fonte e modelo","2. Personalizar e revisar","3. Salvar e exportar"], "rgw-go") : "")
    + body + hist + extras;
  }

  /* ===================================================================
     5) PREENCHIMENTO DE CRUDs EM MÓDULOS DE PESSOAS E NR-01 (ZERO DEAD-ENDS)
     =================================================================== */
  const _origVNR = typeof vNR === "function" ? vNR : null;
  if (_origVNR){
    vNR = function(){
      const html = _origVNR();
      const bar = can("editar") ? `<div class="row" style="gap:8px;margin-bottom:14px;flex-wrap:wrap">
        <button class="btn sm primary" data-act="nr-novo">${ico("plus",14)} Novo inventário NR-01</button>
        <button class="btn sm" data-act="nr-risco-novo">${ico("shield",14)} Registrar risco psicossocial</button>
        <a class="btn sm ghost" href="#assistente-diag">${ico("spark",14)} Aplicar questionário NR-01</a>
      </div>` : "";
      return bar + html;
    };
    ROUTES.nr01 = vNR;
  }

  const _origVCiclo = typeof vCiclo === "function" ? vCiclo : null;
  if (_origVCiclo){
    vCiclo = function(id){
      const html = _origVCiclo(id);
      const bar = can("editar") ? `<div class="row" style="gap:8px;margin-bottom:12px">
        <button class="btn sm primary" data-act="aval-registrar" data-id="${esc(id)}">${ico("plus",14)} Registrar avaliação (Gestor / Auto)</button>
      </div>` : "";
      return html + bar;
    };
  }

  const _origVComp = typeof vCompetencias === "function" ? vCompetencias : null;
  if (_origVComp){
    vCompetencias = function(){
      /* Inclui competências customizadas do banco na lista exibida */
      if (Array.isArray(S.competenciasCustom)){
        S.competenciasCustom.forEach(cc => { if (!COMPETENCIAS.some(x => x.id === cc.id || x.nome === cc.nome)) COMPETENCIAS.push(cc); });
      }
      let html = _origVComp();
      if (can("editar")){
        if (tabComp === "bib"){
          html = html.replace('<div class="grid g3">', `<div class="row" style="margin-bottom:12px"><button class="btn sm primary" data-act="comp-nova">${ico("plus",14)} Nova competência</button></div><div class="grid g3">`);
        }
        if (tabComp === "sal"){
          html = html.replace('<div class="grid g3"', `<div class="row" style="margin-bottom:12px"><button class="btn sm primary" data-act="sal-novo">${ico("plus",14)} Registrar salário</button></div><div class="grid g3"`);
        }
      }
      return html;
    };
    ROUTES.competencias = vCompetencias;
  }

  const _origVTD = typeof vTD === "function" ? vTD : null;
  if (_origVTD){
    vTD = function(){
      let html = _origVTD();
      if (can("editar") && tabTD === "feedback"){
        html = html.replace('<h3 style="margin:16px 0 8px">Mentorias</h3>', `<div class="row between" style="margin:16px 0 8px"><h3>Mentorias</h3><button class="btn sm primary" data-act="ment-nova">${ico("plus",14)} Nova mentoria</button></div>`);
      }
      return html;
    };
    ROUTES.td = vTD;
  }

  /* ===================================================================
     6) HANDLERS & EVENTOS DO ASSISTENTE E DOS CRUDs
     =================================================================== */
  Object.assign(HANDLERS, {
    /* Onboarding */
    "onb-hide": () => { if (typeof DB !== "undefined") DB.savePrefs({dismissed:true}, true); render(true); },
    "onb-show": () => { if (typeof DB !== "undefined") DB.savePrefs({dismissed:false}, true); render(true); },

    /* Assistente de Diagnósticos */
    "wiz-abrir": el => { WIZ.fid = el.dataset.id || null; WIZ.step = 1; WIZ.liveStats = null; go("assistente-diag"); },
    "wiz-modelo": el => { WIZ.fid = null; WIZ.modelo = el.dataset.m || "clima"; WIZ.step = 1; go("assistente-diag"); },
    "wiz-novo": () => { WIZ.fid = null; WIZ.qid = null; WIZ.step = 1; WIZ.liveStats = null; render(true); },
    "wiz-mod": el => { WIZ.modelo = el.dataset.m; render(true); },
    "wiz-go": el => {
      const target = +el.dataset.v;
      if (WIZ.step === 1 && target > 1) wizEnsureFormFromStep1();
      if (target > 1 && !wizForm()){ toast("Complete a Etapa 1 primeiro"); return; }
      WIZ.step = target;
      if (target === 5) HANDLERS["wiz-refresh"]();
      else render(true);
    },
    "wiz-next": el => {
      const from = +el.dataset.from;
      if (from === 1){
        const nome = (($("#wzNome") || {}).value || "").trim();
        if (!nome && !wizForm()){ toast("Informe o nome do diagnóstico"); return; }
        wizEnsureFormFromStep1();
        WIZ.step = 2; render(true); return;
      }
      if (from === 2){
        const f = wizForm(); if (!f || !qsDe(f).length){ toast("Adicione ao menos uma pergunta antes de avançar"); return; }
        if (typeof DB !== "undefined" && DB.saveInstrument) DB.saveInstrument(f);
        WIZ.step = 3; render(true); return;
      }
      if (from === 3){
        const f = wizForm();
        if (f){
          f.resExibir = !!($("#wzResEx") && $("#wzResEx").checked);
          f.resEmail = !!($("#wzResEm") && $("#wzResEm").checked);
          f.msgFim = ($("#wzMsgFim") || {}).value || "";
          if (typeof DB !== "undefined" && DB.saveInstrument) DB.saveInstrument(f);
          save();
        }
        WIZ.step = 4; render(true); return;
      }
      if (from === 4){ WIZ.step = 5; HANDLERS["wiz-refresh"](); }
    },
    "wiz-q-sel": el => { WIZ.qid = el.dataset.id; render(true); },
    "wiz-q-add": el => {
      const f = wizForm(); if (!f || isPub(f)) return;
      const s = secById(f, el.dataset.s); if (!s) return;
      const t = el.dataset.t;
      const exemplos = {escala5:"Avalie o quanto você concorda com esta afirmação:", nps:"De 0 a 10, o quanto você recomendaria esta empresa como um bom lugar para trabalhar?", snp:"Você considera que possui os recursos necessários para realizar seu trabalho?", unica:"Qual aspecto deve ser priorizado nos próximos meses?", texto:"Deixe um comentário ou sugestão de melhoria:"};
      const q = {id:uid("q"), t:exemplos[t]||"Nova pergunta", tipo:t, obrig:t!=="texto"};
      if (COM_OPCOES.includes(t)) q.opcoes = ["Comunicação","Liderança","Processos","Reconhecimento"];
      s.perguntas.push(q); WIZ.qid = q.id;
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-q-rm": (el, ev) => {
      if (ev) ev.stopPropagation();
      const f = wizForm(); if (!f || isPub(f)) return;
      const L = localizarQ(f, el.dataset.id);
      if (L){ L.s.perguntas.splice(L.i, 1); if (WIZ.qid === el.dataset.id) WIZ.qid = null; }
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-sec-add": () => {
      const f = wizForm(); if (!f || isPub(f)) return;
      f.secoes.push({id:uid("sec"), nome:"Nova dimensão", dim:"Nova dimensão", peso:1, perguntas:[]});
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-sec-rm": el => {
      const f = wizForm(); if (!f || isPub(f)) return;
      f.secoes = f.secoes.filter(s => s.id !== el.dataset.s);
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-modo": el => {
      const f = wizForm(); if (!f) return;
      f.ident.modo = el.dataset.v; f.anon = el.dataset.v === "anonimo";
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-cp-tog": el => {
      const f = wizForm(); if (!f) return;
      const cp = (f.ident.campos || []).find(c => c.k === el.dataset.k);
      if (cp && !cp.fixo){ cp.ativo = el.checked; if (!cp.ativo) cp.obrig = false; }
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-cp-ob": el => {
      const f = wizForm(); if (!f) return;
      const cp = (f.ident.campos || []).find(c => c.k === el.dataset.k);
      if (cp && !cp.fixo) cp.obrig = el.checked;
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-regra-add": () => {
      const f = wizForm(); if (!f || isPub(f)) return;
      const src = ($("#wzRSrc") || {}).value, op = ($("#wzROp") || {}).value, val = ($("#wzRVal") || {}).value, acao = ($("#wzRAc") || {}).value, alvo = ($("#wzRAlvo") || {}).value;
      if (!src || !alvo || src === alvo){ toast("Escolha duas perguntas diferentes"); return; }
      f.regras.push({id:uid("r"), src, op, val, acao, alvo, pts:0, terminal:false});
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true); toast("Regra adicionada");
    },
    "wiz-regra-rm": el => {
      const f = wizForm(); if (!f || isPub(f)) return;
      f.regras = f.regras.filter(r => r.id !== el.dataset.id);
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
    },
    "wiz-publicar": async () => {
      const f = wizForm(); if (!f || !can("publicar")) return;
      WIZ.busy = true; render(true);
      try {
        if (!isPub(f)){
          const snap = snapDe(f);
          const h = await sha256(JSON.stringify(snap) + f.versao);
          f.versoes.forEach(v => { if (v.status === "Publicado") v.status = "Arquivado"; });
          f.versoes.push({v:f.versao, status:"Publicado", data:iso(HOJE), autor:S.tenant.consultor, nota:"Publicado pelo assistente passo a passo", hash:h, snap});
          f.status = "Publicado";
          if (typeof DB !== "undefined" && DB.publishInstrument) await DB.publishInstrument(f, "Publicado pelo assistente passo a passo");
        } else if (typeof DB !== "undefined" && DB.saveInstrument){
          await DB.saveInstrument(f);
        }
        if (SB.ok && typeof DB !== "undefined" && DB.publishPublicLink){
          await DB.publishPublicLink(f, true, f.cliente);
        } else if (!f.link){
          const sl = slugify(f.nome) + "-" + Math.random().toString(36).slice(2, 6);
          f.link = {slug:sl, ativo:true, n:0, db:false};
        }
        logX("Publicou diagnóstico e gerou link público", "Instrumento", f.nome, "", f.link ? f.link.slug : "");
        save();
        toast("Diagnóstico publicado! Link e QR Code prontos para compartilhar.");
      } catch(e){ toast("Erro ao publicar: " + (e.message || e)); }
      WIZ.busy = false; render(true);
    },
    "wiz-refresh": async () => {
      const f = wizForm();
      if (f && f.link && f.link.id && SB.ok && typeof DB !== "undefined"){
        try { WIZ.liveStats = await DB.fetchAnalytics({linkId: f.link.id, force: true}); f.link.n = WIZ.liveStats.total; }
        catch(e){}
      }
      render(true);
    },

    /* Resultados Unificados */
    "res-refresh": () => { ensureResHub(true); toast("Atualizando dados do banco…"); },
    "respub-refresh": el => { ensureResPubDetail(el.dataset.id, true); toast("Atualizando respostas…"); },
    "plano-de-dim": el => novoPlano({titulo:"Plano de melhoria: " + el.dataset.t}),
    "rp-clear-filters": () => { RP_ST.empresa = ""; RP_ST.depto = ""; RP_ST.cargo = ""; RP_ST.prof = ""; render(true); },
    "rp-sort": el => {
      const col = el.dataset.col || "data";
      if (RP_ST.sortBy === col) RP_ST.sortDir = RP_ST.sortDir === "asc" ? "desc" : "asc";
      else { RP_ST.sortBy = col; RP_ST.sortDir = (col === "data" || col === "geral") ? "desc" : "asc"; }
      render(true);
    },
    "rp-kpi": el => rpOpenKpiDrawer(el.dataset.link, el.dataset.k),
    "rp-dim-drawer": el => rpOpenDimDrawer(el.dataset.link, el.dataset.d),
    "rp-prof-drawer": el => rpOpenProfDrawer(el.dataset.link, el.dataset.idx, el.dataset.dim || ""),

    /* Assistente de Relatórios */
    "rel-abrir-fonte": el => {
      if (el.dataset.src) RGW.src = el.dataset.src;
      RGW.step = el.dataset.src ? 2 : 1;
      RGW.titulo = "";
      go("relatorios");
    },
    "rgw-cli-all": () => {
      RGW.cli = "";
      RGW.cliManual = true;
      RGW.src = "";
      RGW.titulo = "";
      RGW.reportsLoaded = false;
      RGW.reportsCli = "__init__";
      render(true);
    },
    "rgw-src": el => { RGW.src = el.dataset.v; RGW.titulo = ""; render(true); },
    "rgw-mod": el => { RGW.modelo = el.dataset.v; render(true); },
    "rgw-go": el => {
      if ($("#rgwTit")) RGW.titulo = $("#rgwTit").value;
      if ($("#rgwNota")) RGW.nota = $("#rgwNota").value;
      if ($("#rgwSet")) RGW.setor = $("#rgwSet").value;
      RGW.step = +el.dataset.v;
      render(true);
    },
    "rgw-sec": el => { RGW.secoes[el.dataset.k] = el.checked; render(true); },
    "rgw-save": async () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src);
      if (!srcObj) return;
      RGW.saving = true; render(true);
      try {
        const html = rgwBuildHtml(srcObj);
        const modLabel = {exec:"Executivo", gestor:"Gestor", ind:"Individual", nr01:"NR-01"}[RGW.modelo] || "Executivo";
        const cliObj = RGW.cli ? CLI(RGW.cli) : null;
        const cliSuffix = cliObj && !String(srcObj.nome || "").toLowerCase().includes(String(cliObj.fantasia || "").toLowerCase()) ? ` · ${cliObj.fantasia}` : "";
        const titulo = (RGW.titulo || "").trim() || (srcObj.nome + cliSuffix + " — " + modLabel);
        await DB.saveReport({
          titulo, modelo: RGW.modelo, recorte: RGW.setor || "",
          client_id: RGW.cli || srcObj.client_id || null, instrument_id: srcObj.instrument_id || null,
          campaign_id: srcObj.kind === "camp" ? srcObj.id : null,
          link_id: srcObj.kind === "link" ? srcObj.id : null,
          config: {secoes: RGW.secoes, nota: RGW.nota, client_id: RGW.cli || null},
          snapshot: {fonte: srcObj.key, nome: srcObj.nome, total: srcObj.total, client_id: RGW.cli || null},
          html
        });
        toast("Relatório salvo no banco com hash SHA-256!");
      } catch(e){ toast("Erro ao salvar relatório: " + (e.message || e)); }
      RGW.saving = false; render(true);
    },
    "rgw-print": () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src); if (!srcObj) return;
      logX("Imprimiu relatório PDF", "Relatório", srcObj.nome + " · " + RGW.modelo);
      printHtml(rgwBuildHtml(srcObj));
    },
    "rgw-html": () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src); if (!srcObj) return;
      baixar(`relatorio-${slugify(srcObj.nome)}-${RGW.modelo}.html`, htmlDoc(srcObj.nome, rgwBuildHtml(srcObj)), "text/html;charset=utf-8");
    },
    "rgw-csv": () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src); if (!srcObj) return;
      if (srcObj.kind === "camp"){
        const c = CAMP(srcObj.id), x = calcCamp(c);
        baixar(`relatorio-${slugify(c.nome)}.csv`, csvL([["Dimensão","Índice (0-100)","Favorabilidade (%)","Respostas"], ...x.dimL.map(d => [d.d, Math.round(d.pct), Math.round(d.fav), d.n])]), "text/csv;charset=utf-8");
      } else {
        const d = RES_HUB.detail[srcObj.id] || {};
        const inst = instByRef(srcObj.instrument_ref || d.instrument_id, d.instrument_id);
        const met = rgwFilterLinkMetrics(d, inst, RGW.cli || "");
        const dims = (met && met.dims) || (d.dimensoes || []);
        baixar(`relatorio-${slugify(srcObj.nome)}.csv`, csvL([["Dimensão","Índice (0-100)","Avaliações"], ...dims.map(x => [x.d, Math.round(x.pct), x.n])]), "text/csv;charset=utf-8");
      }
    },
    "rgw-json": () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src); if (!srcObj) return;
      const d = RES_HUB.detail[srcObj.id];
      const inst = d ? instByRef(srcObj.instrument_ref || d.instrument_id, d.instrument_id) : null;
      const met = d ? rgwFilterLinkMetrics(d, inst, RGW.cli || "") : null;
      const payload = srcObj.kind === "camp"
        ? {campanha: srcObj.nome, cliente: RGW.cli ? cliNome(RGW.cli) : cliNome(srcObj.client_id), modelo: RGW.modelo, resultados: calcCamp(CAMP(srcObj.id))}
        : {fonte: srcObj.nome, cliente: RGW.cli ? cliNome(RGW.cli) : "Todos os clientes", modelo: RGW.modelo, analytics: RGW.cli ? met : d};
      baixar(`relatorio-${slugify(srcObj.nome)}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    },
    "rgw-plano": () => {
      const srcObj = rgwAllSources(RGW.cli || "").find(x => x.key === RGW.src);
      novoPlano({titulo: "Plano de ação — " + (srcObj ? srcObj.nome : "Diagnóstico"), origem: srcObj ? srcObj.id : "", cliente: RGW.cli || (srcObj && srcObj.client_id) || ""});
    },
    "rep-ver": async el => {
      try {
        const r = await DB.getReportHtml(el.dataset.id);
        if (!r || !r.html){ toast("Conteúdo do relatório indisponível"); return; }
        modal(`<div class="row between"><div><h2>${esc(r.titulo)}</h2><div class="xs muted">SHA-256 ${esc((r.sha256||"").slice(0,24))}… · ${new Date(r.created_at).toLocaleString("pt-BR")}</div></div><div class="row" style="gap:6px"><button class="btn sm primary" data-act="rep-print-cur">${ico("doc",13)} Imprimir / PDF</button><button class="btn icon ghost" data-act="close">✕</button></div></div><div id="repModalHtml" style="background:#fff;color:#101828;padding:20px;border-radius:12px;border:1px solid var(--line);margin-top:12px;max-height:70vh;overflow:auto">${r.html}</div>`, true);
      } catch(e){ toast("Erro ao abrir relatório: " + (e.message || e)); }
    },
    "rep-print-cur": () => { const el = $("#repModalHtml"); if (el) printHtml(el.innerHTML); },
    "rep-del": async el => {
      await DB.deleteReport(el.dataset.id);
      toast("Relatório removido");
      render(true);
    },

    /* CRUDs Faltantes: NR-01, Avaliações, Competências, Salários, Mentorias */
    "nr-novo": () => {
      if (!S.clientes.length){ toast("Cadastre um cliente primeiro"); return; }
      openForm("Novo inventário NR-01 (riscos psicossociais)", [
        {k:"cliente", l:"Cliente", t:"select", o:CLI_OPTS(), req:1},
        {k:"instrumento", l:"Instrumento / metodologia", req:1},
        {k:"setor", l:"Departamento avaliado", req:1},
        {k:"n", l:"Nº de respondentes", t:"number", req:1},
        {k:"dem", l:"Demandas (1=baixo a 5=alto risco)", t:"number"},
        {k:"apoio", l:"Apoio gerencial (1=crítico a 5=ótimo)", t:"number"}
      ], {cliente:S.clienteSel||S.clientes[0].id, instrumento:"HSE-IT / NR-01 Psicossocial", setor:"Operação", n:10, dem:3.2, apoio:3.4}, v => {
        const inv = {id:uid("nr"), cliente:v.cliente, instrumento:v.instrumento, versao:1, data:iso(HOJE),
          setores:[{nome:v.setor, n:+v.n||5, v:[+v.dem||3, 3.2, +v.apoio||3.4, 3.5, 3.3, 3.1, 3.2]}], acoes:[], hashes:[]};
        S.nr01.push(inv); nrCli = inv.cliente;
        if (typeof DB !== "undefined" && DB.upsertNr01) DB.upsertNr01(inv);
        logA("Criou inventário NR-01", cliNome(inv.cliente));
      });
    },
    "nr-risco-novo": () => {
      const inv = S.nr01.find(x => x.cliente === (nrCli || S.clienteSel)) || S.nr01[0];
      if (!inv){ toast("Crie um inventário NR-01 primeiro"); return; }
      openForm("Registrar risco psicossocial (PGR)", [
        {k:"dimensao", l:"Dimensão", t:"select", o:NR01_DIMS, req:1},
        {k:"setor", l:"Departamento / GHE", req:1},
        {k:"nivel", l:"Nível de risco", t:"select", o:["Alto","Moderado","Baixo"], blank:false},
        {k:"acao", l:"Medida de prevenção / ação", t:"textarea", req:1, full:1},
        {k:"resp", l:"Responsável", req:1},
        {k:"prazo", l:"Prazo", t:"date", req:1}
      ], {dimensao:NR01_DIMS[0], setor:"Operação", nivel:"Moderado", resp:S.tenant.consultor, prazo:addD(30)}, v => {
        inv.acoes.push({risco:v.dimensao+" — "+v.setor, dimensao:v.dimensao, setor:v.setor, nivel:v.nivel, acao:v.acao, resp:v.resp, prazo:v.prazo, status:"A fazer"});
        if (typeof DB !== "undefined" && DB.upsertNr01) DB.upsertNr01(inv);
        logA("Registrou risco NR-01", v.dimensao + " · " + v.setor);
      });
    },
    "aval-registrar": el => {
      const cy = S.ciclos.find(x => x.id === el.dataset.id); if (!cy) return;
      const colabs = S.colaboradores.filter(p => p.cliente === cy.cliente);
      if (!colabs.length){ toast("Cadastre colaboradores neste cliente primeiro"); return; }
      const defColab = el.dataset.p && colabs.some(p=>p.id===el.dataset.p) ? el.dataset.p : colabs[0].id;
      const defPapel = el.dataset.papel === "auto" ? "auto" : "gestor";
      const curAv = (cy.av && cy.av[defColab] && cy.av[defColab][defPapel]) || {};
      const initVals = Object.assign({colab:defColab, papel:defPapel, potencial:String((cy.av&&cy.av[defColab]&&cy.av[defColab].potencial)||2)}, Object.fromEntries(SINAPSE.map(d => [d.id, curAv[d.id] || 4])));
      openForm("Responder avaliação · " + cy.nome, [
        {k:"colab", l:"Colaborador", t:"select", o:colabs.map(p=>[p.id, p.nome]), req:1},
        {k:"papel", l:"Perspectiva", t:"select", o:[["auto","Autoavaliação"],["gestor","Avaliação do Gestor"]], blank:false},
        ...SINAPSE.map(d => ({k:d.id, l:d.nome + " (1 a 5)", t:"number", req:1, help:d.comp.slice(0,2).join(" · ")})),
        {k:"potencial", l:"Potencial (1=Baixo, 2=Médio, 3=Alto)", t:"select", o:[["1","1 · Baixo"],["2","2 · Médio"],["3","3 · Alto"]], blank:false},
        {k:"comentario", l:"Comentário / feedback", t:"textarea", full:1}
      ], initVals, v => {
        if (!cy.participantes.includes(v.colab)) cy.participantes.push(v.colab);
        cy.av[v.colab] = cy.av[v.colab] || {liberado:false, comentarios:[]};
        const notas = {};
        SINAPSE.forEach(d => { notas[d.id] = Math.max(1, Math.min(5, Number(v[d.id]) || 3)); });
        cy.av[v.colab][v.papel] = notas;
        if (v.papel === "gestor") cy.av[v.colab].potencial = Number(v.potencial || 2);
        if (v.comentario) (cy.av[v.colab].comentarios = cy.av[v.colab].comentarios || []).push(v.comentario);
        if (typeof DB !== "undefined" && DB.upsertEvaluation) DB.upsertEvaluation(cy, v.colab, v.papel, notas, v.comentario);
        logA("Registrou avaliação de desempenho", pesNome(v.colab) + " (" + v.papel + ")");
        toast("Avaliação registrada! Visualize os resultados em Avaliações.");
      }, {wide:true, ok:"Enviar respostas", intro:"<b>Como responder:</b> Atribua notas de <b>1 (Muito abaixo)</b> a <b>5 (Referência)</b> em cada dimensão SINAPSE e clique em <b>Enviar respostas</b>. Depois, acompanhe o resultado consolidado na tela de Avaliações."});
    },
    "disc-start-pes": el => {
      const pid = el.dataset.id;
      if (!pid){ toast("Selecione um colaborador primeiro"); return; }
      DRUN = {colab:pid, i:0, ans:[]};
      go("disc");
    },
    "comp-nova": () => {
      openForm("Nova competência", [
        {k:"nome", l:"Nome da competência", req:1},
        {k:"tipo", l:"Tipo", t:"select", o:["Comportamental","Técnica","Liderança","Resultado"], blank:false},
        {k:"def", l:"Definição", t:"textarea", req:1, full:1},
        {k:"ind", l:"Indicadores observáveis (um por linha)", t:"textarea", full:1}
      ], {tipo:"Comportamental"}, v => {
        const c = {id:uid("cmp"), nome:v.nome, tipo:v.tipo, def:v.def, ind:String(v.ind||"").split("\n").map(s=>s.trim()).filter(Boolean)};
        COMPETENCIAS.push(c); (S.competenciasCustom = S.competenciasCustom || []).push(c);
        if (typeof DB !== "undefined" && DB.upsertCompetency) DB.upsertCompetency(c);
        logA("Criou competência", c.nome);
      });
    },
    "sal-novo": () => {
      const colabs = fc(S.colaboradores), cgs = fcCargos(S.cargos);
      if (!colabs.length || !cgs.length){ toast("Cadastre ao menos um colaborador e um cargo primeiro"); return; }
      openForm("Registrar salário", [
        {k:"colab", l:"Colaborador", t:"select", o:colabs.map(p=>[p.id, p.nome]), req:1, help:"Colaborador vinculado ao registro salarial."},
        {k:"cargo", l:"Cargo", t:"select", o:cgs.map(g=>[g.id, g.nome + ((!g.cliente||g.global)?" (Global)":"")]), req:1, help:"Cargo cuja faixa mínima, ponto médio e máxima serão usados no cálculo de compa-ratio."},
        {k:"salario", l:"Salário mensal (R$)", t:"number", req:1, help:"Remuneração mensal bruta atual."},
        {k:"vigencia", l:"Vigência", t:"date", req:1, help:"Data de início da vigência deste salário."}
      ], {colab:colabs[0].id, cargo:cgs[0].id, vigencia:iso(HOJE)}, v => {
        const s = {id:uid("sal"), colab:v.colab, cargo:v.cargo, salario:+v.salario, vigencia:v.vigencia};
        S.salarios.push(s);
        if (typeof DB !== "undefined" && DB.upsertSalary) DB.upsertSalary(s);
        logA("Registrou salário", pesNome(v.colab));
      }, {intro:"<b>Orientação:</b> Vincule o colaborador a um cargo cadastrado e informe o salário mensal para calcular automaticamente a posição na faixa e o compa-ratio."});
    },
    "sal-edit": el => {
      const s = S.salarios.find(x => x.id === el.dataset.id); if (!s) return;
      const colabs = fc(S.colaboradores), cgs = fcCargos(S.cargos);
      const colabOpts = colabs.some(p=>p.id===s.colab) ? colabs : [PES(s.colab), ...colabs].filter(Boolean);
      const cargoOpts = cgs.some(g=>g.id===s.cargo) ? cgs : [S.cargos.find(g=>g.id===s.cargo), ...cgs].filter(Boolean);
      openForm("Editar salário", [
        {k:"colab", l:"Colaborador", t:"select", o:colabOpts.map(p=>[p.id, p.nome]), req:1, help:"Colaborador vinculado ao registro salarial."},
        {k:"cargo", l:"Cargo", t:"select", o:cargoOpts.map(g=>[g.id, g.nome + ((!g.cliente||g.global)?" (Global)":"")]), req:1, help:"Cargo de referência para faixa salarial e compa-ratio."},
        {k:"salario", l:"Salário mensal (R$)", t:"number", req:1, help:"Remuneração mensal bruta atual."},
        {k:"vigencia", l:"Vigência", t:"date", req:1, help:"Data de início da vigência deste salário."}
      ], s, v => {
        Object.assign(s, {colab:v.colab, cargo:v.cargo, salario:+v.salario, vigencia:v.vigencia});
        if (typeof DB !== "undefined" && DB.upsertSalary) DB.upsertSalary(s);
        logA("Editou salário", pesNome(s.colab));
      }, {del:"sal-del", intro:"<b>Orientação:</b> Atualize o cargo, valor do salário ou data de vigência. O compa-ratio e o impacto para enquadramento serão recalculados automaticamente."});
    },
    "sal-del": el => {
      const s = S.salarios.find(x => x.id === el.dataset.id); if (!s) return;
      if (!confirm(`Remover o registro de salário de "${pesNome(s.colab)}"?`)) return;
      S.salarios = S.salarios.filter(x => x.id !== s.id);
      if (typeof DB !== "undefined" && DB.delRow) DB.delRow("salaries", s.dbId || s.id);
      logA("Removeu salário", pesNome(s.colab));
      closeModal(); save(); render(true); toast("Registro de salário removido");
    },
    "ment-nova": () => {
      openForm("Nova mentoria", [
        {k:"cliente", l:"Cliente", t:"select", o:CLI_OPTS()},
        {k:"mentor", l:"Mentor(a)", req:1},
        {k:"mentorado", l:"Mentorado(a)", req:1},
        {k:"objetivo", l:"Objetivo da mentoria", req:1, full:1},
        {k:"sessoes", l:"Sessões planejadas", t:"number"},
        {k:"realizadas", l:"Sessões realizadas", t:"number"},
        {k:"horas", l:"Horas totais", t:"number"}
      ], {cliente:S.clienteSel||"", mentor:S.tenant.consultor, sessoes:6, realizadas:0, horas:6}, v => {
        const m = {id:uid("mt"), cliente:v.cliente, mentor:v.mentor, mentorado:v.mentorado, objetivo:v.objetivo, sessoes:+v.sessoes||6, realizadas:+v.realizadas||0, horas:+v.horas||0};
        S.mentorias.push(m);
        if (typeof DB !== "undefined" && DB.upsertMentorship) DB.upsertMentorship(m);
        logA("Criou mentoria", m.mentorado);
      });
    }
  });

  /* Listeners delegados para edição rápida dentro dos assistentes */
  document.addEventListener("change", ev => {
    const t = ev.target;
    if (t.id === "wzExist"){
      WIZ.fid = t.value || null; WIZ.qid = null; render(true); return;
    }
    if (t.dataset && t.dataset.wzSec){
      const f = wizForm(), s = f && secById(f, t.dataset.wzSec);
      if (s){ s.nome = t.value; s.dim = t.value; if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f); save(); }
      return;
    }
    if (t.dataset && t.dataset.wzQ){
      const f = wizForm(), L = f && localizarQ(f, t.dataset.wzQ);
      if (!L) return;
      const k = t.dataset.k;
      if (k === "obrig" || k === "na") L.q[k] = t.checked;
      else if (k === "opcoes") L.q.opcoes = t.value.split("\n").map(x => x.trim()).filter(Boolean);
      else { L.q[k] = t.value; if (k === "tipo" && COM_OPCOES.includes(t.value) && !(L.q.opcoes||[]).length) L.q.opcoes = ["Opção 1","Opção 2","Opção 3"]; }
      if (typeof DB !== "undefined" && DB.saveInstrumentDebounced) DB.saveInstrumentDebounced(f);
      save(); render(true);
      return;
    }
    if (t.id === "minhasPesSel"){ minhasPesId = t.value; render(true); return; }
    if (t.id === "rgwCliSel"){
      RGW.cli = t.value || "";
      RGW.cliManual = true;
      RGW.src = "";
      RGW.titulo = "";
      RGW.reportsLoaded = false;
      RGW.reportsCli = "__init__";
      render(true);
      return;
    }
    if (t.id === "rgwSet"){ RGW.setor = t.value; render(true); return; }
    if (t.id === "rpFiltEmp"){ RP_ST.empresa = t.value; render(true); return; }
    if (t.id === "rpFiltDep"){ RP_ST.depto = t.value; render(true); return; }
    if (t.id === "rpFiltCar"){ RP_ST.cargo = t.value; render(true); return; }
  });

  let _rgwT = null, _rpT = null;
  document.addEventListener("input", ev => {
    const t = ev.target;
    if (t.id === "rpFiltProf"){
      RP_ST.prof = t.value;
      const pos = t.selectionStart;
      clearTimeout(_rpT);
      _rpT = setTimeout(() => {
        if (!rota().startsWith("respub-")) return;
        render(true);
        const n = $("#rpFiltProf"); if (n){ n.focus(); try { n.setSelectionRange(pos, pos); } catch(e){} }
      }, 180);
      return;
    }
    if (t.id === "rgwTit" || t.id === "rgwNota"){
      if (t.id === "rgwTit") RGW.titulo = t.value;
      if (t.id === "rgwNota") RGW.nota = t.value;
      const pos = t.selectionStart, id = t.id;
      clearTimeout(_rgwT);
      _rgwT = setTimeout(() => {
        if (rota() !== "relatorios" || RGW.step !== 2) return;
        render(true);
        const n = $("#" + id); if (n){ n.focus(); try { n.setSelectionRange(pos, pos); } catch(e){} }
      }, 260);
    }
  });

  /* ===================================================================
     7) ROTAS, MENU E ESTILOS DO FLUXO GUIADO + IMPRESSÃO EDITORIAL
     =================================================================== */
  ROUTES.assistente = vWizardDiag;
  ROUTES["assistente-diag"] = vWizardDiag;
  ROUTES.resultados = vResultadosUnificado;
  ROUTES.relatorios = vRelatoriosGuiado;
  ROUTES.respub = vResPub;
  if (typeof ALIAS === "object"){
    ALIAS.respub = "resultados";
    ALIAS.assistente = "biblioteca";
    ALIAS["assistente-diag"] = "biblioteca";
  }

  /* "Assistente passo a passo" agora é acessado diretamente pelo botão na página Diagnósticos */

  /* CSS limpo e responsivo para stepper, onboarding, cards selecionáveis e impressão A4 */
  const st = document.createElement("style");
  st.textContent = `
.nx-onb{margin-bottom:20px;border-left:4px solid var(--accent,#465fff)}
.nx-onb-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.nx-onb-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#e4e7ec);text-decoration:none;color:inherit;transition:border-color .15s,background .15s}
.nx-onb-item:hover{border-color:var(--accent,#465fff);background:var(--surface-2,#f9fafb)}
.nx-onb-item.cur{border-color:var(--accent,#465fff);background:var(--accent-soft,#ecf3ff)}
.nx-onb-item.ok{opacity:.82}
.nx-onb-num{width:24px;height:24px;border-radius:999px;display:grid;place-items:center;font-size:12px;font-weight:700;flex:none;background:var(--surface-2,#f2f4f7);color:var(--muted,#667085)}
.nx-onb-item.cur .nx-onb-num{background:var(--accent,#465fff);color:#fff}
.nx-onb-item.ok .nx-onb-num{background:var(--ok,#12b76a);color:#fff}
.nx-steps{display:flex;gap:8px;margin-bottom:18px;overflow-x:auto;padding-bottom:4px}
.nx-step{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;border:1px solid var(--line,#e4e7ec);background:var(--surface,#fff);color:var(--muted,#667085);font-size:13px;font-weight:500;cursor:pointer;white-space:nowrap;transition:all .15s}
.nx-step:hover{border-color:var(--accent,#465fff);color:var(--ink,#101828)}
.nx-step.cur{border-color:var(--accent,#465fff);background:var(--accent-soft,#ecf3ff);color:var(--accent,#465fff);font-weight:600}
.nx-step.done{border-color:color-mix(in srgb,var(--ok,#12b76a) 40%,var(--line,#e4e7ec));color:var(--ink,#101828)}
.nx-step-n{width:22px;height:22px;border-radius:999px;display:grid;place-items:center;font-size:11px;font-weight:700;background:var(--surface-2,#f2f4f7)}
.nx-step.cur .nx-step-n{background:var(--accent,#465fff);color:#fff}
.nx-step.done .nx-step-n{background:var(--ok,#12b76a);color:#fff}
.nx-hint{display:flex;gap:10px;align-items:flex-start;padding:12px 15px;border-radius:12px;background:var(--accent-soft,#ecf3ff);color:var(--ink,#101828);font-size:13px;line-height:1.5;margin-bottom:16px;border:1px solid color-mix(in srgb,var(--accent,#465fff) 22%,transparent)}
.nx-hint svg{color:var(--accent,#465fff);flex:none;margin-top:2px}
.nx-model-card{display:flex;flex-direction:column;align-items:flex-start;text-align:left;cursor:pointer;transition:border-color .15s,box-shadow .15s;width:100%;font:inherit;color:inherit}
.nx-model-card:hover{border-color:var(--accent,#465fff)}
.nx-model-card.on{border-color:var(--accent,#465fff);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent,#465fff) 18%,transparent)}
.rp-kpi-click{text-align:left;cursor:pointer;transition:border-color .15s,transform .12s,box-shadow .15s;width:100%;font:inherit;color:inherit}
.rp-kpi-click:hover{border-color:var(--accent,#465fff);transform:translateY(-1px);box-shadow:0 6px 18px rgba(16,24,40,.08)}
.rp-kpi-hint{opacity:.6;transition:opacity .15s,color .15s}
.rp-kpi-click:hover .rp-kpi-hint{opacity:1;color:var(--accent,#465fff)}
.rp-dim-row{padding:8px 10px;border-radius:10px;cursor:pointer;transition:background .15s}
.rp-dim-row:hover{background:var(--surface-2,#f9fafb)}
.rp-sort-th{border:0;background:transparent;font:inherit;font-weight:600;color:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:2px 0}
.rp-sort-th:hover,.rp-sort-th.on{color:var(--accent,#465fff)}
.rp-sort-ic{font-size:11px;opacity:.65}
.rp-sort-th.on .rp-sort-ic{opacity:1}
.rp-mini-bars{display:flex;flex-direction:column;gap:4px}
.rp-mini-row{display:grid;grid-template-columns:118px 1fr 26px;align-items:center;gap:6px;font-size:11px}
.rp-mini-lbl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted,#667085)}
.rp-mini-track{height:6px!important;margin:0!important}
.rp-mini-val{text-align:right;font-size:11px}
.rp-prof-dim{display:block;width:100%;text-align:left;background:transparent;border:1px solid var(--line,#e4e7ec);border-radius:10px;padding:9px 11px;margin-bottom:7px;cursor:pointer;font:inherit;color:inherit;transition:border-color .15s,background .15s}
.rp-prof-dim:hover,.rp-prof-dim.on{border-color:var(--accent,#465fff);background:var(--accent-soft,#ecf3ff)}
@media(max-width:1100px){.nx-onb-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.nx-onb-grid{grid-template-columns:1fr}}
@media print{
  body.printing>*:not(#printArea){display:none!important}
  #printArea{display:block!important;position:static!important;padding:0!important;margin:0!important;background:#fff!important;color:#101828!important}
  .relpage{box-shadow:none!important;border:0!important;padding:0!important}
  @page{size:A4;margin:14mm}
}`;
  document.head.appendChild(st);
})();
