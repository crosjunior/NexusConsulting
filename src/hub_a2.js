
/* ================= PAINEL ================= */
function vPainel(){
  const ativos = S.clientes.filter(c=>c.status==="Ativo"), pl = pipeline(), A = alertas();
  const venc = n => S.contratos.filter(c=>c.status==="Assinado"&&dias(c.fim)>=0&&dias(c.fim)<=n).length;
  const risco = S.projetos.filter(p=>p.risco==="Alto"||(p.fase!=="Encerrado"&&dias(p.prazo)<0)).length;
  const hFat = sum(S.horas.filter(h=>h.faturavel&&dias(h.data)>=-30),h=>h.horas), util = hFat/(22*6)*100;
  const atraso = sum(S.contratos, c=>sum(c.parcelas.filter(p=>p.status==="Atrasado"),p=>p.valor));
  const hoje = S.agenda.filter(a=>a.data===iso(HOJE)).sort((a,b)=>a.hora.localeCompare(b.hora));
  const meses = []; for (let i=-5;i<=2;i++){ const d = new Date(HOJE); d.setDate(1); d.setMonth(d.getMonth()+i); const k = iso(d).slice(0,7);
    meses.push({l:d.toLocaleDateString("pt-BR",{month:"short"}).replace(".",""), v:Math.round(sum(S.contratos.flatMap(c=>c.parcelas).filter(p=>p.data.slice(0,7)===k),p=>p.valor)/1000), dim:i>0}); }
  const nome = S.tenant.consultor.split(" ")[0];
  return `<section class="hero" style="margin-bottom:16px"><canvas id="heroCv" aria-hidden="true"></canvas>
    <div class="eyebrow">${new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"})}</div>
    <h1>Olá, ${esc(nome)}. ${A.filter(a=>a.t==="crit").length ? `Há ${A.filter(a=>a.t==="crit").length} pontos críticos na carteira hoje.` : "Sua carteira está sob controle hoje."}</h1>
    <p>${ativos.length} clientes ativos, ${S.projetos.filter(p=>p.fase!=="Encerrado").length} projetos em andamento e ${S.ciclos.filter(c=>c.status!=="Encerrado").length} ciclos de avaliação abertos.</p>
    <div class="row"><a class="btn primary" href="#crm">${ico("funnel")} Abrir funil</a><a class="btn" style="background:transparent;color:#fff;border-color:#3a4560" href="#diagnosticos">${ico("pulse")} Diagnósticos</a></div></section>
  <div class="grid g4" style="margin-bottom:14px">
    ${kpi("Clientes ativos", `<span data-count="${ativos.length}">${ativos.length}</span>`, `${S.clientes.filter(c=>c.status==="Prospect").length} prospects na carteira`, "building")}
    ${kpi("Receita recorrente (MRR)", brlK(mrr()), `Pipeline ponderado ${brlK(pl.pond)}`, "money","g")}
    ${kpi("Contratos a vencer", `${venc(30)} · ${venc(60)} · ${venc(90)}`, "em 30 · 60 · 90 dias", "file", venc(30)?"crit":"warn")}
    ${kpi("Projetos em risco", risco, `Utilização de horas ${pct(util)} · ${brlK(atraso)} em atraso`, "alert", risco?"crit":"ok")}
  </div>
  <div class="grid" style="grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);margin-bottom:14px" id="dashGrid">
    <div class="card"><div class="card-h"><h3>Alertas e pendências</h3><span class="pill p-mut num">${A.length}</span></div>
      <div>${A.slice(0,8).map(a=>`<div class="alert"><span class="ai" style="background:var(--${a.t==="acc"?"accent":a.t}-soft);color:var(--${a.t==="acc"?"accent":a.t})">${ico(a.i)}</span><div style="flex:1;min-width:0"><div class="small b">${esc(a.m)}</div><div class="row" style="margin-top:4px"><a class="xs" href="#${a.r}">Abrir</a>${a.act==="renovar"?`<button class="btn sm ghost" data-act="renovar" data-id="${a.id}" style="padding:1px 8px">Gerar renovação</button>`:""}</div></div></div>`).join("") || '<p class="muted small">Nenhum alerta.</p>'}</div></div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Agenda de hoje</h3><a class="small b" href="#agenda">Ver agenda</a></div>
        ${hoje.map(a=>`<div class="row nowrap" style="padding:7px 0;border-top:1px solid var(--line)"><span class="b num" style="width:46px">${a.hora}</span><div style="min-width:0"><div class="small b">${esc(a.titulo)}</div><div class="xs muted">${esc(cliNome(a.cliente))} · ${esc(a.local)}</div></div><span class="tag" style="margin-left:auto">${esc(a.tipo)}</span></div>`).join("") || '<p class="muted small">Sem compromissos hoje.</p>'}</div>
      <div class="card"><div class="card-h"><h3>Faturamento (R$ mil)</h3><span class="xs muted">barras claras: previsto</span></div>${chartCols(meses,{h:170,aria:"Faturamento mensal"})}</div>
    </div>
  </div>
  <div class="card"><div class="card-h"><div><h3>Cockpit da carteira</h3><p class="small muted">Saúde combina contratos, inadimplência, tarefas atrasadas, NPS e engajamento.</p></div><a class="btn sm" href="#clientes">Todos os clientes</a></div>
    <div class="grid g5">${S.clientes.map(c=>{ const h = saudeCliente(c); return `<a class="card flat hov" href="#cliente-${c.id}" style="text-decoration:none;color:inherit;padding:14px"><div class="row nowrap">${monoCli(c,"width:38px;height:38px;font-size:14px")}<div style="min-width:0"><div class="b small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.fantasia)}</div><div class="xs muted">${esc(c.segmento)}</div></div></div><div class="row between" style="margin-top:10px"><span class="row small b nowrap" style="color:${h.cor}"><span class="sem" style="background:${h.cor};color:${h.cor}"></span>${h.txt}</span><span class="num b">${h.s}</span></div><div class="bar" style="margin-top:6px"><i style="width:${h.s}%;background:${h.cor}"></i></div></a>`; }).join("")}</div></div>`;
}

