/* =====================================================================
   MÓDULO DE ACESSO DO PROFISSIONAL (v1.1)
   Fonte da verdade: Modulo_Acesso_Profissional.md (v1.1)
   Telas:
    1. Gestor – Painel de aprovações (#aprovacoes)
    2. Profissional – Primeiro acesso (#primeiro-acesso?t=...)
    3. Profissional – Home (#meu-acesso)
    4. Profissional – Autoavaliação / PDI / Resultados (#minha-auto, #meu-pdi, #meu-resultado)
    5. RH/Consultor – Gestão de acessos (#gestao-acessos)
    6. Tela de acesso expirado ou bloqueado (#acesso-bloqueado)
   ===================================================================== */
const AP_MOTIVOS = [
  ["conversa_feedback", "Resultado exige conversa de feedback antes da liberação"],
  ["inconsistencia_dados", "Inconsistência ou erro nos dados da avaliação"],
  ["calibragem_pendente", "Calibragem pendente ou em revisão"],
  ["afastamento_transicao", "Profissional em afastamento, transição ou desligamento"],
  ["situacao_sensivel", "Situação disciplinar ou sensível em andamento"],
  ["outro", "Outro (justificativa obrigatória)"]
];

const AP_STATUS = {
  aguardando_gestor: ["Aguardando gestor", "p-warn"],
  aprovado: ["Aprovado", "p-acc"],
  rejeitado: ["Rejeitado", "p-crit"],
  liberado: ["Liberado (E5 enviado)", "p-acc"],
  ativo: ["Ativo", "p-ok"],
  expirado: ["Expirado", "p-mut"],
  expirado_sem_uso: ["Expirado sem uso", "p-crit"],
  revogado: ["Revogado", "p-crit"]
};

const AP_STATE = {
  carregando: false,
  acessos: null,       // registros vindos do Supabase (acessos_resultado)
  logs: {},            // cache de logs por acesso_id
  cicloSel: "",
  stSel: "",
  selLote: new Set(),
  meuAcesso: null,     // status do acesso do usuário logado com perfil Profissional
  bloqueioMsg: "",
  paToken: "",
  paInfo: null,
  paErro: null
};

function apEnsureLocal(){
  if (!Array.isArray(S.acessosResultado)) S.acessosResultado = [];
  if (!Array.isArray(S.acessosResultadoLog)) S.acessosResultadoLog = [];
}

function apStatusPill(st){
  const [l, c] = AP_STATUS[st] || [st || "—", "p-mut"];
  return `<span class="pill ${c}">${esc(l)}</span>`;
}

async function apChamarEdge(payload){
  if (!SB || !SB.client) throw new Error("Supabase não conectado");
  const { data: sess } = await SB.client.auth.getSession();
  const token = sess && sess.session && sess.session.access_token;
  const headers = { "Content-Type": "application/json", apikey: SB_KEY };
  if (token) headers.Authorization = "Bearer " + token;
  const r = await fetch(`${SB_URL}/functions/v1/nx-acesso-profissional`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || d.mensagem || `Erro ${r.status}`);
  return d;
}

async function apCarregarRemoto(){
  if (!SB || !SB.ok || !SB.client || AP_STATE.carregando) return;
  AP_STATE.carregando = true;
  try {
    const curTid = SB.ctx && SB.ctx.tenant_id;
    let q = SB.client
      .from("acessos_resultado")
      .select("*, clients(nome_fantasia, email), cycles(nome, status, dias_acesso), prof:employees!acessos_resultado_profissional_id_fkey(id, nome, cargo, email), gestor:employees!acessos_resultado_gestor_id_fkey(id, nome, email)")
      .order("criado_em", { ascending: false });
    if (curTid) q = q.eq("tenant_id", curTid);
    const { data, error } = await q;
    if (!error && Array.isArray(data)) {
      AP_STATE.acessos = data;
    }
  } catch (e) {
    console.warn("acessos_resultado:", e);
  } finally {
    AP_STATE.carregando = false;
  }
}

function apListaAtual(){
  apEnsureLocal();
  if (SB && SB.ok && Array.isArray(AP_STATE.acessos)) return AP_STATE.acessos;
  return S.acessosResultado;
}

function apPertenceCliente(a, cid){
  if (!cid) return true;
  const cli = typeof CLI === "function" ? CLI(cid) : null;
  const ids = new Set([cid, cli && cli.dbId].filter(Boolean));
  if (a.cliente_id && ids.has(a.cliente_id)) return true;
  if (a.client_id && ids.has(a.client_id)) return true;
  if (a.profissional_id && typeof PES === "function") {
    const p = PES(a.profissional_id);
    if (p && p.cliente && ids.has(p.cliente)) return true;
  }
  if (a.ciclo_id) {
    const cy = (S.ciclos || []).find(c => c.id === a.ciclo_id || (c.dbId && c.dbId === a.ciclo_id));
    if (cy && cy.cliente && ids.has(cy.cliente)) return true;
  }
  if (!a.cliente_id && !a.client_id && cli && cli.fantasia) {
    const nm = String((a.clients && a.clients.nome_fantasia) || a.cliente_nome || "").trim().toLowerCase();
    if (nm && nm === String(cli.fantasia).trim().toLowerCase()) return true;
  }
  return false;
}

function apLogLocal(acessoId, evento, stAnt, stNov, papel, motivo, just, detalhes){
  apEnsureLocal();
  S.acessosResultadoLog.unshift({
    id: uid("alog"),
    acesso_id: acessoId,
    evento,
    status_anterior: stAnt || null,
    status_novo: stNov || null,
    ator_papel: papel || "sistema",
    motivo_codigo: motivo || null,
    justificativa: just || null,
    detalhes: detalhes || {},
    criado_em: new Date().toISOString()
  });
}

// =====================================================================
// AGRUPAMENTO ANÔNIMO POR PERSPECTIVA (mín. 3 respondentes — Seção 5.2)
// =====================================================================
function apAgruparPerspectivas(perspectivas, minResp){
  const min = Math.max(3, Number(minResp) || 3);
  const visiveis = [];
  const outros = [];
  for (const g of perspectivas || []) {
    // Auto e Gestor são sempre individuais pela própria natureza da relação; Pares e Subordinados exigem anonimato >= min
    if (g.tipo === "auto" || g.tipo === "gestor" || (Number(g.n) || 0) >= min) {
      visiveis.push({ tipo: g.tipo, label: g.label, media: g.media, n: g.n, dims: g.dims || {} });
    } else if ((Number(g.n) || 0) > 0) {
      outros.push(g);
    }
  }
  const totalOutros = outros.reduce((s, g) => s + (Number(g.n) || 0), 0);
  if (totalOutros >= min) {
    const mediaOutros = outros.reduce((s, g) => s + (Number(g.media) || 0) * (Number(g.n) || 0), 0) / totalOutros;
    visiveis.push({ tipo: "outros", label: "Outros (agrupado p/ anonimato)", media: +mediaOutros.toFixed(2), n: totalOutros, dims: {} });
  }
  return visiveis;
}

