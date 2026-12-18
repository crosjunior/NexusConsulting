/* =====================================================================
   NEXUSCONSULTING — Trilhas de Desenvolvimento e Avaliações
   Etapas sequenciais obrigatórias ligando diagnósticos e treinamentos
   ===================================================================== */
(function(){
  const TR_ST = {loaded:false, loading:false, run:null};

  function allTrilhas(){
    return Array.isArray(S.trilhas) ? S.trilhas : [];
  }

  async function ensureTrilhas(force){
    if (TR_ST.loading) return;
    if (TR_ST.loaded && !force) return;
    TR_ST.loading = true;
    try {
      if (typeof DB !== "undefined" && DB.loadTracks) await DB.loadTracks(force);
      TR_ST.loaded = true;
    } catch(e){}
    TR_ST.loading = false;
    if (/^trilha/.test(rota())) render(true);
  }

  function stepStatusFor(enr, tr, step){
    const list = enr.etapas_status || [];
    const found = list.find(x => x.step_id === step.id);
    if (found && found.status) return found.status;
    /* Fallback local para sequência obrigatória */
    const ord = tr.etapas || [];
    const idx = ord.findIndex(x => x.id === step.id);
    if (idx <= 0) return "disponivel";
    const prevPending = ord.slice(0, idx).some(prev => {
      if (prev.obrigatoria === false) return false;
      const ps = list.find(x => x.step_id === prev.id);
      return !ps || ps.status !== "concluida";
    });
    return prevPending ? "bloqueada" : "disponivel";
  }

  function findInst(step){
    return (S.formularios || []).find(f => f.id === step.instrument_id || f.dbId === step.instrument_id || f.id === step.instrument_ref)
      || (FORMS_NATIVOS || []).find(f => f.id === step.instrument_id || f.id === step.instrument_ref) || null;
  }

  function trStatusPill(st){
    const m = {concluida:["p-ok","Concluída"], em_andamento:["p-acc","Em andamento"], nao_iniciada:["p-mut","Não iniciada"]}[st] || ["p-mut", st||"Pendente"];
    return `<span class="pill ${m[0]}">${m[1]}</span>`;
  }

  /* ===================================================================
     1) LISTA DE TRILHAS (#trilhas)
     =================================================================== */
  function vTrilhas(){
    if (SB.ok && !TR_ST.loaded && !TR_ST.loading) setTimeout(() => ensureTrilhas(false), 30);
    const L = allTrilhas().filter(tr => !S.clienteSel || !tr.client_id || tr.client_id === S.clienteSel);
    const totEnr = sum(L, t => (t.inscricoes || []).length);
    const concEnr = sum(L, t => (t.inscricoes || []).filter(e => e.status === "concluida").length);
    const medProg = totEnr ? Math.round(sum(L, t => sum(t.inscricoes || [], e => Number(e.progresso || 0))) / totEnr) : 0;

    return head("Pessoas", "Trilhas de desenvolvimento e avaliações",
      "Sequencie avaliações diagnósticas e treinamentos obrigatórios. Os profissionais avançam etapa por etapa na ordem definida.",
      `${SB.ok ? `<button class="btn" data-act="tr-refresh">${ico("search",14)} Atualizar</button>` : ""}${can("editar") ? `<button class="btn primary" data-act="tr-nova">${ico("plus",14)} Nova trilha</button>` : ""}`)
    + `<div class="grid g4" style="margin-bottom:20px">
        ${kpi("Trilhas ativas", L.filter(t => t.ativa !== false).length, `${L.length} cadastrada(s)`, "route", "acc")}
        ${kpi("Etapas configuradas", sum(L, t => (t.etapas || []).length), "diagnósticos e treinamentos", "form")}
        ${kpi("Profissionais inscritos", totEnr, `${concEnr} trilha(s) concluída(s)`, "users", "g")}
        ${kpi("Progresso médio", pct(medProg), "avanço nas etapas obrigatórias", "target", medProg >= 70 ? "ok" : "warn")}
      </div>`
    + (L.length ? `<div class="grid g3">${L.map(tr => {
        const ets = tr.etapas || [], inscs = tr.inscricoes || [];
        const avgP = inscs.length ? Math.round(avg(inscs.map(e => Number(e.progresso || 0)))) : 0;
        return `<div class="card hov stack fade-up" data-act="go" data-r="trilha-${esc(tr.id)}" style="gap:10px;cursor:pointer">
          <div class="row between">
            <span class="pill ${tr.ativa===false?"p-mut":"p-ok"}">${tr.ativa===false?"Inativa":"Ativa"}</span>
            ${tr.obrigatoria!==false?'<span class="tag">Obrigatória</span>':'<span class="tag">Opcional</span>'}
          </div>
          <h3>${esc(tr.nome)}</h3>
          <p class="xs muted" style="flex:1">${esc(tr.descricao || "Sem descrição.")}</p>
          <div class="xs muted">${tr.client_id ? esc(cliNome(tr.client_id)) + " · " : ""}${ets.length} etapa(s) · ${inscs.length} inscrito(s)</div>
          <div class="row between xs" style="margin-top:4px"><span class="muted">Conclusão média</span><b class="num">${pct(avgP)}</b></div>
          <div class="bar"><i style="width:${avgP}%"></i></div>
        </div>`;
      }).join("")}</div>`
      : `<div class="card" style="text-align:center;padding:36px">
          <span class="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-500" style="margin:0 auto 12px">${ico("route",22)}</span>
          <h3>Nenhuma trilha de desenvolvimento criada</h3>
          <p class="small muted" style="max-width:480px;margin:6px auto 16px">Crie uma trilha com etapas sequenciais de avaliação e treinamento para acompanhar a evolução obrigatória dos profissionais.</p>
          ${can("editar") ? `<button class="btn primary" data-act="tr-nova">${ico("plus",14)} Criar primeira trilha</button>` : ""}
        </div>`);
  }

  /* ===================================================================
     2) DETALHE E EXECUÇÃO SEQUENCIAL DA TRILHA (#trilha-<id>)
     =================================================================== */
  function vTrilhaDetalhe(id){
    if (TR_ST.run && TR_ST.run.trackId === id) return vTrilhaRunner();
    const tid = id || rota().slice(7);
    const tr = allTrilhas().find(t => t.id === tid);
    if (!tr) return `<div class="empty">Trilha não encontrada. <a href="#trilhas">Voltar para Trilhas</a></div>`;

    const ets = (tr.etapas || []).slice().sort((a,b) => (a.ordem||0) - (b.ordem||0));
    const inscs = tr.inscricoes || [];
    const ed = can("editar");
    const uid = typeof SB !== "undefined" && SB.ctx && SB.ctx.user_id;
    const myEnr = inscs.find(e => uid && e.user_id === uid) || (!ed && inscs[0]) || inscs[0] || null;

    return `<div class="crumbs" style="margin-bottom:8px"><a href="#trilhas">Trilhas</a> / ${esc(tr.nome)}</div>`
    + head("Trilha de desenvolvimento", esc(tr.nome),
      `${tr.client_id ? cliNome(tr.client_id) + " · " : ""}${ets.length} etapa(s) sequenciais · ${tr.obrigatoria!==false?"Conclusão obrigatória":"Opcional"}`,
      `${ed ? `<button class="btn" data-act="tr-edit" data-id="${esc(tr.id)}">${ico("edit",14)} Editar trilha</button><button class="btn" data-act="tr-inscrever" data-id="${esc(tr.id)}">${ico("users",14)} Inscrever profissionais</button><button class="btn primary" data-act="tr-etapa-nova" data-id="${esc(tr.id)}">${ico("plus",14)} Adicionar etapa</button>` : ""}`)
    + (tr.descricao ? `<div class="card flat" style="margin-bottom:16px"><p class="small">${esc(tr.descricao)}</p></div>` : "")
    + `<div class="grid" style="grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:18px;align-items:start">
        <div class="card">
          <div class="card-h"><div><h3>Etapas em sequência</h3><p class="xs muted">Cada etapa obrigatória desbloqueia a próxima após a conclusão.</p></div><span class="pill p-acc">${ets.length} etapa(s)</span></div>
          ${ets.length ? ets.map((st, idx) => {
            const inst = st.tipo === "diagnostico" ? findInst(st) : null;
            const trn = st.tipo === "treinamento" && st.training_id ? (S.treinamentos || []).find(x => x.id === st.training_id) : null;
            const curStatus = myEnr ? stepStatusFor(myEnr, tr, st) : "disponivel";
            const progInfo = myEnr && (myEnr.etapas_status || []).find(x => x.step_id === st.id);
            return `<div class="row nowrap" style="gap:12px;padding:12px 0;border-top:1px solid var(--line);align-items:flex-start">
              <span class="nx-onb-num" style="margin-top:2px;${curStatus==="concluida"?"background:var(--ok);color:#fff":curStatus==="disponivel"?"background:var(--accent);color:#fff":""}">${curStatus==="concluida"?ico("check",13):(idx+1)}</span>
              <div style="flex:1;min-width:0">
                <div class="row" style="gap:6px;align-items:center">
                  <b class="small">${esc(st.titulo)}</b>
                  <span class="tag">${st.tipo === "treinamento" ? "Treinamento" : "Avaliação / Diagnóstico"}</span>
                  ${st.obrigatoria!==false ? '<span class="pill p-warn">Obrigatória</span>' : '<span class="pill p-mut">Opcional</span>'}
                </div>
                ${st.descricao ? `<p class="xs muted" style="margin-top:3px">${esc(st.descricao)}</p>` : ""}
                <div class="xs muted" style="margin-top:4px">${inst ? "Diagnóstico: " + esc(inst.nome) : trn ? "Treinamento: " + esc(trn.tema) : ""}
                  ${progInfo && progInfo.score != null ? ` · Nota: <b>${Math.round(progInfo.score)}</b>` : ""}
                  ${progInfo && progInfo.concluido_em ? ` · Concluída em ${fd(progInfo.concluido_em.slice(0,10))}` : ""}
                </div>
                ${myEnr ? `<div class="row" style="gap:8px;margin-top:8px">
                  ${curStatus==="concluida" ? `<span class="pill p-ok">${ico("check",12)} Etapa concluída</span>`
                    : curStatus==="disponivel" ? (st.tipo==="diagnostico" && inst
                        ? `<button class="btn sm primary" data-act="tr-exec" data-t="${esc(tr.id)}" data-e="${esc(myEnr.id)}" data-s="${esc(st.id)}">${ico("play",13)} Realizar avaliação</button>`
                        : `<button class="btn sm primary" data-act="tr-concluir" data-t="${esc(tr.id)}" data-e="${esc(myEnr.id)}" data-s="${esc(st.id)}">${ico("check",13)} Concluir etapa</button>`)
                    : `<span class="xs muted">${ico("lock",12)} Bloqueada — conclua a etapa ${idx} primeiro</span>`}
                </div>` : ""}
              </div>
              ${ed ? `<div class="row nowrap" style="gap:4px">
                <button class="btn sm ghost" data-act="tr-st-up" data-t="${esc(tr.id)}" data-i="${idx}" ${idx===0?"disabled":""} title="Subir">↑</button>
                <button class="btn sm ghost" data-act="tr-st-dn" data-t="${esc(tr.id)}" data-i="${idx}" ${idx===ets.length-1?"disabled":""} title="Descer">↓</button>
                <button class="btn sm ghost" data-act="tr-st-rm" data-t="${esc(tr.id)}" data-i="${idx}" title="Remover">${ico("trash",13)}</button>
              </div>` : ""}
            </div>`;
          }).join("") : `<p class="small muted">Nenhuma etapa adicionada ainda. Clique em <b>Adicionar etapa</b> para montar a sequência.</p>`}
        </div>
        <div class="card">
          <div class="card-h"><div><h3>Participantes inscritos</h3><p class="xs muted">Acompanhe o avanço individual em cada etapa.</p></div><span class="pill p-mut">${inscs.length}</span></div>
          ${inscs.length ? inscs.map(en => `<div style="padding:10px 0;border-top:1px solid var(--line)">
            <div class="row between small"><b>${esc(en.participante_nome || "Participante")}</b>${trStatusPill(en.status)}</div>
            <div class="row between xs muted" style="margin:5px 0 4px"><span>Etapa atual: ${en.etapa_atual || 1} de ${Math.max(1, ets.length)}</span><b class="num">${pct(en.progresso || 0)}</b></div>
            <div class="bar"><i style="width:${en.progresso||0}%;background:${en.status==="concluida"?"var(--ok)":"var(--accent)"}"></i></div>
            ${ed && en.status !== "concluida" ? `<div class="row" style="gap:6px;margin-top:8px">${ets.map((st,i)=>{
              const stCur = stepStatusFor(en, tr, st);
              if (stCur !== "disponivel") return "";
              return `<button class="btn sm" data-act="${st.tipo==="diagnostico"&&findInst(st)?"tr-exec":"tr-concluir"}" data-t="${esc(tr.id)}" data-e="${esc(en.id)}" data-s="${esc(st.id)}">${ico("play",12)} Executar etapa ${i+1} (${esc(en.participante_nome.split(" ")[0])})</button>`;
            }).join("")}</div>` : ""}
          </div>`).join("") : `<p class="small muted">Nenhum profissional inscrito. Clique em <b>Inscrever profissionais</b>.</p>`}
          ${ed ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line);text-align:right"><button class="btn sm ghost" style="color:var(--crit)" data-act="tr-del" data-id="${esc(tr.id)}">${ico("trash",13)} Excluir trilha</button></div>` : ""}
        </div>
      </div>`;
  }

  /* ===================================================================
     3) RUNNER DE AVALIAÇÃO DENTRO DA TRILHA
     =================================================================== */
  function vTrilhaRunner(){
    const R = TR_ST.run;
    const I = R.I, m = motor(I, R.resp), qs = qsDe(I), q = m.atual ? qs.find(x => x.id === m.atual) : null;
    const header = `<div class="runner"><div class="row between" style="margin-bottom:14px"><div><b class="small">${esc(R.step.titulo)}</b><div class="xs muted">${esc(I.nome)} · ${esc(R.enr.participante_nome || "Participante")}</div></div><button class="btn sm ghost" data-act="tr-run-sair">Sair da etapa</button></div>`;
    if (!q){
      return header + `<div class="card fade-up" style="text-align:center;padding:32px">
        <h2>Avaliação respondida!</h2>
        <p class="small muted" style="margin-top:6px">Clique abaixo para registrar a conclusão desta etapa e desbloquear a próxima na trilha.</p>
        <div class="row" style="justify-content:center;gap:10px;margin-top:16px">
          <button class="btn" data-act="tr-run-back">${ico("back",14)} Revisar</button>
          <button class="btn green" data-act="tr-run-fim">${ico("check",14)} Concluir etapa e avançar</button>
        </div></div></div>`;
    }
    const pos = m.path.indexOf(q.id) + 1, tot = Math.max(pos, m.visiveis);
    return header + `<div class="bar" style="margin-bottom:6px"><i style="width:${(pos-1)/tot*100}%;transition:width .3s"></i></div>
      <div class="row between xs muted" style="margin-bottom:14px"><span class="num">Pergunta ${pos} de ${tot} · ${esc(q.secNome)}</span><span>Etapa obrigatória</span></div>
      <div class="card fade-up" style="padding:26px"><h2 style="margin-bottom:18px">${esc(q.t)}</h2>${qInput(q, R.resp[q.id] ?? R.mem[q.id], "tr", R.tmp[q.id])}</div>
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="tr-run-back" ${pos<=1?"disabled":""}>${ico("back",14)} Anterior</button><button class="btn primary" data-act="tr-run-next">Próxima ${ico("arrow",14)}</button></div></div>`;
  }

  const _origCtxDe = ctxDe;
  ctxDe = function(ctx){
    if (ctx === "tr" && TR_ST.run) return {X: TR_ST.run, I: TR_ST.run.I};
    return _origCtxDe(ctx);
  };

  /* ===================================================================
     4) HANDLERS (CRUD + SEQUÊNCIA + EXECUÇÃO)
     =================================================================== */
  async function persistTrackLocalAndDb(tr){
    S.trilhas = S.trilhas || [];
    if (!S.trilhas.includes(tr)) S.trilhas.unshift(tr);
    if (typeof DB !== "undefined" && DB.saveTrack){
      const res = await DB.saveTrack(tr);
      if (res && res.track_id){
        tr.id = res.track_id;
        await DB.loadTracks(true);
      }
    }
    save(); render(true);
  }

  Object.assign(HANDLERS, {
    "tr-refresh": () => { ensureTrilhas(true); toast("Atualizando trilhas…"); },
    "tr-nova": () => {
      openForm("Nova trilha de desenvolvimento", [
        {k:"nome", l:"Nome da trilha *", req:1, full:1},
        {k:"cliente", l:"Cliente (opcional)", t:"select", o:CLI_OPTS()},
        {k:"obrigatoria", l:"Trilha obrigatória (exige conclusão sequencial)", t:"check"},
        {k:"descricao", l:"Descrição e objetivo", t:"textarea", full:1}
      ], {cliente:S.clienteSel||"", obrigatoria:true}, async v => {
        const tr = {id:uid("tr_"), client_id:v.cliente||null, nome:v.nome, descricao:v.descricao||"", obrigatoria:!!v.obrigatoria, ativa:true, etapas:[], inscricoes:[]};
        await persistTrackLocalAndDb(tr);
        toast("Trilha criada! Adicione as etapas na sequência desejada.");
        go("trilha-" + tr.id);
      });
    },
    "tr-edit": el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.id); if (!tr) return;
      openForm("Editar trilha", [
        {k:"nome", l:"Nome da trilha *", req:1, full:1},
        {k:"cliente", l:"Cliente (opcional)", t:"select", o:CLI_OPTS()},
        {k:"obrigatoria", l:"Trilha obrigatória", t:"check"},
        {k:"ativa", l:"Trilha ativa", t:"check"},
        {k:"descricao", l:"Descrição", t:"textarea", full:1}
      ], {nome:tr.nome, cliente:tr.client_id||"", obrigatoria:tr.obrigatoria!==false, ativa:tr.ativa!==false, descricao:tr.descricao||""}, async v => {
        Object.assign(tr, {nome:v.nome, client_id:v.cliente||null, obrigatoria:!!v.obrigatoria, ativa:!!v.ativa, descricao:v.descricao||""});
        await persistTrackLocalAndDb(tr);
        toast("Trilha atualizada");
      });
    },
    "tr-etapa-nova": el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.id); if (!tr) return;
      const instOpts = [["","— Escolha um diagnóstico —"], ...(S.formularios||[]).map(f=>[f.id, f.nome+" ("+f.status+")"]), ...(FORMS_NATIVOS||[]).map(f=>[f.id, f.nome+" (modelo)"])];
      const trnOpts = [["","— Treinamento personalizado / livre —"], ...(S.treinamentos||[]).map(t=>[t.id, t.tema+" · "+cliNome(t.cliente)])];
      modal(`<div class="row between"><h2>Adicionar etapa à trilha</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
      <form id="trEtapaForm" class="stack" novalidate>
        <div class="fgrid">
          <div class="field full"><label for="stTipo">Tipo de etapa *</label>
            <select id="stTipo" required>
              <option value="">Selecione o tipo de etapa...</option>
              <option value="diagnostico">Avaliação / Diagnóstico</option>
              <option value="treinamento">Treinamento / Capacitação</option>
            </select>
            <span id="stTipoHint" class="xs muted">Escolha o tipo de etapa para habilitar as opções de diagnóstico ou treinamento.</span>
          </div>
          <div class="field full"><label for="stTitulo">Título da etapa *</label><input type="text" id="stTitulo" required placeholder="Ex.: Avaliação de Clima ou Treinamento de Liderança"></div>
          <div class="field full" id="stDiagWrap" style="display:none"><label for="stDiag">Diagnóstico vinculado</label>
            <select id="stDiag" disabled>${instOpts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>
          </div>
          <div class="field full" id="stTrnWrap" style="display:none"><label for="stTrn">Treinamento vinculado</label>
            <select id="stTrn" disabled>${trnOpts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>
          </div>
          <div class="field full"><label class="row small b"><input type="checkbox" id="stObrig" checked> Etapa obrigatória para desbloquear a próxima</label></div>
          <div class="field full"><label for="stDesc">Instruções para o profissional</label><textarea id="stDesc" placeholder="Orientações de execução da etapa"></textarea></div>
        </div>
        <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></div>
      </form>`, true);

      const $m = $("#modal"), tipoEl = $m.querySelector("#stTipo"), hintEl = $m.querySelector("#stTipoHint");
      const diagWrap = $m.querySelector("#stDiagWrap"), diagEl = $m.querySelector("#stDiag");
      const trnWrap = $m.querySelector("#stTrnWrap"), trnEl = $m.querySelector("#stTrn");
      function syncTipo(){
        const t = tipoEl.value;
        if (t === "diagnostico"){
          diagWrap.style.display = ""; diagEl.disabled = false;
          trnWrap.style.display = "none"; trnEl.disabled = true; trnEl.value = "";
          hintEl.textContent = "Exibindo somente opções de Avaliação / Diagnóstico.";
        } else if (t === "treinamento"){
          trnWrap.style.display = ""; trnEl.disabled = false;
          diagWrap.style.display = "none"; diagEl.disabled = true; diagEl.value = "";
          hintEl.textContent = "Exibindo somente opções de Treinamento / Capacitação.";
        } else {
          diagWrap.style.display = "none"; diagEl.disabled = true; diagEl.value = "";
          trnWrap.style.display = "none"; trnEl.disabled = true; trnEl.value = "";
          hintEl.textContent = "Escolha o tipo de etapa para habilitar as opções de diagnóstico ou treinamento.";
        }
      }
      tipoEl.addEventListener("change", syncTipo);
      syncTipo();

      $m.querySelector("#trEtapaForm").addEventListener("submit", async e => {
        e.preventDefault();
        const tipo = tipoEl.value;
        if (!tipo){ toast("Selecione o tipo de etapa."); tipoEl.focus(); return; }
        const titulo = $m.querySelector("#stTitulo").value.trim();
        if (!titulo){ toast("Preencha: Título da etapa"); $m.querySelector("#stTitulo").focus(); return; }
        const instId = tipo === "diagnostico" ? (diagEl.value || null) : null;
        const trnId = tipo === "treinamento" ? (trnEl.value || null) : null;
        tr.etapas = tr.etapas || [];
        tr.etapas.push({
          id:uid("st_"), ordem:tr.etapas.length+1, titulo, descricao:$m.querySelector("#stDesc").value.trim(),
          tipo, instrument_id:instId, instrument_ref:instId,
          training_id:trnId, obrigatoria:$m.querySelector("#stObrig").checked
        });
        await persistTrackLocalAndDb(tr);
        closeModal(); render(true);
        toast("Etapa adicionada na posição " + tr.etapas.length);
      });
    },
    "tr-st-up": async el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.t), i = +el.dataset.i;
      if (!tr || i <= 0) return;
      [tr.etapas[i-1], tr.etapas[i]] = [tr.etapas[i], tr.etapas[i-1]];
      tr.etapas.forEach((s,k) => s.ordem = k + 1);
      await persistTrackLocalAndDb(tr);
    },
    "tr-st-dn": async el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.t), i = +el.dataset.i;
      if (!tr || i >= tr.etapas.length - 1) return;
      [tr.etapas[i+1], tr.etapas[i]] = [tr.etapas[i], tr.etapas[i+1]];
      tr.etapas.forEach((s,k) => s.ordem = k + 1);
      await persistTrackLocalAndDb(tr);
    },
    "tr-st-rm": async el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.t), i = +el.dataset.i;
      if (!tr) return;
      tr.etapas.splice(i, 1);
      tr.etapas.forEach((s,k) => s.ordem = k + 1);
      await persistTrackLocalAndDb(tr);
    },
    "tr-inscrever": el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.id); if (!tr) return;
      const colabs = (S.colaboradores || []).filter(p => !tr.client_id || p.cliente === tr.client_id);
      const users = (S.usuarios || []).filter(u => !u.convite && u.db);
      modal(`<div class="row between"><h2>Inscrever profissionais · ${esc(tr.nome)}</h2><button class="btn icon ghost" data-act="close">✕</button></div>
        <p class="xs muted" style="margin:6px 0 12px">Selecione os colaboradores ou usuários da plataforma que devem cumprir esta trilha.</p>
        <div class="stack" style="max-height:360px;overflow:auto;gap:6px">
          ${colabs.map(p => `<label class="row small" style="gap:8px;padding:6px 8px;border:1px solid var(--line);border-radius:8px"><input type="checkbox" class="trEnrEmp" value="${esc(p.id)}"> <span><b>${esc(p.nome)}</b> <span class="xs muted">· ${esc(p.cargo||"Colaborador")}</span></span></label>`).join("")}
          ${users.map(u => `<label class="row small" style="gap:8px;padding:6px 8px;border:1px solid var(--line);border-radius:8px"><input type="checkbox" class="trEnrUsr" value="${esc(u.id)}"> <span><b>${esc(u.nome)}</b> <span class="xs muted">· Usuário (${esc(u.perfil)})</span></span></label>`).join("")}
          ${!colabs.length && !users.length ? `<p class="small muted">Cadastre colaboradores em Clientes ou usuários em Admin primeiro.</p>` : ""}
        </div>
        <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Cancelar</button><button class="btn primary" data-act="tr-insc-ok" data-id="${esc(tr.id)}">Confirmar inscrição</button></div>`, true);
    },
    "tr-insc-ok": async el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.id); if (!tr) return;
      const empIds = [...document.querySelectorAll(".trEnrEmp:checked")].map(x => x.value);
      const userIds = [...document.querySelectorAll(".trEnrUsr:checked")].map(x => x.value);
      if (!empIds.length && !userIds.length){ toast("Selecione ao menos um profissional"); return; }
      tr.inscricoes = tr.inscricoes || [];
      const firstId = (tr.etapas && tr.etapas[0]) ? tr.etapas[0].id : null;
      const addLocal = () => {
        empIds.forEach(eid => {
          const p = PES(eid);
          const resolvedEid = (p && p.dbId) || eid;
          if (tr.inscricoes.some(x => x.employee_id === eid || x.employee_id === resolvedEid)) return;
          tr.inscricoes.push({id:uid("en_"), employee_id:resolvedEid, participante_nome:p?p.nome:"Colaborador", status:"nao_iniciada", etapa_atual:1, progresso:0, etapas_status:firstId?[{step_id:firstId,status:"disponivel"}]:[]});
        });
        userIds.forEach(uidVal => {
          if (tr.inscricoes.some(x => x.user_id === uidVal)) return;
          const u = (S.usuarios||[]).find(x => x.id === uidVal);
          tr.inscricoes.push({id:uid("en_"), user_id:uidVal, participante_nome:u?u.nome:"Usuário", status:"nao_iniciada", etapa_atual:1, progresso:0, etapas_status:firstId?[{step_id:firstId,status:"disponivel"}]:[]});
        });
      };
      addLocal();
      if (SB.ok && typeof DB !== "undefined" && DB.enrollTrack && /^[0-9a-f-]{36}$/i.test(tr.id)){
        const prevLocal = tr.inscricoes.slice();
        const dbRes = await DB.enrollTrack(tr.id, empIds, userIds);
        if (dbRes != null){
          await DB.loadTracks(true);
          const reloaded = allTrilhas().find(x => x.id === tr.id);
          if (reloaded){
            reloaded.inscricoes = reloaded.inscricoes || [];
            prevLocal.forEach(loc => {
              const exists = reloaded.inscricoes.some(r => (loc.employee_id && r.employee_id === loc.employee_id) || (loc.user_id && r.user_id === loc.user_id));
              if (!exists) reloaded.inscricoes.push(loc);
            });
          }
        }
      }
      save();
      closeModal(); toast("Profissionais inscritos na trilha!"); render(true);
    },
    "tr-exec": el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.t);
      const enr = tr && (tr.inscricoes || []).find(x => x.id === el.dataset.e);
      const step = tr && (tr.etapas || []).find(x => x.id === el.dataset.s);
      const inst = step && findInst(step);
      if (!tr || !enr || !step || !inst){ toast("Diagnóstico vinculado não encontrado"); return; }
      TR_ST.run = {trackId:tr.id, tr, enr, step, I:prepInst(inst), resp:{}, mem:{}, tmp:{}};
      render(true);
    },
    "tr-run-sair": () => { TR_ST.run = null; render(true); },
    "tr-run-next": () => { if (commitAtual("tr")) render(true); },
    "tr-run-back": () => { voltar("tr"); render(true); },
    "tr-run-fim": async () => {
      const R = TR_ST.run; if (!R) return;
      const res = typeof pubResultado === "function" ? pubResultado(R.I, R.resp) : null;
      const score = res && res.geral != null ? res.geral : null;
      await HANDLERS["tr-complete-internal"](R.tr, R.enr, R.step, score, "Avaliação concluída na trilha");
      TR_ST.run = null;
      render(true);
    },
    "tr-concluir": el => {
      const tr = allTrilhas().find(x => x.id === el.dataset.t);
      const enr = tr && (tr.inscricoes || []).find(x => x.id === el.dataset.e);
      const step = tr && (tr.etapas || []).find(x => x.id === el.dataset.s);
      if (!tr || !enr || !step) return;
      openForm("Concluir etapa · " + step.titulo, [
        {k:"obs", l:"Observação / evidência de conclusão (opcional)", t:"textarea", full:1}
      ], {}, async v => {
        await HANDLERS["tr-complete-internal"](tr, enr, step, null, v.obs || "Concluída");
      });
    },
    "tr-complete-internal": async (tr, enr, step, score, obs) => {
      if (SB.ok && typeof DB !== "undefined" && DB.completeTrackStep && /^[0-9a-f-]{36}$/i.test(enr.id) && /^[0-9a-f-]{36}$/i.test(step.id)){
        try {
          await DB.completeTrackStep(enr.id, step.id, score, obs, null);
          await DB.loadTracks(true);
          toast("Etapa concluída! Próxima etapa desbloqueada.");
          render(true);
          return;
        } catch(e){ toast(e.message || String(e)); return; }
      }
      /* Fallback local sequencial */
      enr.etapas_status = enr.etapas_status || [];
      const cur = enr.etapas_status.find(x => x.step_id === step.id);
      if (cur){ cur.status = "concluida"; cur.score = score; cur.observacao = obs; cur.concluido_em = new Date().toISOString(); }
      else enr.etapas_status.push({step_id:step.id, status:"concluida", score, observacao:obs, concluido_em:new Date().toISOString()});
      const ets = (tr.etapas || []).slice().sort((a,b) => (a.ordem||0) - (b.ordem||0));
      const idx = ets.findIndex(x => x.id === step.id);
      if (idx >= 0 && ets[idx + 1]){
        const nx = ets[idx + 1];
        if (!enr.etapas_status.some(x => x.step_id === nx.id)) enr.etapas_status.push({step_id:nx.id, status:"disponivel"});
        enr.etapa_atual = nx.ordem || (idx + 2);
      }
      const done = enr.etapas_status.filter(x => x.status === "concluida").length;
      enr.progresso = ets.length ? Math.round(done / ets.length * 100) : 100;
      enr.status = done >= ets.length && ets.length ? "concluida" : "em_andamento";
      save(); toast("Etapa concluída! Próxima etapa desbloqueada."); render(true);
    },
    "tr-del": async el => {
      const id = el.dataset.id;
      if (typeof DB !== "undefined" && DB.deleteTrack) await DB.deleteTrack(id);
      S.trilhas = allTrilhas().filter(x => x.id !== id);
      save(); toast("Trilha excluída"); go("trilhas");
    }
  });

  /* Rotas e menu */
  ROUTES.trilhas = vTrilhas;
  ROUTES.trilha = vTrilhaDetalhe;
  if (typeof ALIAS === "object") ALIAS.trilha = "trilhas";

  const menuP = MENU.find(([g]) => g === "Menu");
  const pessoasItem = menuP && (menuP[1] || []).find(x => x.n === "Clientes" || x.n === "Pessoas");
  if (pessoasItem && Array.isArray(pessoasItem.sub) && !pessoasItem.sub.some(x => x[0] === "trilhas")){
    pessoasItem.sub.push(["trilhas", "Trilhas e Avaliações"]);
  }
  const outrosG = MENU.find(([g]) => g === "Outros");
  if (outrosG && !outrosG[1].some(x => x.r === "trilhas")){
    outrosG[1].splice(2, 0, {n:"Minhas trilhas", i:"route", r:"trilhas"});
  }
})();