/* ================= CLIENTES ================= */
let fCli = {q:"",st:"",seg:""};
function vClientes(){
  const segs = [...new Set(S.clientes.map(c=>c.segmento))];
  const L = S.clientes.filter(c => (!fCli.q || (c.fantasia+c.razao+c.cnpj+c.cidade).toLowerCase().includes(fCli.q.toLowerCase())) && (!fCli.st||c.status===fCli.st) && (!fCli.seg||c.segmento===fCli.seg));
  return head("Núcleo e cadastros","Carteira de clientes",`${S.clientes.length} empresas · dados isolados por CNPJ (RN-01).`,`<button class="btn primary" data-act="cli-novo">${ico("plus")} Novo cliente</button>`)
  + `<div class="row" style="margin-bottom:14px"><input type="search" id="qCli" placeholder="Buscar por nome, CNPJ ou cidade" value="${esc(fCli.q)}" style="max-width:320px" aria-label="Buscar clientes"><div class="chips">${["","Ativo","Prospect","Inativo"].map(s=>`<button class="chip ${fCli.st===s?"on":""}" data-act="fcli-st" data-v="${s}">${s||"Todos"}</button>`).join("")}</div><select id="fSeg" style="max-width:190px" aria-label="Segmento"><option value="">Todos os segmentos</option>${segs.map(s=>`<option ${fCli.seg===s?"selected":""}>${esc(s)}</option>`).join("")}</select></div>`
  + `<div class="grid g3">${L.map(c=>{ const h = saudeCliente(c), cts = S.contratos.filter(x=>x.cliente===c.id&&contratoVigente(x));
    return `<a class="card hov" href="#cliente-${c.id}" style="text-decoration:none;color:inherit"><div class="row nowrap" style="gap:12px">${monoCli(c)}<div style="min-width:0;flex:1"><h3 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.fantasia)}</h3><div class="xs muted">${esc(c.cnpj)} · ${esc(c.cidade)}/${esc(c.uf)}</div></div><span class="pill ${c.status==="Ativo"?"p-ok":c.status==="Prospect"?"p-acc":"p-mut"}">${esc(c.status)}</span></div>
      <div class="grid g3" style="margin-top:14px;gap:8px"><div><div class="xs muted">Colaboradores</div><b class="num">${c.colab||0}</b></div><div><div class="xs muted">Contratos</div><b class="num">${cts.length}</b></div><div><div class="xs muted">Projetos</div><b class="num">${S.projetos.filter(p=>p.cliente===c.id).length}</b></div></div>
      <div class="row between" style="margin-top:12px"><span class="row xs b nowrap" style="color:${h.cor}"><span class="sem" style="background:${h.cor};color:${h.cor}"></span>Saúde ${h.s}</span><span class="row">${(c.tags||[]).slice(0,2).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</span></div>
      <div class="xs muted" style="margin-top:8px">${avatarSm(c.consultor)} ${esc(c.consultor||"—")} · ${esc(c.segmento||"—")} · ${esc(c.porte||"—")}</div></a>`; }).join("") || '<div class="empty">Nenhum cliente encontrado. Clique em <b>+ Cliente</b> para cadastrar o primeiro.</div>'}</div>`;
}
async function buscarCNPJPublico(digits){
  try {
    const r = await fetch("https://brasilapi.com.br/api/cnpj/v1/"+digits);
    if (r.ok){
      const d = await r.json();
      const end = [d.logradouro, d.numero, d.complemento].filter(Boolean).join(", ");
      const tel = d.ddd_telefone_1 ? fmtTelBR(d.ddd_telefone_1) : "";
      return { razao:d.razao_social||"", fantasia:d.nome_fantasia||d.razao_social||"", cep:d.cep?fmtCEP(d.cep):"", endereco:end, bairro:d.bairro||"", cidade:d.municipio||"", uf:d.uf||"", whats:tel, email:d.email||"" };
    }
  } catch(e){}
  try {
    const r2 = await fetch("https://publica.cnpj.ws/cnpj/"+digits);
    if (r2.ok){
      const d = await r2.json(), est = d.estabelecimento||{};
      const end = [est.tipo_logradouro, est.logradouro, est.numero, est.complemento].filter(Boolean).join(" ");
      const tel = est.ddd1 && est.telefone1 ? fmtTelBR(est.ddd1+est.telefone1) : "";
      return { razao:d.razao_social||"", fantasia:est.nome_fantasia||d.razao_social||"", cep:est.cep?fmtCEP(est.cep):"", endereco:end, bairro:est.bairro||"", cidade:(est.cidade&&est.cidade.nome)||"", uf:(est.estado&&est.estado.sigla)||"", whats:tel, email:est.email||"" };
    }
  } catch(e){}
  return null;
}
async function buscarCEPPublico(digits){
  try {
    const r = await fetch("https://viacep.com.br/ws/"+digits+"/json/");
    if (r.ok){
      const d = await r.json();
      if (!d.erro) return { endereco:d.logradouro||"", bairro:d.bairro||"", cidade:d.localidade||"", uf:d.uf||"" };
    }
  } catch(e){}
  try {
    const r2 = await fetch("https://brasilapi.com.br/api/cep/v1/"+digits);
    if (r2.ok){
      const d = await r2.json();
      return { endereco:d.street||"", bairro:d.neighborhood||"", cidade:d.city||"", uf:d.state||"" };
    }
  } catch(e){}
  return null;
}
function abrirModalCliente(title, vals, onSave, opts={}){
  vals = vals || {};
  const segAtual = vals.segmento || "";
  const isSeg15 = SEGMENTOS_15.includes(segAtual);
  const segSelectVal = !segAtual ? "" : (isSeg15 ? segAtual : "Outros");
  const segOutroVal = (!segAtual || isSeg15) ? "" : segAtual;
  const existingCts = (Array.isArray(vals.contatosEmpresa) && vals.contatosEmpresa.length)
    ? vals.contatosEmpresa.slice(0,3)
    : (vals.id ? S.contatos.filter(x=>x.cliente===vals.id).slice(0,3).map(x=>({nome:x.nome||"",tel:x.whats||x.tel||"",email:x.email||""})) : []);
  const initCts = existingCts.length ? existingCts : [{nome:vals.respLegal||"",tel:vals.whats||"",email:vals.email||""}];
  const logoInit = safeLogoUrl(vals.logoUrl || "");

  const ctRowHtml = (ct, idx) => `<div class="card flat cli-ct-row" style="padding:10px;display:grid;grid-template-columns:1.2fr 1fr 1.2fr auto;gap:8px;align-items:end">
    <div class="field" style="margin:0"><label class="xs">Nome do contato ${idx+1}</label><input type="text" class="cli-ct-nome" value="${esc(ct.nome||"")}" placeholder="Nome completo"></div>
    <div class="field" style="margin:0"><label class="xs">Telefone</label><input type="text" class="cli-ct-tel" value="${esc(fmtTelBR(ct.tel||""))}" placeholder="(00) 00000-0000"></div>
    <div class="field" style="margin:0"><label class="xs">E-mail</label><input type="email" class="cli-ct-email" value="${esc(ct.email||"")}" placeholder="contato@empresa.com"></div>
    <button type="button" class="btn sm ghost cli-ct-rm" title="Remover contato" style="${idx===0&&initCts.length===1?"visibility:hidden":""}">${ico("trash",14)}</button>
  </div>`;

  modal(`<div class="row between"><h2>${esc(title)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  ${opts.intro?`<p class="small muted">${opts.intro}</p>`:""}
  <form id="cliForm" class="stack" novalidate>
    <div class="fgrid">
      <div class="field full"><label for="cliRazao">Razão social *</label><input type="text" id="cliRazao" value="${esc(vals.razao||"")}" required></div>
      <div class="field"><label for="cliFantasia">Nome fantasia *</label><input type="text" id="cliFantasia" value="${esc(vals.fantasia||"")}" required></div>
      <div class="field"><label for="cliCnpj">CNPJ</label><div class="row nowrap" style="gap:6px"><input type="text" id="cliCnpj" value="${esc(fmtCNPJ(vals.cnpj||""))}" placeholder="00.000.000/0000-00" inputmode="numeric"><button type="button" class="btn sm" id="cliCnpjBtn" title="Consultar CNPJ">Buscar</button></div><span class="xs muted" id="cliCnpjHint">Ao informar 14 dígitos, consultamos os órgãos reguladores automaticamente.</span></div>
      <div class="field"><label for="cliSeg">Segmento</label><select id="cliSeg"><option value="">Selecione</option>${SEGMENTOS_15.map(s=>`<option value="${esc(s)}" ${segSelectVal===s?"selected":""}>${esc(s)}</option>`).join("")}<option value="Outros" ${segSelectVal==="Outros"?"selected":""}>Outros</option></select>
        <div id="cliSegOutroWrap" style="margin-top:6px;display:${segSelectVal==="Outros"?"block":"none"}"><input type="text" id="cliSegOutro" value="${esc(segOutroVal)}" placeholder="Informe o segmento"></div></div>
      <div class="field"><label for="cliPorte">Porte</label><select id="cliPorte"><option value="">Selecione</option>${["Micro","Pequeno","Médio","Grande"].map(p=>`<option ${vals.porte===p?"selected":""}>${p}</option>`).join("")}</select></div>
      <div class="field"><label for="cliColab">Nº de colaboradores</label><input type="number" id="cliColab" value="${esc(vals.colab??"")}" step="any"></div>
      <div class="field"><label for="cliTempo">Tempo de mercado (anos)</label><input type="number" id="cliTempo" value="${esc(vals.tempoMercado??"")}" step="any"></div>
      <div class="field"><label for="cliCep">CEP</label><input type="text" id="cliCep" value="${esc(fmtCEP(vals.cep||""))}" placeholder="00000-000" inputmode="numeric"><span class="xs muted" id="cliCepHint">Preenche endereço automaticamente.</span></div>
      <div class="field"><label for="cliCidade">Cidade</label><input type="text" id="cliCidade" value="${esc(vals.cidade||"")}"></div>
      <div class="field"><label for="cliEnd">Endereço</label><input type="text" id="cliEnd" value="${esc(vals.endereco||"")}" placeholder="Rua, número, complemento"></div>
      <div class="field"><label for="cliBairro">Bairro</label><input type="text" id="cliBairro" value="${esc(vals.bairro||"")}"></div>
      <div class="field"><label for="cliUf">UF</label><input type="text" id="cliUf" value="${esc(vals.uf||"")}" maxlength="2" style="text-transform:uppercase"></div>
      <div class="field"><label for="cliStatus">Status</label><select id="cliStatus">${["Ativo","Prospect","Inativo"].map(s=>`<option ${(vals.status||"Ativo")===s?"selected":""}>${s}</option>`).join("")}</select></div>
      <div class="field"><label for="cliConsultor">Consultor responsável</label><select id="cliConsultor">${consultoresOpts().map(o=>`<option ${(vals.consultor||S.tenant.consultor)===o?"selected":""}>${esc(o)}</option>`).join("")}</select></div>
      <div class="field"><label for="cliWhats">WhatsApp</label><input type="text" id="cliWhats" value="${esc(fmtTelBR(vals.whats||""))}" placeholder="(00) 00000-0000" inputmode="numeric"></div>
      <div class="field"><label for="cliEmail">E-mail</label><input type="email" id="cliEmail" value="${esc(vals.email||"")}" placeholder="contato@empresa.com.br"><span class="xs muted" id="cliEmailHint"></span></div>
      <div class="field"><label for="cliSite">Site</label><input type="url" id="cliSite" value="${esc(vals.site||"")}" placeholder="https://www.empresa.com.br"></div>
      <div class="field"><label for="cliRedes">Principais redes sociais</label><input type="text" id="cliRedes" value="${esc(vals.redes||"")}" placeholder="LinkedIn, Instagram, etc."></div>
      <div class="field full"><label for="cliLogoUrl">Logo da empresa (link ou upload)</label>
        <div class="row nowrap" style="gap:8px;align-items:center">
          <div id="cliLogoPrev" style="width:40px;height:40px;border-radius:10px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--surface-2);flex-shrink:0">${logoInit?`<img src="${esc(logoInit)}" style="width:100%;height:100%;object-fit:cover">`:'<span class="xs muted">Logo</span>'}</div>
          <input type="text" id="cliLogoUrl" value="${esc(vals.logoUrl||"")}" placeholder="Cole o link da imagem (https://...) ou envie um arquivo" style="flex:1">
          <input type="file" id="cliLogoFile" accept="image/*" style="display:none">
          <button type="button" class="btn sm" id="cliLogoBtn">Upload</button>
          <button type="button" class="btn sm ghost" id="cliLogoClr">Limpar</button>
        </div>
      </div>
      <div class="field full"><label for="cliDesc">Descrição da empresa</label><textarea id="cliDesc" placeholder="Breve descrição do negócio, atuação e cultura">${esc(vals.descricao||"")}</textarea></div>
      <div class="field full">
        <div class="row between" style="margin-bottom:6px"><label style="margin:0">Contatos da empresa (até 3)</label><button type="button" class="btn sm" id="cliAddCt" style="${initCts.length>=3?"display:none":""}">${ico("plus")} Adicionar contato</button></div>
        <div id="cliContatosList" class="stack" style="gap:8px">${initCts.map((ct,i)=>ctRowHtml(ct,i)).join("")}</div>
      </div>
      <div class="field"><label for="cliRegime">Regime de tributação</label><select id="cliRegime"><option value="">Selecione</option>${["Simples Nacional","Lucro Presumido","Lucro Real"].map(r=>`<option ${vals.regime===r?"selected":""}>${r}</option>`).join("")}</select></div>
      <div class="field"><label for="cliSindicato">Convenção / sindicato</label><input type="text" id="cliSindicato" value="${esc(vals.sindicato||"")}"></div>
      <div class="field full"><label for="cliDores">Dores declaradas</label><textarea id="cliDores">${esc(vals.dores||"")}</textarea></div>
      <div class="field full"><label for="cliObs">Observações</label><textarea id="cliObs">${esc(vals.obs||"")}</textarea></div>
    </div>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">${esc(opts.ok||"Salvar")}</button></div></div>
  </form>`, true);

  const $m = $("#modal");
  const segSel = $m.querySelector("#cliSeg"), segOutW = $m.querySelector("#cliSegOutroWrap"), segOut = $m.querySelector("#cliSegOutro");
  segSel.addEventListener("change", () => { segOutW.style.display = segSel.value==="Outros" ? "block" : "none"; if (segSel.value==="Outros") segOut.focus(); });

  const cnpjEl = $m.querySelector("#cliCnpj"), cnpjHint = $m.querySelector("#cliCnpjHint");
  let lastCnpjLookup = "";
  async function runCnpjLookup(force){
    const d = cnpjEl.value.replace(/\D/g,"");
    if (d.length !== 14) return;
    if (!force && d === lastCnpjLookup) return;
    lastCnpjLookup = d;
    cnpjHint.textContent = "Consultando CNPJ nos órgãos reguladores...";
    const res = await buscarCNPJPublico(d);
    if (!res){ cnpjHint.textContent = "CNPJ não localizado nos órgãos públicos. Mantenha o preenchimento manual."; return; }
    cnpjHint.textContent = "Dados preenchidos via consulta pública (você pode editar normalmente).";
    if (res.razao) $m.querySelector("#cliRazao").value = res.razao;
    if (res.fantasia) $m.querySelector("#cliFantasia").value = res.fantasia;
    if (res.cep) $m.querySelector("#cliCep").value = res.cep;
    if (res.endereco) $m.querySelector("#cliEnd").value = res.endereco;
    if (res.bairro) $m.querySelector("#cliBairro").value = res.bairro;
    if (res.cidade) $m.querySelector("#cliCidade").value = res.cidade;
    if (res.uf) $m.querySelector("#cliUf").value = res.uf;
    if (res.whats && !$m.querySelector("#cliWhats").value) $m.querySelector("#cliWhats").value = res.whats;
    if (res.email && !$m.querySelector("#cliEmail").value) $m.querySelector("#cliEmail").value = res.email;
  }
  cnpjEl.addEventListener("input", () => { cnpjEl.value = fmtCNPJ(cnpjEl.value); if (cnpjEl.value.replace(/\D/g,"").length===14) runCnpjLookup(false); });
  $m.querySelector("#cliCnpjBtn").addEventListener("click", () => runCnpjLookup(true));

  const cepEl = $m.querySelector("#cliCep"), cepHint = $m.querySelector("#cliCepHint");
  let lastCepLookup = "";
  async function runCepLookup(){
    const d = cepEl.value.replace(/\D/g,"");
    if (d.length !== 8 || d === lastCepLookup) return;
    lastCepLookup = d;
    cepHint.textContent = "Buscando CEP...";
    const res = await buscarCEPPublico(d);
    if (!res){ cepHint.textContent = "CEP não encontrado. Preencha manualmente."; return; }
    cepHint.textContent = "Endereço preenchido pelo CEP (editável).";
    if (res.endereco) $m.querySelector("#cliEnd").value = res.endereco;
    if (res.bairro) $m.querySelector("#cliBairro").value = res.bairro;
    if (res.cidade) $m.querySelector("#cliCidade").value = res.cidade;
    if (res.uf) $m.querySelector("#cliUf").value = res.uf;
  }
  cepEl.addEventListener("input", () => { cepEl.value = fmtCEP(cepEl.value); if (cepEl.value.replace(/\D/g,"").length===8) runCepLookup(); });

  const whatsEl = $m.querySelector("#cliWhats");
  whatsEl.addEventListener("input", () => { whatsEl.value = fmtTelBR(whatsEl.value); });

  const emailEl = $m.querySelector("#cliEmail"), emailHint = $m.querySelector("#cliEmailHint");
  emailEl.addEventListener("blur", () => {
    const v = emailEl.value.trim();
    emailHint.textContent = (v && !isValidEmail(v)) ? "Formato de e-mail inválido." : "";
    emailHint.style.color = (v && !isValidEmail(v)) ? "var(--crit)" : "";
  });

  const logoUrlEl = $m.querySelector("#cliLogoUrl"), logoPrev = $m.querySelector("#cliLogoPrev"), logoFileEl = $m.querySelector("#cliLogoFile");
  function refreshLogoPrev(){
    const u = safeLogoUrl(logoUrlEl.value);
    logoPrev.innerHTML = u ? `<img src="${esc(u)}" style="width:100%;height:100%;object-fit:cover">` : '<span class="xs muted">Logo</span>';
  }
  logoUrlEl.addEventListener("input", refreshLogoPrev);
  $m.querySelector("#cliLogoBtn").addEventListener("click", () => logoFileEl.click());
  $m.querySelector("#cliLogoClr").addEventListener("click", () => { logoUrlEl.value = ""; logoFileEl.value = ""; refreshLogoPrev(); });
  logoFileEl.addEventListener("change", () => {
    const f = logoFileEl.files && logoFileEl.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256, scale = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        logoUrlEl.value = cv.toDataURL("image/png");
        refreshLogoPrev();
      };
      img.onerror = () => { logoUrlEl.value = String(rd.result||""); refreshLogoPrev(); };
      img.src = String(rd.result||"");
    };
    rd.readAsDataURL(f);
  });

  const ctList = $m.querySelector("#cliContatosList"), ctAddBtn = $m.querySelector("#cliAddCt");
  function bindCtEvents(){
    const rows = [...ctList.querySelectorAll(".cli-ct-row")];
    ctAddBtn.style.display = rows.length >= 3 ? "none" : "";
    rows.forEach((r, i) => {
      const lbl = r.querySelector("label"); if (lbl) lbl.textContent = "Nome do contato " + (i+1);
      const rm = r.querySelector(".cli-ct-rm");
      rm.style.visibility = rows.length <= 1 ? "hidden" : "visible";
      rm.onclick = () => { if (ctList.querySelectorAll(".cli-ct-row").length > 1){ r.remove(); bindCtEvents(); } };
      const tel = r.querySelector(".cli-ct-tel");
      tel.oninput = () => { tel.value = fmtTelBR(tel.value); };
    });
  }
  bindCtEvents();
  ctAddBtn.addEventListener("click", () => {
    const n = ctList.querySelectorAll(".cli-ct-row").length;
    if (n >= 3) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = ctRowHtml({nome:"",tel:"",email:""}, n);
    ctList.appendChild(tmp.firstElementChild);
    bindCtEvents();
  });

  $m.querySelector("#cliForm").addEventListener("submit", e => {
    e.preventDefault();
    const razao = $m.querySelector("#cliRazao").value.trim();
    const fantasia = $m.querySelector("#cliFantasia").value.trim();
    if (!razao){ toast("Preencha: Razão social"); $m.querySelector("#cliRazao").focus(); return; }
    if (!fantasia){ toast("Preencha: Nome fantasia"); $m.querySelector("#cliFantasia").focus(); return; }
    const emailVal = emailEl.value.trim();
    if (emailVal && !isValidEmail(emailVal)){ toast("Informe um e-mail válido para o cliente."); emailEl.focus(); return; }
    let segmento = segSel.value;
    if (segmento === "Outros"){
      segmento = segOut.value.trim();
      if (!segmento){ toast("Informe o segmento personalizado."); segOut.focus(); return; }
    }
    const contatosEmpresa = [];
    for (const r of ctList.querySelectorAll(".cli-ct-row")){
      const nome = r.querySelector(".cli-ct-nome").value.trim();
      const tel = r.querySelector(".cli-ct-tel").value.trim();
      const email = r.querySelector(".cli-ct-email").value.trim();
      if (email && !isValidEmail(email)){ toast("E-mail inválido no contato " + (nome||"da empresa")); r.querySelector(".cli-ct-email").focus(); return; }
      if (nome || tel || email) contatosEmpresa.push({nome, tel, email});
    }
    const colabRaw = $m.querySelector("#cliColab").value;
    const tempoRaw = $m.querySelector("#cliTempo").value;
    const out = {
      razao, fantasia,
      cnpj: cnpjEl.value.trim(),
      segmento,
      porte: $m.querySelector("#cliPorte").value,
      colab: colabRaw === "" ? "" : Number(colabRaw),
      tempoMercado: tempoRaw === "" ? "" : Number(tempoRaw),
      cep: cepEl.value.trim(),
      endereco: $m.querySelector("#cliEnd").value.trim(),
      bairro: $m.querySelector("#cliBairro").value.trim(),
      cidade: $m.querySelector("#cliCidade").value.trim(),
      uf: $m.querySelector("#cliUf").value.trim().toUpperCase(),
      status: $m.querySelector("#cliStatus").value,
      consultor: $m.querySelector("#cliConsultor").value,
      whats: whatsEl.value.trim(),
      email: emailVal,
      site: $m.querySelector("#cliSite").value.trim(),
      redes: $m.querySelector("#cliRedes").value.trim(),
      logoUrl: safeLogoUrl(logoUrlEl.value),
      descricao: $m.querySelector("#cliDesc").value.trim(),
      contatosEmpresa,
      respLegal: (contatosEmpresa[0] && contatosEmpresa[0].nome) || "",
      regime: $m.querySelector("#cliRegime").value,
      sindicato: $m.querySelector("#cliSindicato").value.trim(),
      dores: $m.querySelector("#cliDores").value.trim(),
      obs: $m.querySelector("#cliObs").value.trim()
    };
    const r = onSave(out);
    if (r === false) return;
    closeModal(); save(); render(true);
  });
}
function isDescendantDept(candidateId, rootId){
  if (!candidateId || !rootId) return false;
  let cur = SETOR(candidateId);
  const seen = new Set();
  while (cur && cur.pai && !seen.has(cur.id)){
    if (cur.pai === rootId) return true;
    seen.add(cur.id);
    cur = SETOR(cur.pai);
  }
  return false;
}
function moverDepartamento(deptId, novoPaiId){
  const s = SETOR(deptId); if (!s) return;
  const target = novoPaiId || "";
  if (target === s.id || isDescendantDept(target, s.id)){
    toast("Não é possível mover um departamento para dentro dele mesmo.");
    return;
  }
  if ((s.pai||"") === target) return;
  s.pai = target;
  if (typeof DB!=="undefined"&&DB.upsertUnit) DB.upsertUnit(s);
  logA("Reorganizou departamento", s.nome + (target ? " → " + ((SETOR(target)||{}).nome||"") : " (nível raiz)"));
  save(); render(true);
  toast(target ? `"${s.nome}" movido para abaixo de "${(SETOR(target)||{}).nome||""}"` : `"${s.nome}" movido para o nível raiz`);
}
function abrirModalDepartamento(title, vals, onSave){
  vals = vals || {};
  const cid = vals.cliente || "";
  const allDepts = S.setores.filter(x => (!cid || x.cliente === cid) && x.id !== vals.id && !isDescendantDept(x.id, vals.id));
  const logoInit = safeLogoUrl(vals.logoUrl || "");
  modal(`<div class="row between"><h2>${esc(title)}</h2><button class="btn icon ghost" data-act="close" aria-label="Fechar">✕</button></div>
  <form id="deptForm" class="stack" novalidate>
    <div class="fgrid">
      <div class="field"><label for="depNome">Nome do departamento *</label><input type="text" id="depNome" value="${esc(vals.nome||"")}" required></div>
      <div class="field"><label for="depCc">Centro de custo</label><input type="text" id="depCc" value="${esc(vals.cc||"")}"></div>
      <div class="field"><label for="depHead">Headcount previsto</label><input type="number" id="depHead" value="${esc(vals.headPrev??"")}" step="any"></div>
      <div class="field"><label for="depGestor">Gestor</label><select id="depGestor"><option value="">Selecione</option>${GESTOR_OPTS(cid).map(([gid,gl])=>`<option value="${esc(gid)}" ${vals.gestor===gid?"selected":""}>${esc(gl)}</option>`).join("")}</select></div>
      <div class="field full"><label for="depPai">Departamento superior (pai)</label><select id="depPai"><option value="">Nenhum (nível raiz / diretoria)</option>${allDepts.map(x=>`<option value="${esc(x.id)}" ${(vals.pai||"")===x.id?"selected":""}>${esc(x.nome)}${x.cc?" ("+esc(x.cc)+")":""}</option>`).join("")}</select><span class="xs muted">Lista todos os departamentos cadastrados da empresa. Selecione um para criar/posicionar abaixo dele.</span></div>
      <div class="field full"><label for="depLogoUrl">Imagem / logo do departamento (link ou upload)</label>
        <div class="row nowrap" style="gap:8px;align-items:center">
          <div id="depLogoPrev" style="width:40px;height:40px;border-radius:10px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--surface-2);flex-shrink:0">${logoInit?`<img src="${esc(logoInit)}" style="width:100%;height:100%;object-fit:cover">`:'<span class="xs muted">Logo</span>'}</div>
          <input type="text" id="depLogoUrl" value="${esc(vals.logoUrl||"")}" placeholder="Cole o link da imagem (https://...) ou envie um arquivo" style="flex:1">
          <input type="file" id="depLogoFile" accept="image/*" style="display:none">
          <button type="button" class="btn sm" id="depLogoBtn">Upload</button>
          <button type="button" class="btn sm ghost" id="depLogoClr">Limpar</button>
        </div>
      </div>
      <div class="field full"><label for="depObj">Objetivo do departamento</label><input type="text" id="depObj" value="${esc(vals.objetivo||"")}" placeholder="Ex.: Garantir excelência operacional e atendimento aos clientes"></div>
      <div class="field full"><label for="depDesc">Descrição do departamento</label><textarea id="depDesc" placeholder="Descreva o propósito, escopo e papel do departamento">${esc(vals.descricao||"")}</textarea></div>
      <div class="field full"><label for="depAtiv">Principais atividades</label><textarea id="depAtiv" placeholder="Liste as principais rotinas, entregas e responsabilidades">${esc(vals.atividades||"")}</textarea></div>
    </div>
    <div class="row between"><span></span><div class="row"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></div>
  </form>`, true);

  const $m = $("#modal"), logoUrlEl = $m.querySelector("#depLogoUrl"), logoPrev = $m.querySelector("#depLogoPrev"), logoFileEl = $m.querySelector("#depLogoFile");
  function refreshLogo(){
    const u = safeLogoUrl(logoUrlEl.value);
    logoPrev.innerHTML = u ? `<img src="${esc(u)}" style="width:100%;height:100%;object-fit:cover">` : '<span class="xs muted">Logo</span>';
  }
  logoUrlEl.addEventListener("input", refreshLogo);
  $m.querySelector("#depLogoBtn").addEventListener("click", () => logoFileEl.click());
  $m.querySelector("#depLogoClr").addEventListener("click", () => { logoUrlEl.value = ""; logoFileEl.value = ""; refreshLogo(); });
  logoFileEl.addEventListener("change", () => {
    const f = logoFileEl.files && logoFileEl.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256, scale = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        logoUrlEl.value = cv.toDataURL("image/png");
        refreshLogo();
      };
      img.onerror = () => { logoUrlEl.value = String(rd.result||""); refreshLogo(); };
      img.src = String(rd.result||"");
    };
    rd.readAsDataURL(f);
  });

  $m.querySelector("#deptForm").addEventListener("submit", e => {
    e.preventDefault();
    const nome = $m.querySelector("#depNome").value.trim();
    if (!nome){ toast("Preencha: Nome do departamento"); $m.querySelector("#depNome").focus(); return; }
    const headRaw = $m.querySelector("#depHead").value;
    const out = {
      nome,
      cc: $m.querySelector("#depCc").value.trim(),
      headPrev: headRaw === "" ? "" : Number(headRaw),
      gestor: $m.querySelector("#depGestor").value,
      pai: $m.querySelector("#depPai").value,
      logoUrl: safeLogoUrl(logoUrlEl.value),
      objetivo: $m.querySelector("#depObj").value.trim(),
      descricao: $m.querySelector("#depDesc").value.trim(),
      atividades: $m.querySelector("#depAtiv").value.trim()
    };
    const r = onSave(out);
    if (r === false) return;
    closeModal(); save(); render(true);
  });
}