// =====================================================================
// TELA 1: GESTOR – PAINEL DE APROVAÇÕES (#aprovacoes)
// =====================================================================
function vAprovacoesGestor(){
  if (SB && SB.ok && AP_STATE.acessos === null && !AP_STATE.carregando) {
    apCarregarRemoto().then(() => render(true));
  }
  const cid = S.clienteSel || "";
  const lista = apListaAtual().filter(a => apPertenceCliente(a, cid));
  const pendentes = lista.filter(a => a.status === "aguardando_gestor");
  const decididos = lista.filter(a => a.status !== "aguardando_gestor");
  const selCount = pendentes.filter(a => AP_STATE.selLote.has(a.id)).length;

  return head(
    "Aprovações do Gestor",
    "Painel de aprovação de resultados",
    "Regra obrigatória: nenhum profissional recebe e-mail nem acessa resultados antes da sua aprovação registrada. O silêncio nunca equivale a aprovação.",
    selCount
      ? `<button class="btn primary" data-act="ap-aprovar-lote">${ico("check")} Aprovar selecionados (${selCount})</button>`
      : `<a class="btn" href="#gestao-acessos">${ico("shield")} Gestão de acessos</a>`
  )
  + `<div class="grid g4" style="margin-bottom:16px">
      ${kpi("Aguardando sua decisão", pendentes.length, "sem acesso liberado ainda", "clock", pendentes.length ? "warn" : "ok")}
      ${kpi("Liberados / Ativos", decididos.filter(a => ["liberado","ativo"].includes(a.status)).length, "com acesso ao portal", "check", "ok")}
      ${kpi("Rejeitados", decididos.filter(a => a.status === "rejeitado").length, "em tratamento com o RH", "alert", decididos.some(a => a.status === "rejeitado") ? "crit" : "")}
      ${kpi("Expirados / Revogados", decididos.filter(a => ["expirado","expirado_sem_uso","revogado"].includes(a.status)).length, "encerrados", "lock")}
    </div>`
  + `<div class="card" style="margin-bottom:16px">
      <div class="card-h">
        <h3>Liderados aguardando decisão (${pendentes.length})</h3>
        ${pendentes.length ? `<label class="row xs muted" style="gap:6px;cursor:pointer"><input type="checkbox" id="apSelAll" ${selCount === pendentes.length && pendentes.length ? "checked" : ""}> Selecionar todos</label>` : ""}
      </div>
      ${tbl(
        ["", "Profissional", "Ciclo / Empresa", "Prazo decisão", "Rodada", "Ações"],
        pendentes.map(a => {
          const nome = (a.prof && a.prof.nome) || a.prof_nome || (PES(a.profissional_id) || {}).nome || "Profissional";
          const cargo = (a.prof && a.prof.cargo) || a.prof_cargo || (PES(a.profissional_id) || {}).cargo || "—";
          const ciclo = (a.cycles && a.cycles.nome) || a.ciclo_nome || "Ciclo";
          const emp = (a.clients && a.clients.nome_fantasia) || a.cliente_nome || cliNome(a.cliente_id) || "—";
          const prazo = a.prazo_decisao ? fd(a.prazo_decisao) : "7 dias";
          const rodada = (a.reprovacoes_count || 0) + 1;
          return `<tr>
            <td><input type="checkbox" class="ap-chk" data-id="${esc(a.id)}" ${AP_STATE.selLote.has(a.id) ? "checked" : ""}></td>
            <td><b>${esc(nome)}</b><div class="xs muted">${esc(cargo)}</div></td>
            <td><div class="small b">${esc(ciclo)}</div><div class="xs muted">${esc(emp)}</div></td>
            <td class="small">${esc(prazo)}</td>
            <td><span class="pill ${rodada >= 3 ? "p-crit" : "p-mut"}">${rodada}ª rodada${rodada >= 3 ? " · Escalonado" : ""}</span></td>
            <td class="r nowrap"><div class="row nowrap" style="gap:6px;justify-content:flex-end">
              <button class="btn sm primary" data-act="ap-aprovar" data-id="${esc(a.id)}">${ico("check", 14)} Aprovar</button>
              <button class="btn sm danger" data-act="ap-reprovar-modal" data-id="${esc(a.id)}">Reprovar</button>
            </div></td>
          </tr>`;
        }),
        { empty: "Nenhum liderado aguardando aprovação no momento." }
      )}
    </div>`
  + (decididos.length ? `<div class="card">
      <div class="card-h"><h3>Histórico de decisões</h3></div>
      ${tbl(
        ["Profissional", "Ciclo", "Status", "Período de acesso", "Ações"],
        decididos.slice(0, 30).map(a => {
          const nome = (a.prof && a.prof.nome) || a.prof_nome || (PES(a.profissional_id) || {}).nome || "Profissional";
          const ciclo = (a.cycles && a.cycles.nome) || a.ciclo_nome || "Ciclo";
          const per = a.access_start && a.access_end ? `${fd(a.access_start)} → ${fd(a.access_end)}` : "—";
          const podeSolRev = ["liberado", "ativo"].includes(a.status) && !a.revogacao_solicitada_em;
          return `<tr>
            <td class="b">${esc(nome)}</td>
            <td class="small">${esc(ciclo)}</td>
            <td>${apStatusPill(a.status)}${a.revogacao_solicitada_em ? ' <span class="pill p-warn">Revogação solicitada</span>' : ""}</td>
            <td class="small">${esc(per)}</td>
            <td class="r">${podeSolRev ? `<button class="btn sm" data-act="ap-sol-revogar" data-id="${esc(a.id)}">Solicitar revogação</button>` : "—"}</td>
          </tr>`;
        })
      )}
    </div>` : "");
}

// =====================================================================
// TELA 2: PROFISSIONAL – PRIMEIRO ACESSO (#primeiro-acesso?t=...)
// =====================================================================
function apExtrairToken(){
  const h = location.hash || "";
  const m = h.match(/[?&]t=([a-f0-9]+)/i);
  if (m) return m[1];
  const u = new URLSearchParams(location.search);
  return u.get("t") || "";
}

async function apValidarTokenPrimeiroAcesso(){
  const tok = apExtrairToken();
  AP_STATE.paToken = tok;
  AP_STATE.paInfo = null;
  AP_STATE.paErro = null;
  if (!tok) { AP_STATE.paErro = { codigo: "TOKEN_INVALIDO", mensagem: "Link de acesso incompleto ou inválido." }; render(true); return; }
  try {
    const res = await apChamarEdge({ action: "validar_token", token: tok });
    AP_STATE.paInfo = res;
  } catch (e) {
    // Tenta ler detalhes estruturados se disponível
    AP_STATE.paErro = { codigo: /expirado/i.test(e.message) ? "TOKEN_EXPIRADO_PERIODO_VALIDO" : "ERRO", mensagem: e.message };
  }
  render(true);
}

function vPrimeiroAcesso(){
  const tok = apExtrairToken();
  if (tok && tok !== AP_STATE.paToken && !AP_STATE.paInfo && !AP_STATE.paErro) {
    setTimeout(() => apValidarTokenPrimeiroAcesso(), 20);
  }
  let inner = "";
  if (!tok) {
    inner = `<h2>Link de acesso inválido</h2><p class="small muted" style="margin:8px 0 16px">Use o link enviado no seu e-mail de liberação (E5) para realizar o primeiro acesso.</p><a class="btn primary" href="#painel">Ir para o login</a>`;
  } else if (!AP_STATE.paInfo && !AP_STATE.paErro) {
    inner = `<h2>Validando seu link…</h2><p class="small muted" style="margin-top:8px">Verificando validade do token de uso único (72h) e período de acesso.</p>`;
  } else if (AP_STATE.paErro) {
    const e = AP_STATE.paErro;
    const isExpToken = e.codigo === "TOKEN_EXPIRADO_PERIODO_VALIDO";
    inner = `<h2>${isExpToken ? "Link expirado" : "Acesso indisponível"}</h2>
      <p class="small muted" style="margin:8px 0 16px">${esc(e.mensagem)}</p>
      ${isExpToken ? `<button class="btn primary" data-act="ap-solicitar-novo-link">Solicitar novo link</button><p class="xs muted" style="margin-top:10px">Seu período de acesso continua válido. Você pode solicitar até 3 reenvios automáticos sem nova aprovação do gestor.</p>` : `<a class="btn" href="#painel">Voltar ao login</a>`}`;
  } else {
    const info = AP_STATE.paInfo;
    inner = `<span class="pill p-ok">Acesso aprovado pelo gestor</span>
      <h2 style="margin-top:10px">Bem-vindo(a), ${esc(info.nome || "Profissional")}</h2>
      <p class="small muted" style="margin:6px 0 16px">Ciclo: <b>${esc(info.ciclo)}</b> · ${esc(info.cliente)}<br>Seu acesso fica disponível até <b>${fd(info.access_end)}</b> (somente leitura).</p>
      <form id="apPrimeiroForm" class="stack" style="gap:12px">
        <div class="f"><label for="apPw1">Defina sua senha (mínimo 8 caracteres) *</label><input id="apPw1" type="password" minlength="8" required autocomplete="new-password"></div>
        <div class="f"><label for="apPw2">Confirme sua senha *</label><input id="apPw2" type="password" minlength="8" required autocomplete="new-password"></div>
        <label class="row nowrap" style="gap:8px;align-items:flex-start;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);cursor:pointer">
          <input id="apLgpd" type="checkbox" required style="margin-top:3px">
          <span class="xs"><b>Termo de Ciência (LGPD):</b> Declaro estar ciente de que os resultados desta avaliação são individuais, confidenciais, somente leitura e destinados exclusivamente ao meu desenvolvimento profissional, com acesso temporário até ${fd(info.access_end)}.</span>
        </label>
        <button class="btn primary" type="submit" style="width:100%;justify-content:center">${ico("check")} Ativar meu acesso</button>
      </form>`;
  }
  return `<div class="auth-wrap" style="min-height:100vh"><main class="auth-main" style="margin:auto;max-width:520px;width:100%;padding:24px"><div class="card" style="padding:28px">${inner}</div></main></div>`;
}

// =====================================================================
// TELA 3: PROFISSIONAL – HOME (#meu-acesso)
// =====================================================================
function apMeuAcessoObj(){
  if (AP_STATE.meuAcesso) return AP_STATE.meuAcesso;
  const lista = apListaAtual();
  const now = Date.now();
  return lista.find(a => ["liberado","ativo"].includes(a.status) && a.aprovado_em && (!a.access_end || new Date(a.access_end).getTime() >= now)) || null;
}

function vMeuAcessoHome(){
  const a = apMeuAcessoObj();
  if (!a) return vAcessoBloqueado();
  const fim = a.access_end ? fd(a.access_end) : "—";
  const incRes = a.incluir_resultados !== false;
  return head(
    "Portal do Profissional",
    "Olá, " + esc((S.tenant && S.tenant.consultor) || (a.prof && a.prof.nome) || "Profissional"),
    "Acesso individual e somente leitura aos seus dados de avaliação e desenvolvimento.",
    `<span class="pill p-warn">${ico("clock", 13)} Acesso válido até ${esc(fim)}</span>`
  )
  + `<div class="banner info" style="margin-bottom:16px"><span><b>Privacidade garantida:</b> Você visualiza exclusivamente seus próprios registros. Os resultados são agrupados por perspectiva sem identificação individual de avaliadores.</span></div>`
  + `<div class="grid ${incRes ? "g3" : "g2"}" style="gap:16px">
      <a class="card hov stack" href="#prof-auto" style="text-decoration:none;color:inherit;padding:22px;gap:8px">
        <span class="pill p-acc" style="width:max-content">${ico("form", 14)} Padrão</span>
        <h3 style="margin:0">Minha Autoavaliação</h3>
        <p class="small muted">Consulte suas próprias respostas, notas por competência e comentários registrados no ciclo.</p>
        <span class="small b" style="color:var(--accent);margin-top:auto">Abrir autoavaliação →</span>
      </a>
      <a class="card hov stack" href="#prof-pdi" style="text-decoration:none;color:inherit;padding:22px;gap:8px">
        <span class="pill p-v" style="width:max-content">${ico("target", 14)} Padrão</span>
        <h3 style="margin:0">Meu PDI</h3>
        <p class="small muted">Acompanhe seu Plano de Desenvolvimento Individual: ações, responsáveis, prazos e progresso.</p>
        <span class="small b" style="color:var(--accent);margin-top:auto">Abrir PDI →</span>
      </a>
      ${incRes ? `<a class="card hov stack" href="#prof-resultados" style="text-decoration:none;color:inherit;padding:22px;gap:8px">
        <span class="pill p-ok" style="width:max-content">${ico("chart", 14)} Liberado</span>
        <h3 style="margin:0">Meus Resultados</h3>
        <p class="small muted">Nota geral calibrada, radar por competência, comparativo anônimo por perspectiva, forças e prioridades.</p>
        <span class="small b" style="color:var(--ok);margin-top:auto">Ver resultados completos →</span>
      </a>` : ""}
    </div>`;
}

// =====================================================================
// TELA 4: PROFISSIONAL – AUTOAVALIAÇÃO, PDI E RESULTADOS
// =====================================================================
function apRegistrarVis(tipo){
  const a = apMeuAcessoObj();
  if (!a) return;
  if (SB && SB.ok) apChamarEdge({ action: "registrar_visualizacao", acesso_id: a.id, tipo }).catch(() => {});
  else apLogLocal(a.id, tipo, a.status, a.status, "profissional");
}

function vMinhaAuto(){
  const a = apMeuAcessoObj();
  if (!a) return vAcessoBloqueado();
  apRegistrarVis("visualizou_autoavaliacao");
  const cy = (S.ciclos || []).find(c => c.id === a.ciclo_id) || (S.ciclos || [])[0];
  const av = cy && cy.av && (cy.av[a.profissional_id] || Object.values(cy.av)[0]);
  const auto = (av && av.auto) || {};
  const linhas = SINAPSE.map(d => ({ dim: d.nome, nota: auto[d.id] != null ? auto[d.id] : null }));
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#prof-home">Meu acesso</a> / Minha Autoavaliação</div>`
    + head("Autoavaliação · Somente leitura", "Minha Autoavaliação", `Acesso válido até ${a.access_end ? fd(a.access_end) : "—"}.`, `<a class="btn" href="#prof-home">← Voltar</a>`)
    + `<div class="card">${tbl(["Dimensão / Competência", ">Minha nota (1 a 5)"], linhas.map(l => `<tr><td class="b">${esc(l.dim)}</td><td class="r num b">${l.nota != null ? f1(l.nota) : "—"}</td></tr>`), { empty: "Nenhuma resposta de autoavaliação registrada." })}</div>`;
}