let tab360 = "geral";
function vCliente(id){
  const c = CLI(id); if (!c) return `<div class="empty">Cliente não encontrado. <a href="#clientes">Voltar</a></div>`;
  const h = saudeCliente(c);
  const tabs = [["geral","Visão geral"],["contatos","Contatos"],["estrutura","Estrutura"],["pessoas","Colaboradores"],["contratos","Contratos"],["projetos","Projetos"],["diag","Diagnósticos"],["aval","Avaliações"],["td","T&D"],["docs","Documentos"],["fin","Financeiro"],["hist","Histórico"]];
  let body = "";
  const cts = S.contratos.filter(x=>x.cliente===id), pjs = S.projetos.filter(x=>x.cliente===id), pes = S.colaboradores.filter(p=>p.cliente===id);
  if (tab360==="geral"){
    const cl = S.clima.find(x=>x.cliente===id), enps = cl ? cl.enps.prom-cl.enps.detr : null;
    const ctsEmp = (c.contatosEmpresa && c.contatosEmpresa.length) ? c.contatosEmpresa : S.contatos.filter(x=>x.cliente===id).slice(0,3).map(x=>({nome:x.nome,tel:x.whats||x.tel,email:x.email}));
    const endFull = [c.endereco, c.bairro, (c.cidade||"")+(c.uf?"/"+c.uf:""), c.cep?"CEP "+c.cep:""].filter(Boolean).join(" · ");
    const siteSafe = safeHttpUrl(c.site);
    body = `<div class="grid g4" style="margin-bottom:14px">${kpi("Headcount", c.colab||0, `${pes.length} cadastrados na plataforma`, "users")}${kpi("Contratos vigentes", cts.filter(contratoVigente).length, brlK(sum(cts.filter(contratoVigente),x=>x.valor))+" em carteira","file","g")}${kpi("Receita recebida", brlK(receitaCliente(id)), "acumulado","money")}${kpi("eNPS", enps??"—", cl?`ciclo ${cl.ciclo}`:"sem pesquisa","heart",enps==null?"":enps>=30?"ok":enps>=0?"warn":"crit")}</div>
    <div class="grid g2"><div class="card"><h3 style="margin-bottom:10px">Dados cadastrais</h3><div class="grid g2 small" style="gap:10px">${[["Razão social",c.razao],["CNPJ",c.cnpj],["Segmento",c.segmento],["Porte",c.porte],["Tempo de mercado",c.tempoMercado?c.tempoMercado+" anos":"—"],["CEP",c.cep],["Endereço",endFull],["WhatsApp",c.whats],["E-mail",c.email],["Site",siteSafe?`<a href="${esc(siteSafe)}" target="_blank" rel="noopener">${esc(c.site)}</a>`:esc(c.site||"—"),true],["Redes sociais",c.redes],["Regime",c.regime],["Sindicato",c.sindicato]].map(([k,v,raw])=>`<div><div class="xs muted b">${k}</div><div>${raw?v:esc(v||"—")}</div></div>`).join("")}</div>${c.descricao?`<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><div class="xs muted b">Descrição da empresa</div><p class="small" style="margin-top:4px">${esc(c.descricao)}</p></div>`:""}${ctsEmp.length?`<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><div class="xs muted b" style="margin-bottom:6px">Contatos da empresa</div>${ctsEmp.map(ct=>`<div class="xs" style="margin-bottom:4px"><b>${esc(ct.nome||"—")}</b>${ct.tel?" · "+esc(ct.tel):""}${ct.email?" · "+esc(ct.email):""}</div>`).join("")}</div>`:""}</div>
    <div class="stack"><div class="card"><h3>Dores declaradas</h3><p class="small" style="margin-top:6px">${esc(c.dores||"—")}</p>${c.obs?`<p class="small muted" style="margin-top:8px">${esc(c.obs)}</p>`:""}<div class="row" style="margin-top:12px"><a class="btn sm primary" href="#assistente-diag">${ico("pulse")} Criar diagnóstico guiado</a><button class="btn sm" data-act="aplicar-form" data-f="f_org" data-c="${id}">${ico("form")} Aplicar SINAPSE</button></div></div>
    <div class="card"><div class="card-h"><h3>Saúde da conta</h3><span class="pill" style="background:color-mix(in srgb,${h.cor} 15%,transparent);color:${h.cor}">${h.txt}</span></div>${gauge(h.s,{sub:"índice de saúde",c:h.cor})}</div></div></div>`;
  }
  if (tab360==="contatos") body = `<div class="row between" style="margin-bottom:10px"><h3>Contatos</h3><button class="btn sm primary" data-act="ct-novo" data-c="${id}">${ico("plus")} Contato</button></div>` + tbl(["Nome","Cargo","Papel","E-mail","WhatsApp",""], S.contatos.filter(x=>x.cliente===id).map(x=>`<tr><td><span class="row nowrap">${avatar(x.nome,"",x.foto)}<div><b>${esc(x.nome)}</b>${x.obs?`<div class="xs muted">${esc(x.obs)}</div>`:""}</div></span></td><td>${esc(x.cargo)}</td><td><span class="tag">${esc(x.papel)}</span></td><td>${esc(x.email)}</td><td>${x.whats?`<a href="https://wa.me/55${esc(x.whats.replace(/\D/g,""))}" target="_blank" rel="noopener">${esc(x.whats)}</a>`:"—"}</td><td><button class="btn sm ghost" data-act="ct-edit" data-id="${x.id}">${ico("edit")}</button></td></tr>`));
  if (tab360==="estrutura"){
    const ss = S.setores.filter(s=>s.cliente===id);
    const hasParent = s => s.pai && ss.some(x=>x.id===s.pai);
    const renderNode = (s, depth=0) => {
      const g = PES(s.gestor), n = pes.filter(p=>p.setor===s.id).length;
      const kids = ss.filter(x=>x.pai===s.id);
      const lu = safeLogoUrl(s.logoUrl||"");
      return `<div class="dept-node">
        <div class="card flat hov dept-card" style="padding:12px" draggable="true" data-dept-drag="${s.id}" data-dept-drop="${s.id}" data-act="setor-edit" data-id="${s.id}">
          <div class="row between nowrap" style="gap:8px;align-items:flex-start">
            <div class="row nowrap" style="gap:8px;min-width:0">
              ${lu?`<img src="${esc(lu)}" alt="${esc(s.nome)}" style="width:32px;height:32px;border-radius:8px;object-fit:cover;border:1px solid var(--line);flex-shrink:0">`:""}
              <div style="min-width:0"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.nome)}</div><div class="xs muted">${esc(s.cc||"Sem centro de custo")}</div></div>
            </div>
            <button type="button" class="btn sm primary dept-add-child" data-act="setor-novo" data-c="${id}" data-pai="${s.id}" title="Adicionar departamento filho">+ Subdepartamento</button>
          </div>
          ${s.objetivo?`<div class="xs muted" style="margin-top:6px">${esc(s.objetivo)}</div>`:""}
          <div class="row nowrap small" style="margin-top:8px">${g?avatar(g.nome):""}<span>${g?esc(g.nome):"Sem gestor"}</span></div>
          <div class="xs muted" style="margin-top:6px">Headcount ${n} real · ${s.headPrev||0} previsto</div>
          <div class="bar" style="margin-top:4px"><i style="width:${Math.min(100,n/(s.headPrev||1)*100)}%"></i></div>
        </div>
        ${kids.length?`<div class="dept-children">${kids.map(k=>renderNode(k, depth+1)).join("")}</div>`:""}
      </div>`;
    };
    const roots = ss.filter(s=>!hasParent(s));
    body = `<div class="row between" style="margin-bottom:10px"><div><h3>Organograma</h3><p class="small muted">Arraste e solte departamentos para reorganizar a hierarquia. Passe o mouse sobre um departamento para adicionar um subdepartamento.</p></div><div class="row"><button class="btn sm" data-act="csv-import" data-c="${id}">Importar CSV</button><button class="btn sm primary" data-act="setor-novo" data-c="${id}">${ico("plus")} Departamento</button></div></div>
    <div class="card flat" style="text-align:center"><div data-dept-drop="" style="display:inline-flex;flex-direction:column;align-items:center;gap:6px;padding:10px 18px;border-radius:12px" title="Solte um departamento aqui para movê-lo para o nível raiz">${monoCli(c)}<b>${esc(c.fantasia)}</b><span class="xs muted">Diretoria · ${esc(c.respLegal||"Raiz")}</span></div><div style="width:2px;height:18px;background:var(--line);margin:8px auto"></div>
    ${roots.length?`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;text-align:left;align-items:start">${roots.map(r=>renderNode(r,0)).join("")}</div>`:'<p class="small muted" style="padding:12px">Nenhum departamento cadastrado. Clique em <b>+ Departamento</b> para começar.</p>'}</div>`;
  }
  if (tab360==="pessoas") body = `<div class="row between" style="margin-bottom:10px"><h3>Colaboradores (${pes.length})</h3><div class="row"><button class="btn sm" data-act="csv-import" data-c="${id}">Importar CSV</button><button class="btn sm primary" data-act="pes-novo" data-c="${id}">${ico("plus")} Colaborador</button></div></div>` + tbl(["Nome","Cargo","Departamento","Gestor","Acesso","Status",""], pes.map(p=>`<tr><td><span class="row nowrap">${avatar(p.nome,"",p.foto)}<div><b>${esc(p.nome)}</b>${p.email?`<div class="xs muted">${esc(p.email)}</div>`:""}</div></span></td><td>${esc(p.cargo)}</td><td>${esc((SETOR(p.setor)||{}).nome||"—")}</td><td>${esc(p.gestor?pesNome(p.gestor):"—")}</td><td>${p.temAcesso?(p.convidadoEm?`<span class="pill p-ok" title="Convite enviado em ${fd(p.convidadoEm)}">Convidado</span>`:`<button class="btn sm primary" data-act="pes-convidar" data-id="${p.id}">${ico("send",13)} Enviar convite</button>`):'<span class="xs muted">Sem acesso</span>'}</td><td><button class="pill ${p.status==="Ativo"?"p-ok":"p-mut"}" style="border:0;cursor:pointer" data-act="pes-toggle" data-id="${p.id}" title="Ativar/inativar (RN-02)">${esc(p.status)}</button></td><td><button class="btn sm ghost" data-act="pes-edit" data-id="${p.id}" aria-label="Editar">${ico("edit")}</button></td></tr>`));
  if (tab360==="contratos") body = contratosTbl(cts) + `<div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="contrato-novo" data-c="${id}">${ico("plus")} Contrato</button></div>`;
  if (tab360==="projetos") body = `<div class="grid g3">${pjs.map(projCard).join("") || '<div class="empty">Sem projetos.</div>'}</div>`;
  if (tab360==="diag") body = `<div class="row" style="margin-bottom:12px">${FORMS_NATIVOS.concat(S.formularios.filter(f=>f.status==="Publicado")).map(f=>`<button class="btn sm" data-act="aplicar-form" data-f="${f.id}" data-c="${id}">${ico("pulse")} ${esc(f.nome)}</button>`).join("")}</div>` + diagTbl(S.aplicacoes.filter(a=>a.cliente===id));
  if (tab360==="aval") body = ciclosCards(S.ciclos.filter(x=>x.cliente===id)) + `<div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="ciclo-novo" data-c="${id}">${ico("plus")} Novo ciclo</button></div>`;
  if (tab360==="td") body = `<h3 style="margin-bottom:8px">Treinamentos</h3>` + turmasTbl(S.treinamentos.filter(t=>t.cliente===id)) + `<h3 style="margin:16px 0 8px">PDIs</h3>` + pdiTbl(S.pdis.filter(p=>p.cliente===id));
  if (tab360==="docs") body = docsView(id);
  if (tab360==="fin") body = parcelasTbl(cts);
  if (tab360==="hist"){
    const ev = [...S.oportunidades.filter(o=>o.cliente===id).flatMap(o=>o.interacoes.map(i=>({d:i.data,t:i.tipo,m:i.txt}))), ...pjs.flatMap(p=>p.atas.map(a=>({d:a.data,t:a.tipo,m:a.resumo+" — "+p.nome}))), ...cts.map(x=>({d:x.inicio,t:"Contrato",m:`Início do contrato ${x.numero}`})), ...S.aplicacoes.filter(a=>a.cliente===id).map(a=>({d:a.data,t:"Diagnóstico",m:formById(a.form).nome}))].sort((a,b)=>b.d.localeCompare(a.d));
    body = `<div class="timeline">${ev.map(e=>`<div class="ev"><div class="xs muted b">${fd(e.d)} · ${esc(e.t)}</div><div class="small">${esc(e.m)}</div></div>`).join("") || '<p class="muted">Sem histórico.</p>'}</div>`;
  }
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#clientes">Clientes</a> / ${esc(c.fantasia)}</div>
  <div class="card" style="margin-bottom:14px"><div class="row between"><div class="row nowrap" style="gap:14px">${monoCli(c,"width:56px;height:56px;font-size:20px;border-radius:16px")}<div><h1>${esc(c.fantasia)}</h1><div class="small muted">${esc(c.razao)} · ${esc(c.cnpj)}</div><div class="row" style="margin-top:6px"><span class="pill ${c.status==="Ativo"?"p-ok":"p-acc"}">${esc(c.status)}</span><span class="pill" style="background:color-mix(in srgb,${h.cor} 15%,transparent);color:${h.cor}">Saúde ${h.s} · ${h.txt}</span>${(c.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div></div></div>
  <div class="row">${c.whats?`<a class="btn sm" href="https://wa.me/55${esc(c.whats.replace(/\D/g,""))}" target="_blank" rel="noopener">${ico("whats")} WhatsApp</a>`:""}<button class="btn sm" data-act="cli-edit" data-id="${id}">${ico("edit")} Editar</button><button class="btn sm primary" data-act="sel-cli" data-id="${id}">Filtrar plataforma por este cliente</button></div></div></div>`
  + tabsBar(tab360, tabs, "tab360") + body;
}

/* ================= CRM ================= */
let tabCRM = "funil";
function vCRM(){
  const pl = pipeline(), ganhos = S.oportunidades.filter(o=>o.etapa==="Ganho");
  let body = "";
  if (tabCRM==="funil") body = `<div class="kanban" id="kbCRM">${ETAPAS_FUNIL.map(et=>{ const os = S.oportunidades.filter(o=>o.etapa===et); return `<div class="col" data-drop="crm" data-v="${et}"><h4>${et}<span class="pill p-mut num">${os.length} · ${brlK(sum(os,o=>o.valor))}</span></h4>
    ${os.map(o=>`<div class="kcard" draggable="true" data-drag="${o.id}" data-act="op-abrir" data-id="${o.id}"><div class="t">${esc(o.empresa)}</div><div class="xs muted">${esc(o.dor)}</div><div class="row between"><b class="num small">${brl(o.valor)}</b><span class="pill ${o.prob>=70?"p-ok":o.prob>=35?"p-warn":"p-mut"} num">${o.prob}%</span></div><div class="row between xs muted"><span class="row nowrap">${avatarSm(o.resp)}${esc((o.resp||"").split(" ")[0])}</span><span>${fd(o.dataPrev)}</span></div>
    <select class="mini" data-act="op-move" data-id="${o.id}" aria-label="Mover etapa" style="display:none">${ETAPAS_FUNIL.map(e=>`<option ${e===o.etapa?"selected":""}>${e}</option>`).join("")}</select></div>`).join("")}</div>`; }).join("")}</div><p class="xs muted" style="margin-top:6px">Arraste os cards entre etapas. No celular, abra o card para mudar a etapa.</p>`;
  if (tabCRM==="propostas") body = tbl(["Número","Empresa","Versão","Itens",">Investimento","Validade","Status",""], S.propostas.map(p=>`<tr class="click" data-act="prop-abrir" data-id="${p.id}"><td class="b">${esc(p.numero)}</td><td>${esc(p.empresa)}</td><td>v${p.versao}</td><td class="small">${p.itens.map(i=>esc(servNome(i.serv))).join(", ")}</td><td class="r num b">${brl(sum(p.itens,i=>i.qtd*i.preco))}</td><td>${fd(p.validade)}</td><td><span class="pill ${p.status==="Aprovada"?"p-ok":p.status==="Recusada"?"p-crit":"p-acc"}">${esc(p.status)}</span></td><td>${ico("arrow")}</td></tr>`));
  if (tabCRM==="atividades"){ const at = S.oportunidades.flatMap(o=>o.interacoes.map(i=>({...i,emp:o.empresa,op:o.id}))).sort((a,b)=>b.data.localeCompare(a.data));
    body = tbl(["Data","Tipo","Empresa","Resultado / registro"], at.map(a=>`<tr class="click" data-act="op-abrir" data-id="${a.op}"><td>${fd(a.data)}</td><td><span class="tag">${esc(a.tipo)}</span></td><td class="b">${esc(a.emp)}</td><td class="small">${esc(a.txt)}</td></tr>`)); }
  if (tabCRM==="pos"){
    body = `<p class="small muted" style="margin-bottom:10px">Régua de relacionamento: última interação, aniversário de contrato, risco de churn e oportunidades de upsell.</p>` + tbl(["Cliente","Contrato","Vence em","Última interação","Risco de churn","Upsell sugerido",""], S.clientes.filter(c=>c.status==="Ativo").map(c=>{ const ct = S.contratos.filter(x=>x.cliente===c.id&&x.status==="Assinado").sort((a,b)=>a.fim.localeCompare(b.fim))[0]; const h = saudeCliente(c); const ints = S.oportunidades.filter(o=>o.cliente===c.id).flatMap(o=>o.interacoes).map(i=>i.data).sort().pop(); const has = new Set(S.contratos.filter(x=>x.cliente===c.id).flatMap(x=>x.servicos)); const up = S.servicos.find(s=>!has.has(s.id)&&["s_clima","s_nr01","s_lider","s_disc","s_people"].includes(s.id));
      return `<tr><td class="b">${esc(c.fantasia)}</td><td>${ct?esc(ct.numero):"—"}</td><td class="num">${ct?dias(ct.fim)+" dias":"—"}</td><td>${ints?fd(ints):"—"}</td><td><span class="pill ${h.s<50?"p-crit":h.s<70?"p-warn":"p-ok"}">${h.s<50?"Alto":h.s<70?"Médio":"Baixo"}</span></td><td class="small">${up?esc(up.nome):"—"}</td><td>${ct?`<button class="btn sm" data-act="renovar" data-id="${ct.id}">Renovação</button>`:""}</td></tr>`; }));
  }
  return head("CRM e pipeline","Funil comercial","Do lead ao contrato, com propostas geradas a partir do catálogo.",`<button class="btn primary" data-act="op-nova">${ico("plus")} Oportunidade</button>`)
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Pipeline aberto",brlK(pl.total),`${pl.n} oportunidades`,"funnel")}${kpi("Pipeline ponderado",brlK(pl.pond),"valor × probabilidade","target","g")}${kpi("Conversão",pct(conversao()),"ganhos ÷ (ganhos + perdidos)","chart")}${kpi("Ticket médio ganho",brlK(avg(ganhos.map(o=>o.valor))),`${ganhos.length} negócios ganhos`,"money")}</div>`
  + tabsBar(tabCRM,[["funil","Funil"],["propostas","Propostas"],["atividades","Atividades"],["pos","Pós-venda e renovação"]],"tabcrm") + body;
}
const OP_FIELDS = () => [{k:"empresa",l:"Empresa",req:1},{k:"cliente",l:"Cliente cadastrado",t:"select",o:S.clientes.map(c=>[c.id,c.fantasia])},{k:"contato",l:"Contato"},{k:"cargo",l:"Cargo do contato"},{k:"etapa",l:"Etapa",t:"select",o:ETAPAS_FUNIL,blank:false},{k:"valor",l:"Valor estimado (R$)",t:"number",req:1},{k:"prob",l:"Probabilidade (%)",t:"number"},{k:"dataPrev",l:"Data prevista",t:"date"},{k:"origem",l:"Origem",t:"select",o:["Indicação","LinkedIn","Site","Palestra","Upsell","Evento","Outro"]},{k:"resp",l:"Responsável",t:"select",o:consultoresOpts(),blank:false},{k:"concorrente",l:"Concorrente"},{k:"motivoPerda",l:"Motivo de perda"},{k:"dor",l:"Dor principal",t:"textarea"},{k:"servicos",l:"Serviços de interesse",t:"multi",o:S.servicos.map(s=>[s.id,s.nome])}];

/* ================= CATÁLOGO ================= */
let fCat = "";
function vCatalogo(){
  const L = S.servicos.filter(s=>!fCat||s.categoria===fCat);
  return head("Catálogo de serviços e processos","Serviços da consultoria",`${S.servicos.length} serviços com escopo, processo, entregáveis, preço e margem.`,`<button class="btn primary" data-act="serv-novo">${ico("plus")} Serviço</button>`)
  + `<div class="chips" style="margin-bottom:14px"><button class="chip ${!fCat?"on":""}" data-act="fcat" data-v="">Todos</button>${CATEGORIAS_SERV.map(c=>`<button class="chip ${fCat===c?"on":""}" data-act="fcat" data-v="${esc(c)}">${esc(c)} <span class="muted">${S.servicos.filter(s=>s.categoria===c).length}</span></button>`).join("")}</div>
  <div class="grid g3">${L.map(s=>{ const custo = s.horas*s.custoHora, mg = s.precoModo==="Por projeto" ? (s.preco-custo)/s.preco*100 : null;
    return `<a class="card hov" href="#servico-${s.id}" style="text-decoration:none;color:inherit"><div class="row between"><span class="pill p-acc">${esc(s.categoria)}</span><span class="xs muted b">${esc(s.codigo)}</span></div><h3 style="margin-top:10px">${esc(s.nome)}</h3><p class="small muted" style="margin-top:6px">${esc(s.descricao)}</p><div class="row between" style="margin-top:12px"><div><div class="xs muted">${esc(s.precoModo)}</div><b class="num">${brl(s.preco)}</b></div><div style="text-align:right"><div class="xs muted">${esc(s.duracao)} · ${esc(s.formato)}</div>${mg!=null?`<span class="pill ${mg>=40?"p-ok":mg>=25?"p-warn":"p-crit"} num">margem ${pct(mg)}</span>`:`<span class="tag">${s.horas}h estimadas</span>`}</div></div></a>`; }).join("")}</div>`;
}
const SERV_FIELDS = [{k:"nome",l:"Nome",req:1,full:1},{k:"codigo",l:"Código"},{k:"categoria",l:"Categoria",t:"select",o:CATEGORIAS_SERV,req:1},{k:"descricao",l:"Descrição comercial",t:"textarea"},{k:"publico",l:"Público-alvo"},{k:"objetivo",l:"Objetivo"},{k:"resultado",l:"Resultado esperado",full:1},{k:"duracao",l:"Duração"},{k:"formato",l:"Formato",t:"select",o:["Presencial","Online","Híbrido"]},{k:"precoModo",l:"Modalidade de preço",t:"select",o:["Por projeto","Por hora","Por participante","Mensalidade"],blank:false},{k:"preco",l:"Preço (R$)",t:"number",req:1},{k:"horas",l:"Horas estimadas",t:"number"},{k:"custoHora",l:"Custo/hora (R$)",t:"number"},{k:"premissas",l:"Premissas",t:"textarea"},{k:"riscos",l:"Riscos",t:"textarea"},{k:"status",l:"Status",t:"select",o:["Ativo","Inativo"],blank:false}];
function vServico(id){
  const s = SERV(id); if (!s) return `<div class="empty">Serviço não encontrado.</div>`;
  const custo = s.horas*s.custoHora, mg = s.preco ? (s.preco-custo)/s.preco*100 : 0;
  const ctUso = S.contratos.filter(c=>c.servicos.includes(id));
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#catalogo">Serviços</a> / ${esc(s.codigo)}</div>`
  + head(esc(s.categoria)+" · "+esc(s.codigo), esc(s.nome), esc(s.descricao), `<button class="btn" data-act="serv-edit" data-id="${id}">${ico("edit")} Editar</button><button class="btn primary" data-act="op-nova" data-s="${id}">${ico("plus")} Oportunidade com este serviço</button>`)
  + `<div class="grid g4" style="margin-bottom:14px">${kpi(s.precoModo,brl(s.preco),esc(s.duracao)+" · "+esc(s.formato),"money")}${kpi("Horas estimadas",s.horas+"h",`custo ${brl(custo)} (R$ ${s.custoHora}/h)`,"clock")}${kpi("Margem",s.precoModo==="Por projeto"?pct(mg):"—","alvo ≥ 40%","chart",mg>=40?"ok":"warn")}${kpi("Em contratos",ctUso.length,brlK(sum(ctUso,c=>c.valor)),"file","g")}</div>
  <div class="card" style="margin-bottom:14px"><div class="card-h"><h3>Processo (fluxo)</h3><button class="btn sm" data-act="etapa-add" data-id="${id}">${ico("plus")} Passo</button></div>
  ${s.etapas.length?`<div class="steps-flow">${s.etapas.map((e,i)=>`<div class="stepbox"><div class="n">PASSO ${i+1} · ${esc(e.prazo)}</div><div class="b small" style="margin:4px 0">${esc(e.passo)}</div><div class="xs muted">Responsável: ${esc(e.resp)}</div><div class="xs muted">Saída: ${esc(e.saida)}</div><div class="xs"><span class="tag">Evidência: ${esc(e.evid)}</span></div><button class="btn sm ghost" data-act="etapa-del" data-id="${id}" data-i="${i}" style="margin-top:4px;padding:2px 6px" aria-label="Remover passo">${ico("trash",13)}</button></div>`).join("")}</div>`:'<p class="small muted">Nenhum passo cadastrado. Desenhe o fluxo com responsável, prazo, entrada, saída e evidência obrigatória.</p>'}</div>
  <div class="grid g3"><div class="card"><h3>Entregáveis</h3><ul class="small" style="padding-left:18px;margin:8px 0 0">${(s.entregaveis||[]).map(e=>`<li>${esc(e)}</li>`).join("")||"<li>—</li>"}</ul></div><div class="card"><h3>Escopo</h3><p class="small" style="margin-top:8px"><b>Público:</b> ${esc(s.publico||"—")}<br><b>Objetivo:</b> ${esc(s.objetivo||"—")}<br><b>Resultado:</b> ${esc(s.resultado||"—")}</p></div><div class="card"><h3>Premissas e riscos</h3><p class="small" style="margin-top:8px"><b>Premissas:</b> ${esc(s.premissas||"—")}<br><b>Riscos:</b> ${esc(s.riscos||"—")}</p></div></div>`;
}

/* ================= CONTRATOS ================= */
let fCt = "";
function contratosConsultoria(){
  return (S.contratos || []).filter(c => !c.cliente || CLI(c.cliente));
}
function contratosTbl(L){ return tbl(["Número","Cliente","Serviços","Tipo",">Valor","Vigência","Horas","Status",""], L.map(c=>{ const d = dias(c.fim), hp = c.horasPrev ? c.horasUsadas/c.horasPrev*100 : 0;
  return `<tr class="click" data-act="go" data-r="contrato-${c.id}"><td class="b">${esc(c.numero)}</td><td>${esc(cliNome(c.cliente))}</td><td class="small">${(c.servicos||[]).map(s=>esc((SERV(s)||{}).codigo||s)).join(", ")}</td><td>${esc(c.tipo)}</td><td class="r num b">${brl(c.valor)}</td><td class="small">${fd(c.inicio)} → ${fd(c.fim)} ${c.status==="Assinado"&&d<=90?`<span class="pill ${d<0?"p-crit":d<=30?"p-crit":d<=60?"p-warn":"p-acc"}">${d<0?"vencido":d+"d"}</span>`:""}</td><td style="min-width:90px"><div class="bar"><i style="width:${Math.min(100,hp)}%;background:${hp>=80?"var(--crit)":"var(--accent)"}"></i></div><span class="xs muted num">${c.horasUsadas||0}/${c.horasPrev||0}h</span></td><td><span class="pill ${c.status==="Assinado"?"p-ok":c.status==="Em assinatura"?"p-warn":"p-mut"}">${c.status}</span></td><td>${ico("arrow")}</td></tr>`; })); }
function vContratos(){
  const allCts = contratosConsultoria();
  const L = allCts.filter(c => !fCt || (fCt==="vencer" ? contratoVigente(c)&&dias(c.fim)<=90 : c.status===fCt));
  const vig = allCts.filter(contratoVigente);
  const aVencer = vig.filter(c=>dias(c.fim)<=90);
  const aguard = allCts.filter(c=>c.status==="Em assinatura");
  return head("Contratos e financeiro","Contratos","Regras ativas: alertas 90/60/30 dias (R-C2), aditivo preserva versão (R-C3), consumo acima de 80% gera alerta (R-C4). Clique em um indicador para ver os detalhes.",`<button class="btn primary" data-act="contrato-novo">${ico("plus")} Contrato</button>`)
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Vigentes",vig.length,brlK(sum(vig,c=>c.valor))+" em carteira","file","",{act:"ct-kpi",k:"vigentes"})}${kpi("MRR",brlK(mrr(allCts)),"contratos recorrentes","money","g",{act:"ct-kpi",k:"mrr"})}${kpi("A vencer em 90 dias",aVencer.length,"gere a proposta de renovação","bell","warn",{act:"ct-kpi",k:"vencer"})}${kpi("Aguardando assinatura",aguard.length,"projetos só ativam após assinatura (R-C1)","lock","",{act:"ct-kpi",k:"assinatura"})}</div>
  <div class="chips" style="margin-bottom:12px">${[["","Todos"],["vencer","A vencer"],...STATUS_CONTRATO.map(s=>[s,s])].map(([k,l])=>`<button class="chip ${fCt===k?"on":""}" data-act="fct" data-v="${k}">${l}</button>`).join("")}</div>` + contratosTbl(L);
}
function abrirDrawerKpiContratos(tipo, replace){
  const allCts = contratosConsultoria();
  const vig = allCts.filter(contratoVigente);
  const abrir = (html) => { if (replace && typeof UX !== "undefined") { UX.next = {restorable:true, drawer:true, replace:true, keepStack:true}; modal(html, true); } else if (typeof uxDrawer === "function") uxDrawer(html, true); else modal(html, true); };
  const cab = (t, s) => typeof uxCabecalho === "function" ? uxCabecalho(t, s) : `<div class="row between"><div><h2>${t}</h2><p class="xs muted">${s}</p></div><button class="btn icon ghost" data-act="close">✕</button></div>`;
  const rowHoras = c => { const hp = c.horasPrev ? Math.round((c.horasUsadas||0)/c.horasPrev*100) : 0; return `<span class="xs num">${c.horasUsadas||0}/${c.horasPrev||0}h${c.horasPrev?` (${hp}%)`:""}</span>`; };
  const empNome = esc((S.tenant && S.tenant.nome) || "Consultoria ativa");

  if (tipo === "vigentes"){
    const tot = sum(vig, c => c.valor);
    const linhas = vig.map(c => {
      const d = dias(c.fim);
      return `<tr><td><b>${esc(c.numero)}</b><div class="xs muted">${esc(c.tipo||"—")}</div></td><td>${esc(cliNome(c.cliente))}</td><td class="r num b">${brl(c.valor)}</td><td class="small">${fd(c.inicio)} → ${fd(c.fim)}${d<=90?` <span class="pill ${d<=30?"p-crit":d<=60?"p-warn":"p-acc"}">${d}d</span>`:""}</td><td>${rowHoras(c)}</td><td class="r"><button class="btn sm" data-act="ux-go" data-r="contrato-${esc(c.id)}">Abrir ${ico("arrow",13)}</button></td></tr>`;
    });
    return abrir(`<div data-modal-guide="1">${cab("Contratos vigentes", `${empNome} · ${vig.length} contrato(s) assinado(s) dentro da vigência`)}
      <div class="banner info" style="margin:12px 0"><span><b>${vig.length} contrato(s) vigente(s)</b> somando <b>${brl(tot)}</b> em carteira${mrr(allCts)?` · MRR de <b>${brl(mrr(allCts))}/mês</b>`:""}.</span></div>
      ${tbl(["Contrato","Cliente",">Valor","Vigência","Horas",""], linhas, {empty:"Nenhum contrato vigente cadastrado nesta consultoria."})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="ct-kpi-filter" data-v="Assinado">Filtrar tabela por Assinado</button><button class="btn primary" data-act="contrato-novo">${ico("plus",14)} Novo contrato</button></div></div>`);
  }

  if (tipo === "mrr"){
    const rec = vig.filter(c => c.tipo === "Recorrente");
    const mrrTot = mrr(allCts);
    const linhas = rec.map(c => `<tr><td><b>${esc(c.numero)}</b><div class="xs muted">${esc(c.reajuste||"Sem reajuste")}${c.renovAuto?" · renovação auto":""}</div></td><td>${esc(cliNome(c.cliente))}</td><td class="r num b">${brl(c.mensal)}/mês</td><td class="r num muted">${brl(c.valor)}</td><td class="small">${fd(c.inicio)} → ${fd(c.fim)}</td><td class="r"><button class="btn sm" data-act="ux-go" data-r="contrato-${esc(c.id)}">Abrir ${ico("arrow",13)}</button></td></tr>`);
    return abrir(`<div data-modal-guide="1">${cab("Receita Recorrente Mensal (MRR)", `${empNome} · contratos recorrentes vigentes`)}
      <div class="banner ok" style="margin:12px 0"><span><b>MRR atual: ${brl(mrrTot)}/mês</b> (ARR estimado: <b>${brl(mrrTot*12)}/ano</b>) distribuído em <b>${rec.length} contrato(s) recorrente(s)</b>.</span></div>
      ${tbl(["Contrato","Cliente",">Mensalidade",">Valor total","Vigência",""], linhas, {empty:"Nenhum contrato recorrente vigente no momento."})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Fechar</button><button class="btn primary" data-act="contrato-novo">${ico("plus",14)} Novo contrato</button></div></div>`);
  }

  if (tipo === "vencer"){
    const venc = vig.filter(c => dias(c.fim) <= 90).sort((a,b) => String(a.fim||"").localeCompare(String(b.fim||"")));
    const crit = venc.filter(c => dias(c.fim) <= 30).length;
    const linhas = venc.map(c => {
      const d = dias(c.fim);
      return `<tr><td><b>${esc(c.numero)}</b><div class="xs muted">${esc(c.tipo||"—")}</div></td><td>${esc(cliNome(c.cliente))}</td><td class="small">${fd(c.fim)} <span class="pill ${d<=30?"p-crit":d<=60?"p-warn":"p-acc"}">${d}d</span></td><td class="r num b">${brl(c.valor)}</td><td class="r"><div class="row" style="justify-content:flex-end;gap:6px"><button class="btn sm primary" data-act="renovar" data-id="${esc(c.id)}">Renovar</button><button class="btn sm" data-act="ux-go" data-r="contrato-${esc(c.id)}">Abrir</button></div></td></tr>`;
    });
    return abrir(`<div data-modal-guide="1">${cab("Contratos a vencer em até 90 dias", `${empNome} · regra R-C2 (alertas 90/60/30 dias)`)}
      <div class="banner ${crit?"crit":"warn"}" style="margin:12px 0"><span><b>${venc.length} contrato(s)</b> vencem nos próximos 90 dias${crit?` (<b>${crit} em até 30 dias</b>)`:""}. Gere a proposta de renovação com antecedência para não interromper entregas.</span></div>
      ${tbl(["Contrato","Cliente","Vencimento",">Valor","Ações"], linhas, {empty:"Nenhum contrato vigente vencendo nos próximos 90 dias."})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="ct-kpi-filter" data-v="vencer">Filtrar tabela por A vencer</button><button class="btn" data-act="close">Fechar</button></div></div>`);
  }

  if (tipo === "assinatura"){
    const ag = allCts.filter(c => c.status === "Em assinatura");
    const linhas = ag.map(c => {
      const pend = (c.signatarios||[]).filter(s => s.status !== "Assinado").map(s => s.nome).join(", ") || "Pendente";
      return `<tr><td><b>${esc(c.numero)}</b><div class="xs muted">${esc(c.tipo||"—")}</div></td><td>${esc(cliNome(c.cliente))}</td><td class="r num b">${brl(c.valor)}</td><td class="small">${esc(pend)}</td><td class="r"><div class="row" style="justify-content:flex-end;gap:6px"><button class="btn sm green" data-act="ct-kpi-assinar" data-id="${esc(c.id)}">${ico("check",13)} Assinar</button><button class="btn sm" data-act="ux-go" data-r="contrato-${esc(c.id)}">Abrir</button></div></td></tr>`;
    });
    return abrir(`<div data-modal-guide="1">${cab("Contratos aguardando assinatura", `${empNome} · regra R-C1 (projetos ativam após assinatura)`)}
      <div class="banner warn" style="margin:12px 0"><span><b>${ag.length} contrato(s)</b> aguardando assinatura, totalizando <b>${brl(sum(ag,c=>c.valor))}</b>. Projetos vinculados ficam em planejamento até o registro da assinatura.</span></div>
      ${tbl(["Contrato","Cliente",">Valor","Signatários pendentes","Ações"], linhas, {empty:"Nenhum contrato aguardando assinatura no momento."})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="ct-kpi-filter" data-v="Em assinatura">Filtrar tabela por Em assinatura</button><button class="btn" data-act="close">Fechar</button></div></div>`);
  }
}
const SERV_OPTS_UNIQ = () => {
  const seen = new Set();
  return (S.servicos||[]).filter(s => { const k = String(s.nome||"").trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }).map(s => [s.id, s.nome]);
};
const CT_FIELDS = () => [{k:"cliente",l:"Cliente",t:"select",o:S.clientes.map(c=>[c.id,c.fantasia]),req:1},{k:"numero",l:"Número",req:1},{k:"tipo",l:"Tipo",t:"select",o:TIPOS_CONTRATO,blank:false},{k:"status",l:"Status",t:"select",o:STATUS_CONTRATO,blank:false},{k:"valor",l:"Valor total (R$)",t:"brl",req:1},{k:"mensal",l:"Mensalidade (se recorrente)",t:"brl"},{k:"inicio",l:"Início",t:"date",req:1},{k:"fim",l:"Fim",t:"date",req:1},{k:"horasPrev",l:"Horas previstas (HH:mm:ss)",t:"hms"},{k:"horasUsadas",l:"Horas consumidas (HH:mm:ss)",t:"hms"},{k:"reajuste",l:"Índice de reajuste",t:"select",o:["IPCA","IGP-M","INPC","Sem reajuste"]},{k:"renovAuto",l:"Renovação automática",t:"check"},{k:"multa",l:"Multa rescisória"},{k:"foro",l:"Foro"},{k:"sla",l:"SLA",full:1},{k:"lgpd",l:"Cláusula LGPD (papéis)",full:1},{k:"servicos",l:"Serviços contratados",t:"multi_combo",o:SERV_OPTS_UNIQ(),ph:"Buscar serviço por nome e clicar para adicionar...",help:"Digite para buscar ou selecione um ou mais serviços. Cada clique adiciona à lista abaixo."}];
function parcelasTbl(cts){ const P = (cts||[]).flatMap(c=>(c.parcelas||[]).map(p=>({...p,ct:c}))).sort((a,b)=>String(a.data||"").localeCompare(String(b.data||"")));
  return tbl(["Vencimento","Contrato","Marco",">Valor","NF","Status",""], P.map(p=>`<tr><td>${fd(p.data)}</td><td>${esc(p.ct.numero)}</td><td>${esc(p.marco)}</td><td class="r num b">${brl(p.valor)}</td><td>${esc(p.nf||"—")}</td><td><span class="pill ${p.status==="Pago"?"p-ok":p.status==="Atrasado"?"p-crit":"p-mut"}">${p.status}</span></td><td>${p.status!=="Pago"?`<button class="btn sm" data-act="parc-pagar" data-ct="${p.ct.id}" data-id="${p.id}">Marcar pago</button>`:""}</td></tr>`)); }
function vContrato(id){
  const c = S.contratos.find(x=>x.id===id); if (!c) return `<div class="empty">Contrato não encontrado.</div>`;
  const hp = c.horasPrev ? c.horasUsadas/c.horasPrev*100 : 0, d = dias(c.fim), pago = sum(c.parcelas.filter(p=>p.status==="Pago"),p=>p.valor);
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#contratos">Contratos</a> / ${esc(c.numero)}</div>`
  + head(esc(cliNome(c.cliente)), "Contrato "+esc(c.numero), `${esc(c.tipo)} · ${fd(c.inicio)} a ${fd(c.fim)} · reajuste ${esc(c.reajuste)}${c.renovAuto?" · renovação automática":""}`, `<button class="btn" data-act="contrato-edit" data-id="${id}">${ico("edit")} Editar</button><button class="btn" data-act="aditivo-novo" data-id="${id}">Aditivo</button><button class="btn primary" data-act="renovar" data-id="${id}">Gerar renovação</button>`)
  + (c.status==="Assinado"&&d<=90 ? `<div class="banner ${d<=30?"crit":"warn"}"><span><b>${d<0?"Contrato vencido":"Vence em "+d+" dias"}.</b> ${d<0?"Novos ciclos e avaliações estão bloqueados (RN-10).":"Gere a proposta de renovação para não interromper a entrega."}</span></div>` : "")
  + (hp>=80 ? `<div class="banner warn"><span><b>${pct(hp)} das horas consumidas</b> (R-C4). Avalie aditivo de escopo ou banco de horas.</span></div>` : "")
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Valor total",brl(c.valor),c.mensal?brl(c.mensal)+"/mês":"","money")}${kpi("Recebido",brl(pago),pct(pago/(c.valor||1)*100)+" do total","check","g")}${kpi("Consumo de horas",pct(hp),`${c.horasUsadas} de ${c.horasPrev}h`,"clock",hp>=80?"crit":"")}${kpi("Status",c.status,c.hash?"hash "+c.hash.slice(0,10)+"…":"sem registro de assinatura","lock",c.status==="Assinado"?"ok":"warn")}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Escopo e cláusulas</h3><div class="stack small" style="margin-top:8px"><div><b>Serviços:</b> ${c.servicos.map(s=>`<a href="#servico-${s}">${esc(servNome(s))}</a>`).join(", ")}</div><div><b>SLA:</b> ${esc(c.sla||"—")}</div><div><b>Multa:</b> ${esc(c.multa||"—")} · <b>Foro:</b> ${esc(c.foro||"—")}</div><div><b>LGPD:</b> ${esc(c.lgpd||"—")}</div><div><b>Confidencialidade:</b> cláusula padrão de sigilo de dados de colaboradores</div></div></div>
  <div class="card"><div class="card-h"><h3>Assinatura eletrônica</h3>${c.status!=="Assinado"?`<button class="btn sm green" data-act="assinar" data-id="${id}">${ico("check")} Registrar assinatura</button>`:""}</div>${c.signatarios.map(s=>`<div class="row between" style="padding:6px 0;border-top:1px solid var(--line)"><span class="row nowrap small">${avatar(s.nome)}${esc(s.nome)}</span><span class="pill ${s.status==="Assinado"?"p-ok":"p-warn"}">${s.status}</span></div>`).join("")}${c.hash?`<p class="xs muted" style="margin-top:8px;word-break:break-all">SHA-256: ${esc(c.hash)}</p>`:""}</div></div>
  <div class="card" style="margin-bottom:14px"><div class="card-h"><h3>Cronograma de faturamento</h3><button class="btn sm" data-act="parc-nova" data-id="${id}">${ico("plus")} Parcela</button></div>${parcelasTbl([c])}</div>
  <div class="card"><h3 style="margin-bottom:8px">Aditivos (versões preservadas)</h3>${tbl(["Data","Motivo",">Valor anterior",">Novo valor","Novo fim","Aprovador"], c.aditivos.map(a=>`<tr><td>${fd(a.data)}</td><td>${esc(a.motivo)}</td><td class="r num muted">${brl(a.anterior)}</td><td class="r num b">${brl(a.novoValor)}</td><td>${fd(a.novoFim)}</td><td>${esc(a.aprovador)}</td></tr>`),{empty:"Nenhum aditivo."})}</div>`;
}

/* ================= FINANCEIRO ================= */
function vFinanceiro(){
  const allCts = contratosConsultoria();
  const P = allCts.flatMap(c=>(c.parcelas||[]).map(p=>({...p,ct:c})));
  const rec = sum(P.filter(p=>p.status==="Pago"),p=>p.valor), aR = sum(P.filter(p=>p.status==="A vencer"),p=>p.valor), atr = sum(P.filter(p=>p.status==="Atrasado"),p=>p.valor);
  const rent = S.clientes.filter(c=>c.status==="Ativo").map(c=>{ const r = receitaCliente(c.id), cu = custoHorasCliente(c.id); return {c, r, cu, m: r ? (r-cu)/r*100 : 0}; });
  return head("Contratos e financeiro","Financeiro do consultor","A receber, recebido, inadimplência e rentabilidade por cliente. Clique em um indicador para ver os detalhes.","")
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Recebido",brlK(rec),"","check","ok",{act:"fin-kpi",k:"recebido"})}${kpi("A receber",brlK(aR),"","money","",{act:"fin-kpi",k:"receber"})}${kpi("Inadimplência",brlK(atr),pct(atr/(rec+atr||1)*100)+" do faturado","alert",atr?"crit":"ok",{act:"fin-kpi",k:"inadimplencia"})}${kpi("Margem média",pct(avg(rent.filter(x=>x.r).map(x=>x.m))),"receita − custo de horas","chart","g",{act:"fin-kpi",k:"margem"})}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3 style="margin-bottom:10px">Rentabilidade por cliente</h3>${chartBars(rent.map(x=>({l:x.c.fantasia,v:Math.max(0,Math.round(x.m)),c:x.m>=50?"var(--ok)":x.m>=30?"var(--warn)":"var(--crit)"})),{max:100,fmt:v=>v+"%",aria:"Margem por cliente"})}</div>
  <div class="card"><h3 style="margin-bottom:10px">Situação das parcelas</h3>${chartDonut([{l:"Pago",v:rec,c:"var(--ok)"},{l:"A vencer",v:aR,c:"var(--accent)"},{l:"Atrasado",v:atr,c:"var(--crit)"}],{fmt:brlK,center:brlK(rec+aR+atr).replace("R$ ",""),sub:"total"})}</div></div>`
  + `<h3 style="margin-bottom:8px">Parcelas</h3>` + parcelasTbl(allCts);
}
function abrirDrawerKpiFinanceiro(tipo, replace){
  const allCts = contratosConsultoria();
  const P = allCts.flatMap(c => (c.parcelas||[]).map(p => ({...p, ct:c}))).sort((a,b) => String(a.data||"").localeCompare(String(b.data||"")));
  const abrir = (html) => { if (replace && typeof UX !== "undefined") { UX.next = {restorable:true, drawer:true, replace:true, keepStack:true}; modal(html, true); } else if (typeof uxDrawer === "function") uxDrawer(html, true); else modal(html, true); };
  const cab = (t, s) => typeof uxCabecalho === "function" ? uxCabecalho(t, s) : `<div class="row between"><div><h2>${t}</h2><p class="xs muted">${s}</p></div><button class="btn icon ghost" data-act="close">✕</button></div>`;
  const empNome = esc((S.tenant && S.tenant.nome) || "Consultoria ativa");

  if (tipo === "recebido" || tipo === "receber" || tipo === "inadimplencia"){
    const map = {
      recebido: { st:"Pago", tit:"Parcelas recebidas", tone:"ok", empty:"Nenhuma parcela marcada como paga ainda." },
      receber: { st:"A vencer", tit:"Parcelas a receber", tone:"info", empty:"Nenhuma parcela a vencer cadastrada." },
      inadimplencia: { st:"Atrasado", tit:"Parcelas em inadimplência", tone:"crit", empty:"Nenhuma parcela em atraso nesta consultoria." }
    }[tipo];
    const list = P.filter(p => p.status === map.st);
    const tot = sum(list, p => p.valor);
    const linhas = list.map(p => `<tr><td>${fd(p.data)}</td><td><b>${esc(p.ct.numero)}</b><div class="xs muted">${esc(cliNome(p.ct.cliente))}</div></td><td class="small">${esc(p.marco||"—")}</td><td class="r num b">${brl(p.valor)}</td><td class="small">${esc(p.nf||"—")}</td><td class="r"><div class="row" style="justify-content:flex-end;gap:6px">${p.status!=="Pago"?`<button class="btn sm green" data-act="fin-parc-pagar" data-ct="${esc(p.ct.id)}" data-id="${esc(p.id)}" data-k="${esc(tipo)}">Marcar pago</button>`:""}<button class="btn sm" data-act="ux-go" data-r="contrato-${esc(p.ct.id)}">Contrato</button></div></td></tr>`);
    return abrir(`<div data-modal-guide="1">${cab(map.tit, `${empNome} · ${list.length} parcela(s)`)}
      <div class="banner ${map.tone}" style="margin:12px 0"><span><b>${list.length} parcela(s)</b> totalizando <b>${brl(tot)}</b>.</span></div>
      ${tbl(["Vencimento","Contrato / Cliente","Marco",">Valor","NF","Ações"], linhas, {empty:map.empty})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Fechar</button><button class="btn" data-act="ux-go" data-r="contratos">Ir para Contratos</button></div></div>`);
  }

  if (tipo === "margem"){
    const rent = S.clientes.filter(c => c.status === "Ativo").map(c => { const r = receitaCliente(c.id), cu = custoHorasCliente(c.id); return {c, r, cu, liq:r-cu, m: r ? (r-cu)/r*100 : 0}; }).sort((a,b) => b.m - a.m);
    const med = avg(rent.filter(x => x.r).map(x => x.m));
    const linhas = rent.map(x => `<tr><td><b>${esc(x.c.fantasia)}</b><div class="xs muted">${esc(x.c.segmento||"—")}</div></td><td class="r num">${brl(x.r)}</td><td class="r num muted">${brl(x.cu)}</td><td class="r num b">${brl(x.liq)}</td><td class="r"><span class="pill ${x.m>=50?"p-ok":x.m>=30?"p-warn":"p-crit"}">${pct(x.m)}</span></td><td class="r"><button class="btn sm" data-act="ux-go" data-r="cliente-${esc(x.c.id)}">Ficha 360°</button></td></tr>`);
    return abrir(`<div data-modal-guide="1">${cab("Rentabilidade e margem por cliente", `${empNome} · receita recebida menos custo de horas apontadas`)}
      <div class="banner info" style="margin:12px 0"><span><b>Margem média: ${pct(med)}</b> · Receita recebida: <b>${brl(sum(rent,x=>x.r))}</b> · Custo de horas: <b>${brl(sum(rent,x=>x.cu))}</b>.</span></div>
      ${tbl(["Cliente",">Receita",">Custo horas",">Líquido",">Margem",""], linhas, {empty:"Nenhum cliente ativo nesta consultoria."})}
      <div class="row between" style="margin-top:14px"><button class="btn" data-act="close">Fechar</button><button class="btn" data-act="ux-go" data-r="agenda">Ver apontamento de horas</button></div></div>`);
  }
}

/* ================= PROJETOS ================= */
function projCard(p){ const at = p.tarefas.filter(t=>t.status!=="Concluída"&&dias(t.venc)<0).length;
  return `<a class="kcard" href="#projeto-${p.id}" style="text-decoration:none;color:inherit;cursor:pointer" draggable="true" data-drag="${p.id}"><div class="row between"><span class="xs muted b">${esc(cliNome(p.cliente))}</span><span class="pill ${p.risco==="Alto"?"p-crit":p.risco==="Médio"?"p-warn":"p-ok"}">${p.risco}</span></div><div class="t">${esc(p.nome)}</div><div class="bar"><i style="width:${p.avanco}%"></i></div><div class="row between xs muted"><span class="num">${p.avanco}% · prazo ${fd(p.prazo)}</span>${at?`<span class="pill p-crit">${at} atrasada(s)</span>`:""}</div></a>`; }
function vProjetos(){
  const L = fc(S.projetos);
  return head("Projetos e atendimentos","Projetos","Kanban por fase. Arraste para mudar a fase; abra para tarefas, atas, horas e entregáveis.",`<button class="btn primary" data-act="proj-novo">${ico("plus")} Projeto</button>`)
  + `<div class="kanban">${FASES_PROJ.map(f=>{ const ps = L.filter(p=>p.fase===f); return `<div class="col" data-drop="proj" data-v="${f}"><h4>${f}<span class="pill p-mut">${ps.length}</span></h4>${ps.map(projCard).join("")}</div>`; }).join("")}</div>`;
}
let timer = null;
function vProjeto(id){
  const p = S.projetos.find(x=>x.id===id); if (!p) return `<div class="empty">Projeto não encontrado.</div>`;
  const hs = S.horas.filter(h=>h.projeto===id), ct = S.contratos.find(c=>c.id===p.contrato), ents = S.entregaveis.filter(e=>e.projeto===id);
  const running = timer && timer.p===id;
  return `<div class="crumbs" style="margin-bottom:8px"><a href="#projetos">Projetos</a> / ${esc(p.nome)}</div>`
  + head(esc(cliNome(p.cliente))+" · "+esc(servNome(p.servico)), esc(p.nome), `Contrato ${esc(ct?ct.numero:"—")} · responsável ${esc(p.resp)} · ${fd(p.inicio)} a ${fd(p.prazo)}`, `<button class="btn ${running?"danger":"green"}" data-act="timer" data-id="${id}">${ico(running?"stop":"play")} ${running?"Parar cronômetro":"Iniciar cronômetro"}</button><button class="btn" data-act="proj-edit" data-id="${id}">${ico("edit")} Editar</button>`)
  + (ct && ct.status!=="Assinado" ? `<div class="banner warn"><span><b>Contrato ainda não assinado.</b> Pela regra R-C1, o projeto fica em planejamento até a assinatura.</span></div>` : "")
  + `<div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><span class="small muted b">Avanço</span><span class="v num">${p.avanco}%</span><input type="range" min="0" max="100" step="5" value="${p.avanco}" data-act="proj-av" data-id="${id}" aria-label="Avanço do projeto"></div>${kpi("Fase",p.fase,"risco "+p.risco,"kanban")}${kpi("Horas apontadas",f1(sum(hs,h=>h.horas))+"h",f1(sum(hs.filter(h=>h.faturavel),h=>h.horas))+"h faturáveis","clock")}${kpi("Tarefas",`${p.tarefas.filter(t=>t.status==="Concluída").length}/${p.tarefas.length}`,"concluídas","check","g")}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><div class="card-h"><h3>Tarefas e checklist</h3><button class="btn sm" data-act="tar-nova" data-id="${id}">${ico("plus")} Tarefa</button></div>${p.tarefas.map(t=>{ const late = t.status!=="Concluída"&&dias(t.venc)<0; return `<div class="row nowrap" style="padding:8px 0;border-top:1px solid var(--line)"><input type="checkbox" ${t.status==="Concluída"?"checked":""} data-act="tar-check" data-p="${id}" data-id="${t.id}" aria-label="Concluir tarefa"><div style="flex:1;min-width:0"><div class="small b" style="${t.status==="Concluída"?"text-decoration:line-through;color:var(--muted)":""}">${esc(t.titulo)}</div><div class="xs muted">${esc(t.resp)} · ${fd(t.venc)} ${late?'<span class="pill p-crit">atrasada</span>':""}</div></div><span class="pill ${t.prio==="Alta"?"p-crit":t.prio==="Média"?"p-warn":"p-mut"}">${t.prio}</span></div>`; }).join("")||'<p class="small muted">Sem tarefas.</p>'}</div>
  <div class="card"><div class="card-h"><h3>Registro de atendimentos (atas)</h3><button class="btn sm" data-act="ata-nova" data-id="${id}">${ico("plus")} Ata</button></div><div class="timeline">${p.atas.map(a=>`<div class="ev"><div class="xs muted b">${fd(a.data)} · ${esc(a.tipo)} · ${a.duracao} min</div><div class="small">${esc(a.resumo)}</div><div class="xs"><b>Encaminhamentos:</b> ${esc(a.acoes)}</div></div>`).join("")||'<p class="small muted">Nenhuma ata registrada.</p>'}</div></div></div>
  <div class="grid g2"><div class="card"><div class="card-h"><h3>Entregáveis</h3><button class="btn sm" data-act="ent-novo" data-id="${id}">${ico("plus")} Entregável</button></div>${ents.map(e=>`<div class="row between" style="padding:7px 0;border-top:1px solid var(--line)"><div><div class="small b">${esc(e.nome)} <span class="tag">v${e.versao}</span></div><div class="xs muted">${fd(e.data)}${e.aprovador?" · aprovado por "+esc(e.aprovador):""}</div></div><span class="pill ${e.status==="Aprovado"?"p-ok":e.status==="Ajustes solicitados"?"p-crit":"p-warn"}">${esc(e.status)}</span></div>`).join("")||'<p class="small muted">Nenhum entregável.</p>'}</div>
  <div class="card"><div class="card-h"><h3>Apontamento de horas</h3><button class="btn sm" data-act="hora-nova" data-id="${id}">${ico("plus")} Horas</button></div>${tbl(["Data","Atividade",">Horas","Faturável"], hs.sort((a,b)=>b.data.localeCompare(a.data)).slice(0,8).map(h=>`<tr><td>${fd(h.data)}</td><td>${esc(h.desc)}</td><td class="r num">${f1(h.horas)}</td><td>${h.faturavel?'<span class="pill p-ok">Sim</span>':'<span class="pill p-mut">Não</span>'}</td></tr>`))}</div></div>`;
}

/* ================= AGENDA E HORAS ================= */
function vAgenda(){
  const dd = []; for (let i=0;i<14;i++) dd.push(addD(i));
  const ev = fc(S.agenda);
  const hs = fc(S.horas.map(h=>({...h,cliente:(S.projetos.find(p=>p.id===h.projeto)||{}).cliente}))).filter(h=>dias(h.data)>=-30);
  const fat = sum(hs.filter(h=>h.faturavel),h=>h.horas), tot = sum(hs,h=>h.horas);
  const porCli = S.clientes.map(c=>({l:c.fantasia,v:+f1(sum(hs.filter(h=>h.cliente===c.id),h=>h.horas)).replace(",",".")})).filter(x=>x.v);
  return head("Projetos e atendimentos","Agenda e apontamento de horas","Sessões, workshops, mentorias e horas por cliente. Sincronização com Google/Outlook via integração.",`<button class="btn" data-act="hora-nova">${ico("clock")} Lançar horas</button><button class="btn primary" data-act="ag-novo">${ico("plus")} Compromisso</button>`)
  + `<div class="grid g4" style="margin-bottom:14px">${kpi("Horas (30 dias)",f1(tot)+"h","","clock")}${kpi("Faturáveis",f1(fat)+"h",pct(fat/(tot||1)*100)+" do total","money","g")}${kpi("Utilização",pct(fat/132*100),"faturáveis ÷ 132h disponíveis","chart")}${kpi("Compromissos",ev.filter(a=>dias(a.data)>=0&&dias(a.data)<14).length,"próximos 14 dias","cal")}</div>
  <div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)" id="agGrid"><div class="card"><h3 style="margin-bottom:8px">Próximos 14 dias</h3>${dd.map(d=>{ const es = ev.filter(a=>a.data===d).sort((a,b)=>a.hora.localeCompare(b.hora)); if (!es.length) return ""; return `<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="xs b muted" style="text-transform:capitalize">${fdl(d)}${d===iso(HOJE)?' <span class="pill p-acc">hoje</span>':""}</div>${es.map(a=>`<div class="row nowrap" style="padding:5px 0"><b class="num small" style="width:44px">${a.hora}</b><span class="sem" style="background:${(CLI(a.cliente)||{}).cor||"var(--muted)"};color:${(CLI(a.cliente)||{}).cor||"var(--muted)"}"></span><div style="min-width:0;flex:1"><div class="small b">${esc(a.titulo)}</div><div class="xs muted">${esc(cliNome(a.cliente))} · ${esc(a.local)}</div></div><span class="tag">${esc(a.tipo)}</span><button class="btn sm ghost" data-act="ag-del" data-id="${a.id}" aria-label="Remover">${ico("trash",13)}</button></div>`).join("")}</div>`; }).join("") || '<p class="muted small">Sem compromissos.</p>'}</div>
  <div class="card"><h3 style="margin-bottom:10px">Horas por cliente (30 dias)</h3>${porCli.length?chartBars(porCli,{fmt:v=>f1(v)+"h",lw:150,aria:"Horas por cliente"}):'<p class="muted small">Sem horas.</p>'}</div></div>`;
}