function vMeuPdi(){
  const a = apMeuAcessoObj();
  if (!a) return vAcessoBloqueado();
  apRegistrarVis("visualizou_pdi");
  const pdis = (S.pdis || []).filter(p => !a.profissional_id || p.pessoa === a.profissional_id || p.employee_id === a.profissional_id);
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#prof-home">Meu acesso</a> / Meu PDI</div>`
    + head("PDI · Somente leitura", "Meu Plano de Desenvolvimento Individual", `Acesso válido até ${a.access_end ? fd(a.access_end) : "—"}.`, `<a class="btn" href="#prof-home">← Voltar</a>`)
    + (pdis.length ? pdis.map(p => `<div class="card" style="margin-bottom:12px">
        <div class="row between"><h3>${esc(p.objetivo || p.competencia || "Plano de desenvolvimento")}</h3><span class="pill ${p.concluido ? "p-ok" : "p-acc"}">${p.progresso || 0}%</span></div>
        <div class="xs muted" style="margin:4px 0 10px">Competência: ${esc(p.competencia || "—")} · Responsável: ${esc(p.responsavel || "—")} · Próxima revisão: ${p.revisao ? fd(p.revisao) : "—"}</div>
        <div class="bar"><i style="width:${p.progresso || 0}%;background:var(--accent)"></i></div>
        ${(p.acoes || []).length ? `<div style="margin-top:12px">${p.acoes.map(ac => `<div class="row between small" style="padding:8px 0;border-top:1px solid var(--line)"><div><b>${esc(ac.texto || ac.acao || "")}</b><div class="xs muted">Responsável: ${esc(ac.responsavel || "—")} · Prazo: ${ac.prazo ? fd(ac.prazo) : "—"}</div></div><span class="pill p-mut">${esc(ac.status || "Em andamento")}</span></div>`).join("")}</div>` : ""}
      </div>`).join("") : `<div class="card"><div class="empty">Nenhum PDI publicado para este ciclo ainda.</div></div>`);
}

function vMeuResultado(){
  const a = apMeuAcessoObj();
  if (!a) return vAcessoBloqueado();
  if (a.incluir_resultados === false) {
    return head("Meus Resultados", "Resultados completos não habilitados", "Neste ciclo o acesso liberado contempla apenas Autoavaliação e PDI.", `<a class="btn" href="#prof-home">← Voltar</a>`);
  }
  apRegistrarVis("visualizou_resultados");
  const cy = (S.ciclos || []).find(c => c.id === a.ciclo_id) || (S.ciclos || [])[0];
  const r = cy ? idsPessoa(cy, a.profissional_id) : null;
  const notaFinal = r ? (r.calib ? r.calib.nota : r.final) : null;
  const dims = SINAPSE.map(d => ({
    nome: d.nome,
    curto: d.nome.split(" ")[0],
    val: r && r.por ? (r.por[d.id] || 0) : 0,
    auto: cy && cy.av && cy.av[a.profissional_id] && cy.av[a.profissional_id].auto ? cy.av[a.profissional_id].auto[d.id] : null,
    gestor: cy && cy.av && cy.av[a.profissional_id] && cy.av[a.profissional_id].gestor ? cy.av[a.profissional_id].gestor[d.id] : null
  }));
  const fortes = [...dims].filter(d => d.val > 0).sort((x, y) => y.val - x.val).slice(0, 3);
  const prios = [...dims].filter(d => d.val > 0).sort((x, y) => x.val - y.val).slice(0, 3);

  // Comparativo anônimo por perspectiva (mín. 3 respondentes para Pares/Subordinados)
  const perspBrutas = [
    { tipo: "auto", label: "Autoavaliação", media: avg(dims.map(d => d.auto).filter(v => v != null)), n: 1 },
    { tipo: "gestor", label: "Gestor imediato", media: avg(dims.map(d => d.gestor).filter(v => v != null)), n: 1 }
  ].filter(p => !isNaN(p.media) && p.media > 0);
  const perspVisiveis = apAgruparPerspectivas(perspBrutas, (cy && cy.minRespondentes) || 3);

  return `<div class="crumbs" style="margin-bottom:8px"><a href="#prof-home">Meu acesso</a> / Meus Resultados</div>`
    + head("Resultados · Somente leitura", "Meus Resultados Consolidados", `Acesso válido até ${a.access_end ? fd(a.access_end) : "—"} · Notas calibradas · Anonimato preservado (mín. 3 respondentes por grupo).`, `<button class="btn" data-act="ap-baixar-pdf">${ico("doc")} Imprimir / PDF</button><a class="btn" href="#prof-home">← Voltar</a>`)
    + `<div class="grid g3" style="margin-bottom:16px">
        ${kpi("Nota geral calibrada", notaFinal != null ? f1(notaFinal) : "—", r && r.classe ? r.classe.n : "escala 1 a 5", "chart", "ok")}
        ${kpi("Perspectivas visíveis", perspVisiveis.length, "grupos com anonimato garantido", "users")}
        ${kpi("Acesso disponível até", a.access_end ? fd(a.access_end) : "—", "somente leitura", "clock", "warn")}
      </div>`
    + `<div class="grid g2" style="margin-bottom:16px">
        <div class="card"><h3>Radar por competência</h3>${dims.some(d => d.val > 0) ? chartRadar(dims.map(d => d.curto), [{ vals: dims.map(d => d.val), c: "var(--accent)", name: "Resultado calibrado" }], { max: 5 }) : '<p class="small muted">Sem notas registradas neste ciclo.</p>'}</div>
        <div class="card"><h3>Comparativo por perspectiva</h3>
          ${perspVisiveis.length ? perspVisiveis.map(p => `<div style="padding:10px 0;border-top:1px solid var(--line)"><div class="row between small"><b>${esc(p.label)}</b><span class="num b">${f1(p.media)} / 5,0</span></div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, p.media / 5 * 100)}%;background:var(--accent)"></i></div></div>`).join("") : '<p class="small muted">Aguardando consolidação de perspectivas.</p>'}
          <p class="xs muted" style="margin-top:12px">Grupos com menos de 3 respondentes são ocultados ou agrupados em "Outros" para preservar o sigilo.</p>
        </div>
      </div>`
    + `<div class="grid g2">
        <div class="card"><h3>Principais forças</h3>${fortes.map(f => `<div class="stripe ok" style="margin:8px 0"><div class="row between small"><b>${esc(f.nome)}</b><b class="num">${f1(f.val)}</b></div></div>`).join("") || '<p class="small muted">—</p>'}</div>
        <div class="card"><h3>Prioridades de desenvolvimento</h3>${prios.map(f => `<div class="stripe warn" style="margin:8px 0"><div class="row between small"><b>${esc(f.nome)}</b><b class="num">${f1(f.val)}</b></div></div>`).join("") || '<p class="small muted">—</p>'}</div>
      </div>`;
}

// =====================================================================
// TELA 5: RH / CONSULTOR – GESTÃO DE ACESSOS (#gestao-acessos)
// =====================================================================
function vGestaoAcessos(){
  if (SB && SB.ok && AP_STATE.acessos === null && !AP_STATE.carregando) {
    apCarregarRemoto().then(() => render(true));
  }
  const cid = S.clienteSel || "";
  const ciclosDisp = cid ? fc(S.ciclos || []) : (S.ciclos || []);
  if (AP_STATE.cicloSel && !ciclosDisp.some(cy => cy.id === AP_STATE.cicloSel)) {
    AP_STATE.cicloSel = "";
  }
  const lista = apListaAtual().filter(a => {
    if (!apPertenceCliente(a, cid)) return false;
    if (AP_STATE.cicloSel && a.ciclo_id !== AP_STATE.cicloSel) return false;
    if (AP_STATE.stSel && a.status !== AP_STATE.stSel) return false;
    return true;
  });
  const c = st => lista.filter(a => a.status === st).length;

  return head(
    "Gestão de Acessos do Profissional",
    "Controle de aprovações, liberações e auditoria",
    "Fluxo obrigatório: Ciclo calibrado → Pendente de aprovação (E1 ao gestor) → Aprovação do gestor → Token 72h + E5 → Primeiro acesso + LGPD → Expiração automática.",
    `<button class="btn primary" data-act="ap-fechar-ciclo-modal">${ico("send")} Enviar ciclo calibrado p/ aprovação</button><a class="btn" href="#aprovacoes">${ico("check")} Painel do gestor</a>`
  )
  + `<div class="card" style="margin-bottom:16px;padding:12px 16px"><div class="row between" style="gap:10px;flex-wrap:wrap">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <select id="apFiltroCiclo" style="width:auto"><option value="">Todos os ciclos</option>${ciclosDisp.map(cy => `<option value="${cy.id}" ${AP_STATE.cicloSel === cy.id ? "selected" : ""}>${esc(cy.nome)}</option>`).join("")}</select>
        <select id="apFiltroSt" style="width:auto"><option value="">Todos os status</option>${Object.entries(AP_STATUS).map(([k, [l]]) => `<option value="${k}" ${AP_STATE.stSel === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
      </div>
      <button class="btn sm" data-act="ap-recarregar">Atualizar</button>
    </div></div>`
  + `<div class="grid g4" style="margin-bottom:16px">
      ${kpi("Aguardando gestor", c("aguardando_gestor"), "E1 enviado; sem acesso", "clock", c("aguardando_gestor") ? "warn" : "")}
      ${kpi("Rejeitados", c("rejeitado"), "pendência p/ RH tratar", "alert", c("rejeitado") ? "crit" : "")}
      ${kpi("Liberados / Ativos", c("liberado") + c("ativo"), "com acesso vigente", "check", "ok")}
      ${kpi("Expirados / Revogados", c("expirado") + c("expirado_sem_uso") + c("revogado"), "encerrados", "lock")}
    </div>`
  + `<div class="card">
      ${tbl(
        ["Profissional", "Gestor", "Ciclo", "Status", "Período", "Ações"],
        lista.map(a => {
          const prof = (a.prof && a.prof.nome) || a.prof_nome || (PES(a.profissional_id) || {}).nome || "Profissional";
          const gest = (a.gestor && a.gestor.nome) || a.gestor_nome || (PES(a.gestor_id) || {}).nome || "—";
          const ciclo = (a.cycles && a.cycles.nome) || a.ciclo_nome || "Ciclo";
          const per = a.access_start && a.access_end ? `${fd(a.access_start)} → ${fd(a.access_end)}` : (a.prazo_decisao ? `Decidir até ${fd(a.prazo_decisao)}` : "—");
          const btns = [];
          if (a.status === "rejeitado") btns.push(`<button class="btn sm primary" data-act="ap-devolver-modal" data-id="${esc(a.id)}">Devolver ao gestor</button>`);
          if (["liberado", "ativo"].includes(a.status)) btns.push(`<button class="btn sm" data-act="ap-reenviar-e5" data-id="${esc(a.id)}">Reenviar E5</button>`);
          if (["liberado", "ativo", "expirado", "expirado_sem_uso"].includes(a.status) && (a.prorrogacoes_count || 0) < 1) btns.push(`<button class="btn sm" data-act="ap-prorrogar-modal" data-id="${esc(a.id)}">Prorrogar</button>`);
          if (["liberado", "ativo"].includes(a.status)) btns.push(`<button class="btn sm danger" data-act="ap-revogar-modal" data-id="${esc(a.id)}">Revogar</button>`);
          btns.push(`<button class="btn sm ghost" data-act="ap-auditoria" data-id="${esc(a.id)}" title="Ver log imutável">${ico("clock", 14)}</button>`);
          return `<tr>
            <td><b>${esc(prof)}</b>${a.reprovacoes_count ? `<div class="xs" style="color:var(--crit)">${a.reprovacoes_count} reprovação(ões)${a.escalonado_em ? " · Escalonado" : ""}</div>` : ""}</td>
            <td class="small">${esc(gest)}</td>
            <td class="small">${esc(ciclo)}</td>
            <td>${apStatusPill(a.status)}${a.revogacao_solicitada_em ? '<div class="xs" style="color:var(--warn)">Gestor pediu revogação</div>' : ""}</td>
            <td class="small">${esc(per)}</td>
            <td class="r"><div class="row" style="justify-content:flex-end;gap:4px;flex-wrap:wrap">${btns.join("")}</div></td>
          </tr>`;
        }),
        { empty: "Nenhum registro de acesso ainda. Calibre um ciclo e clique em “Enviar ciclo calibrado p/ aprovação”." }
      )}
    </div>`;
}

// =====================================================================
// TELA 6: ACESSO EXPIRADO OU BLOQUEADO (#acesso-bloqueado)
// =====================================================================
function vAcessoBloqueado(){
  const msg = AP_STATE.bloqueioMsg || "Seu período de acesso expirou";
  return `<div class="card" style="max-width:560px;margin:48px auto;padding:32px;text-align:center">
    <div style="display:grid;place-items:center;margin-bottom:14px"><span class="grid h-14 w-14 place-items-center rounded-full bg-error-50 text-error-600 dark:bg-error-500/15">${ico("lock", 26)}</span></div>
    <h2>${esc(msg)}</h2>
    <p class="small muted" style="margin:10px 0 20px">O acesso aos resultados é temporário e exige aprovação do gestor imediato dentro do período vigente. Caso precise de reabertura ou suporte, entre em contato com o RH da sua empresa.</p>
    <button class="btn" data-act="sair">Sair da conta</button>
  </div>`;
}

// =====================================================================
// MODAIS E AÇÕES
// =====================================================================
function apAbrirModalReprovar(acessoId){
  modal(`<div class="row between"><h2>Reprovar liberação de acesso</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
    <p class="small muted" style="margin:6px 0 14px">Ao reprovar, o profissional <b>não</b> receberá e-mail e <b>não</b> verá esta justificativa. O RH e o Consultor serão notificados (E4) para tratar o caso com você.</p>
    <form id="apReprovarForm" data-id="${esc(acessoId)}" class="stack" style="gap:12px">
      <div class="f"><label for="apMot">Motivo padronizado *</label>
        <select id="apMot" required><option value="">Selecione um motivo…</option>${AP_MOTIVOS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select>
      </div>
      <div class="f"><label for="apJus">Justificativa obrigatória (mínimo 30 caracteres) *</label>
        <textarea id="apJus" rows="4" minlength="30" required placeholder="Descreva o contexto para que o RH possa alinhar com você…"></textarea>
        <div id="apJusCount" class="xs muted" style="margin-top:4px">0 / 30 caracteres</div>
      </div>
      <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button id="apRepBtn" type="submit" class="btn danger" disabled>Confirmar reprovação</button></div>
    </form>`);
}

function apAbrirModalFecharCiclo(){
  const ciclosCli = S.clienteSel ? fc(S.ciclos || []) : (S.ciclos || []);
  const ciclos = ciclosCli.length ? ciclosCli : (S.ciclos || []);
  modal(`<div class="row between"><h2>Enviar ciclo calibrado para aprovação</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
    <p class="small muted" style="margin:6px 0 14px">Esta ação cria os registros em <code>aguardando_gestor</code> (apenas para quem respondeu) e envia o e-mail <b>E1</b> aos gestores imediatos. Nenhum profissional recebe acesso antes da aprovação.</p>
    <form id="apFecharCicloForm" class="stack" style="gap:12px">
      <div class="f"><label for="apCicloId">Ciclo calibrado / encerrado *</label>
        <select id="apCicloId" required><option value="">Selecione o ciclo…</option>${ciclos.map(c => `<option value="${c.id}">${esc(c.nome)} (${esc(cliNome(c.cliente))} · ${esc(c.status)})</option>`).join("")}</select>
      </div>
      <div class="grid g2">
        <div class="f"><label for="apDias">Período de acesso do profissional (1 a 90 dias)</label><input id="apDias" type="number" min="1" max="90" value="30" required></div>
        <div class="f"><label for="apIncRes">Conteúdo liberado</label><select id="apIncRes"><option value="1">Autoavaliação + PDI + Resultados completos</option><option value="0">Somente Autoavaliação + PDI</option></select></div>
      </div>
      <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">${ico("send")} Criar pendências e notificar gestores (E1)</button></div>
    </form>`);
}

async function apDecidir(acessoId, decisao, motivo, justificativa){
  if (SB && SB.ok) {
    await apChamarEdge({ action: "decidir", acesso_id: acessoId, decisao, motivo, justificativa });
    await apCarregarRemoto();
    return;
  }
  apEnsureLocal();
  const a = S.acessosResultado.find(x => x.id === acessoId);
  if (!a || a.status !== "aguardando_gestor") throw new Error("Status inválido para decisão");
  if (decisao === "aprovar") {
    a.status = "liberado";
    a.aprovado_por = S.tenant.consultor || "Gestor";
    a.aprovado_em = new Date().toISOString();
    a.access_start = a.aprovado_em;
    a.access_end = new Date(Date.now() + (a.dias_acesso || 30) * 86400_000).toISOString();
    a.token_expira_em = new Date(Date.now() + 72 * 3600_000).toISOString();
    apLogLocal(a.id, "aprovado", "aguardando_gestor", "aprovado", "gestor");
    apLogLocal(a.id, "token_gerado", "aprovado", "liberado", "sistema");
    apLogLocal(a.id, "email_enviado", "liberado", "liberado", "sistema", null, null, { template: "E5" });
  } else {
    if (!motivo || !justificativa || justificativa.trim().length < 30) throw new Error("Motivo e justificativa (mín. 30 caracteres) são obrigatórios");
    a.status = "rejeitado";
    a.motivo_rejeicao = motivo;
    a.justificativa_rejeicao = justificativa.trim();
    a.reprovacoes_count = (a.reprovacoes_count || 0) + 1;
    if (a.reprovacoes_count >= 3) a.escalonado_em = new Date().toISOString();
    apLogLocal(a.id, "rejeitado", "aguardando_gestor", "rejeitado", "gestor", motivo, justificativa.trim(), { rodada: a.reprovacoes_count });
  }
  save();
}

Object.assign(HANDLERS, {
  "ap-recarregar": async () => { await apCarregarRemoto(); render(true); toast("Acessos atualizados", "ok"); },
  "ap-fechar-ciclo-modal": () => apAbrirModalFecharCiclo(),
  "ap-aprovar": async el => {
    try {
      el.disabled = true;
      await apDecidir(el.dataset.id, "aprovar");
      AP_STATE.selLote.delete(el.dataset.id);
      toast("Aprovado! Token de 72h gerado e e-mail E5 enviado ao profissional.", "ok");
      render(true);
    } catch (e) { toast(e.message || "Erro ao aprovar"); el.disabled = false; }
  },
  "ap-aprovar-lote": async () => {
    const ids = [...AP_STATE.selLote];
    if (!ids.length) return;
    let ok = 0;
    for (const id of ids) {
      try { await apDecidir(id, "aprovar"); AP_STATE.selLote.delete(id); ok++; } catch (_) {}
    }
    toast(`${ok} acesso(s) aprovado(s) e e-mail E5 enviado.`, "ok");
    render(true);
  },
  "ap-reprovar-modal": el => apAbrirModalReprovar(el.dataset.id),
  "ap-devolver-modal": el => {
    const id = el.dataset.id;
    modal(`<div class="row between"><h2>Devolver caso ao gestor</h2><button class="btn icon ghost" data-act="close">✕</button></div>
      <form id="apDevolverForm" data-id="${esc(id)}" class="stack" style="gap:12px;margin-top:10px">
        <div class="f"><label for="apDevJus">Motivo da devolução (mín. 10 caracteres) *</label><textarea id="apDevJus" rows="3" minlength="10" required placeholder="Ex.: Feedback alinhado com o gestor e calibragem revisada."></textarea></div>
        <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Devolver para aprovação</button></div>
      </form>`);
  },
  "ap-prorrogar-modal": el => {
    const id = el.dataset.id;
    modal(`<div class="row between"><h2>Prorrogar período de acesso</h2><button class="btn icon ghost" data-act="close">✕</button></div>
      <p class="small muted" style="margin:6px 0 12px">Limite: máximo de 1 prorrogação registrada por ciclo. Justificativa obrigatória.</p>
      <form id="apProrrogarForm" data-id="${esc(id)}" class="stack" style="gap:12px">
        <div class="f"><label for="apProrDias">Dias adicionais (1 a 90) *</label><input id="apProrDias" type="number" min="1" max="90" value="15" required></div>
        <div class="f"><label for="apProrJus">Justificativa obrigatória (mín. 15 caracteres) *</label><textarea id="apProrJus" rows="3" minlength="15" required></textarea></div>
        <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Confirmar prorrogação</button></div>
      </form>`);
  },
  "ap-revogar-modal": el => {
    const id = el.dataset.id;
    modal(`<div class="row between"><h2>Revogar acesso imediatamente</h2><button class="btn icon ghost" data-act="close">✕</button></div>
      <p class="small muted" style="margin:6px 0 12px">Encerra sessões ativas imediatamente, bloqueia login e envia notificação E7.</p>
      <form id="apRevogarForm" data-id="${esc(id)}" class="stack" style="gap:12px">
        <div class="f"><label for="apRevMot">Motivo da revogação (mín. 10 caracteres) *</label><textarea id="apRevMot" rows="3" minlength="10" required></textarea></div>
        <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn danger">Revogar acesso</button></div>
      </form>`);
  },
  "ap-sol-revogar": el => {
    const id = el.dataset.id;
    modal(`<div class="row between"><h2>Solicitar revogação ao RH</h2><button class="btn icon ghost" data-act="close">✕</button></div>
      <p class="small muted" style="margin:6px 0 12px">Após a liberação, o gestor não reprova diretamente — esta solicitação notifica o RH/Consultor para revogar.</p>
      <form id="apSolRevForm" data-id="${esc(id)}" class="stack" style="gap:12px">
        <div class="f"><label for="apSolRevMot">Justificativa (mín. 15 caracteres) *</label><textarea id="apSolRevMot" rows="3" minlength="15" required></textarea></div>
        <div class="row between"><button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn danger">Enviar solicitação</button></div>
      </form>`);
  },
  "ap-reenviar-e5": async el => {
    try {
      if (SB && SB.ok) await apChamarEdge({ action: "reenviar_e5", acesso_id: el.dataset.id });
      else apLogLocal(el.dataset.id, "token_reenviado", "liberado", "liberado", "rh");
      toast("Novo link (72h) gerado e e-mail E5 reenviado!", "ok");
    } catch (e) { toast(e.message || "Erro ao reenviar"); }
  },
  "ap-solicitar-novo-link": async () => {
    try {
      await apChamarEdge({ action: "solicitar_novo_link", token: AP_STATE.paToken });
      toast("Novo link válido por 72h enviado para o seu e-mail!", "ok");
    } catch (e) { toast(e.message || "Não foi possível reenviar"); }
  },
  "ap-baixar-pdf": () => { apRegistrarVis("baixou_pdf"); window.print(); },
  "ap-auditoria": async el => {
    const id = el.dataset.id;
    let logs = [];
    if (SB && SB.ok) {
      const { data } = await SB.client.from("acessos_resultado_log").select("*").eq("acesso_id", id).order("criado_em", { ascending: false });
      logs = data || [];
    } else {
      apEnsureLocal();
      logs = S.acessosResultadoLog.filter(l => l.acesso_id === id);
    }
    modal(`<div class="row between"><h2>Auditoria imutável do acesso</h2><button class="btn icon ghost" data-act="close">✕</button></div>
      <p class="xs muted" style="margin:6px 0 12px">Registro em <code>acessos_resultado_log</code> protegido contra alteração e exclusão.</p>
      ${tbl(["Data/Hora", "Evento", "Papel", "Transição", "Detalhes"], logs.map(l => `<tr>
        <td class="xs">${new Date(l.criado_em).toLocaleString("pt-BR")}</td>
        <td><span class="pill p-acc">${esc(l.evento)}</span></td>
        <td class="xs">${esc(l.ator_papel || "sistema")}</td>
        <td class="xs">${l.status_anterior || "—"} → <b>${l.status_novo || "—"}</b></td>
        <td class="xs">${esc(l.motivo_codigo || "")}${l.justificativa ? " · " + esc(l.justificativa) : ""}</td>
      </tr>`), { empty: "Nenhum evento registrado ainda." })}`, true);
  }
});

// Validação ao vivo da reprovação (motivo + >= 30 caracteres)
document.addEventListener("input", ev => {
  const t = ev.target; if (!t) return;
  if (t.id === "apJus") {
    const len = t.value.trim().length;
    const c = $("#apJusCount"), b = $("#apRepBtn"), m = $("#apMot");
    if (c) c.textContent = `${len} / 30 caracteres`;
    if (b) b.disabled = !(m && m.value && len >= 30);
  }
});
document.addEventListener("change", ev => {
  const t = ev.target; if (!t) return;
  if (t.id === "apMot") {
    const j = $("#apJus"), b = $("#apRepBtn");
    if (b) b.disabled = !(t.value && j && j.value.trim().length >= 30);
  }
  if (t.id === "apFiltroCiclo") { AP_STATE.cicloSel = t.value; render(true); }
  if (t.id === "apFiltroSt") { AP_STATE.stSel = t.value; render(true); }
  if (t.id === "apSelAll") {
    const pends = apListaAtual().filter(a => a.status === "aguardando_gestor");
    if (t.checked) pends.forEach(p => AP_STATE.selLote.add(p.id));
    else AP_STATE.selLote.clear();
    render(true);
  }
  if (t.classList && t.classList.contains("ap-chk")) {
    if (t.checked) AP_STATE.selLote.add(t.dataset.id);
    else AP_STATE.selLote.delete(t.dataset.id);
    render(true);
  }
});

document.addEventListener("submit", async ev => {
  const f = ev.target; if (!f || !f.id) return;
  if (f.id === "apReprovarForm") {
    ev.preventDefault();
    const mot = ($("#apMot") || {}).value || "";
    const jus = (($("#apJus") || {}).value || "").trim();
    if (!mot || jus.length < 30) { toast("Selecione o motivo e escreva ao menos 30 caracteres."); return; }
    try {
      await apDecidir(f.dataset.id, "reprovar", mot, jus);
      closeModal();
      toast("Reprovação registrada. RH e Consultor notificados (E4); profissional não foi avisado.", "ok");
      render(true);
    } catch (e) { toast(e.message || "Erro ao reprovar"); }
  }
  if (f.id === "apFecharCicloForm") {
    ev.preventDefault();
    const cid = ($("#apCicloId") || {}).value;
    const dias = +($("#apDias") || {}).value || 30;
    const incRes = ($("#apIncRes") || {}).value !== "0";
    if (!cid) return;
    try {
      if (SB && SB.ok) {
        const res = await apChamarEdge({ action: "fechar_ciclo_e_notificar_gestores", ciclo_id: cid });
        await apCarregarRemoto();
        closeModal();
        toast(`${res.criados || 0} acesso(s) em aguardando_gestor e ${res.gestores_notificados || 0} gestor(es) notificado(s) via E1.`, "ok");
      } else {
        apEnsureLocal();
        const cy = (S.ciclos || []).find(x => x.id === cid);
        if (!cy) throw new Error("Ciclo não encontrado");
        let n = 0;
        (cy.participantes || []).forEach(pid => {
          const av = cy.av && cy.av[pid];
          const pes = PES(pid);
          if (!av || !av.auto || !pes || !pes.gestor) return; // RN01 + gestor obrigatório
          if (S.acessosResultado.some(x => x.ciclo_id === cid && x.profissional_id === pid)) return;
          const ar = {
            id: uid("ar"), cliente_id: cy.cliente, ciclo_id: cid, ciclo_nome: cy.nome, cliente_nome: cliNome(cy.cliente),
            profissional_id: pid, prof_nome: pes.nome, prof_cargo: pes.cargo,
            gestor_id: pes.gestor, gestor_nome: pesNome(pes.gestor),
            status: "aguardando_gestor", dias_acesso: dias, incluir_resultados: incRes,
            prazo_decisao: new Date(Date.now() + 7 * 86400_000).toISOString(),
            reprovacoes_count: 0, prorrogacoes_count: 0, criado_em: new Date().toISOString()
          };
          S.acessosResultado.unshift(ar);
          apLogLocal(ar.id, "criado", null, "aguardando_gestor", "rh");
          apLogLocal(ar.id, "notificado_gestor", "aguardando_gestor", "aguardando_gestor", "sistema", null, null, { template: "E1" });
          n++;
        });
        save(); closeModal();
        toast(`${n} pendência(s) criada(s) em aguardando_gestor. Gestores notificados (E1).`, "ok");
      }
      render(true);
    } catch (e) { toast(e.message || "Erro ao enviar ciclo para aprovação"); }
  }
  if (f.id === "apDevolverForm") {
    ev.preventDefault();
    const jus = (($("#apDevJus") || {}).value || "").trim();
    try {
      if (SB && SB.ok) { await apChamarEdge({ action: "devolver_gestor", acesso_id: f.dataset.id, justificativa: jus }); await apCarregarRemoto(); }
      else { const a = S.acessosResultado.find(x => x.id === f.dataset.id); if (a) { a.status = "aguardando_gestor"; apLogLocal(a.id, "devolvido_ao_gestor", "rejeitado", "aguardando_gestor", "rh", "reavaliacao", jus); save(); } }
      closeModal(); toast("Caso devolvido ao gestor para nova decisão.", "ok"); render(true);
    } catch (e) { toast(e.message || "Erro ao devolver"); }
  }
  if (f.id === "apProrrogarForm") {
    ev.preventDefault();
    const dias = +($("#apProrDias") || {}).value || 15;
    const jus = (($("#apProrJus") || {}).value || "").trim();
    try {
      if (SB && SB.ok) { await apChamarEdge({ action: "prorrogar", acesso_id: f.dataset.id, dias, justificativa: jus, reenviar_email: true }); await apCarregarRemoto(); }
      else {
        const a = S.acessosResultado.find(x => x.id === f.dataset.id);
        if (a) {
          if ((a.prorrogacoes_count || 0) >= 1) throw new Error("Máximo de 1 prorrogação por ciclo");
          const ant = a.status;
          a.prorrogacoes_count = (a.prorrogacoes_count || 0) + 1;
          a.access_end = new Date(Math.max(Date.now(), new Date(a.access_end || 0).getTime()) + dias * 86400_000).toISOString();
          if (["expirado", "expirado_sem_uso"].includes(a.status)) a.status = "liberado";
          apLogLocal(a.id, "prorrogado", ant, a.status, "rh", "prorrogacao", jus, { dias });
          save();
        }
      }
      closeModal(); toast("Acesso prorrogado e registrado no log imutável.", "ok"); render(true);
    } catch (e) { toast(e.message || "Erro ao prorrogar"); }
  }
  if (f.id === "apRevogarForm") {
    ev.preventDefault();
    const mot = (($("#apRevMot") || {}).value || "").trim();
    try {
      if (SB && SB.ok) { await apChamarEdge({ action: "revogar", acesso_id: f.dataset.id, motivo: mot }); await apCarregarRemoto(); }
      else { const a = S.acessosResultado.find(x => x.id === f.dataset.id); if (a) { const ant = a.status; a.status = "revogado"; apLogLocal(a.id, "revogado", ant, "revogado", "rh", "revogacao", mot); save(); } }
      closeModal(); toast("Acesso revogado, sessões encerradas e E7 enviado.", "ok"); render(true);
    } catch (e) { toast(e.message || "Erro ao revogar"); }
  }
  if (f.id === "apSolRevForm") {
    ev.preventDefault();
    const mot = (($("#apSolRevMot") || {}).value || "").trim();
    try {
      if (SB && SB.ok) {
        const { error } = await SB.client.rpc("solicitar_revogacao_acesso", { p_acesso: f.dataset.id, p_motivo: mot });
        if (error) throw error;
        await apCarregarRemoto();
      } else {
        const a = S.acessosResultado.find(x => x.id === f.dataset.id);
        if (a) { a.revogacao_solicitada_em = new Date().toISOString(); a.revogacao_motivo = mot; apLogLocal(a.id, "revogacao_solicitada", a.status, a.status, "gestor", "solicitacao_revogacao", mot); save(); }
      }
      closeModal(); toast("Solicitação de revogação enviada ao RH.", "ok"); render(true);
    } catch (e) { toast(e.message || "Erro ao solicitar revogação"); }
  }
  if (f.id === "apPrimeiroForm") {
    ev.preventDefault();
    const p1 = ($("#apPw1") || {}).value || "", p2 = ($("#apPw2") || {}).value || "";
    const lgpd = !!($("#apLgpd") && $("#apLgpd").checked);
    if (p1.length < 8) { toast("A senha deve ter no mínimo 8 caracteres."); return; }
    if (p1 !== p2) { toast("As senhas não conferem."); return; }
    if (!lgpd) { toast("Aceite o termo LGPD para continuar."); return; }
    try {
      const res = await apChamarEdge({ action: "primeiro_acesso", token: AP_STATE.paToken, senha: p1, termo_aceito: true });
      if (SB && SB.client && res.email) {
        const { data, error } = await SB.client.auth.signInWithPassword({ email: res.email, password: p1 });
        if (!error && data && data.session) await sbOnLogin(data.session);
      }
      toast("Acesso ativado com sucesso!", "ok");
      go("prof-home");
    } catch (e) { toast(e.message || "Erro ao ativar acesso"); }
  }
});

// Registro de rotas e guias
Object.assign(ROUTES, {
  aprovacoes: vAprovacoesGestor,
  "gestao-acessos": vGestaoAcessos,
  "primeiro-acesso": vPrimeiroAcesso,
  "prof-home": vMeuAcessoHome,
  "prof-auto": vMinhaAuto,
  "prof-pdi": vMeuPdi,
  "prof-resultados": vMeuResultado,
  "acesso-bloqueado": vAcessoBloqueado
});
if (typeof ALIAS === "object") {
  ALIAS["primeiro-acesso"] = "prof-home";
}
if (typeof GUIAS !== "undefined") {
  Object.assign(GUIAS, {
    aprovacoes: { t: "Painel de aprovações do gestor", o: "Liderados que concluíram a avaliação calibrada e aguardam sua decisão para liberar o acesso.", c: "Aprove individualmente ou em lote, ou reprove informando motivo padronizado e justificativa (mín. 30 caracteres).", obj: "Garantir que nenhum resultado seja liberado sem validação do gestor imediato." },
    "gestao-acessos": { t: "Gestão de acessos do profissional", o: "Controle completo de status, prazos, reenvios de E5, prorrogações, revogações e auditoria imutável.", c: "Envie ciclos calibrados para aprovação dos gestores, trate reprovações e acompanhe cada evento no log.", obj: "Rastreabilidade total e conformidade LGPD na devolução dos resultados." }
  });
}
