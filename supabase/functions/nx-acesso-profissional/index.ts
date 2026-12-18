// NexusConsulting · nx-acesso-profissional
// Módulo de Acesso do Profissional (v1.1) — Backend Edge Function
// Responsável por:
//  - Fechar ciclo calibrado, criar acessos_resultado (aguardando_gestor) e notificar gestores (E1)
//  - Processar aprovação do gestor -> gerar token único (hash SHA-256, 72h), definir período e enviar E5 (idempotente)
//  - Processar reprovação -> notificar RH/Consultor (E4), sem e-mail ao profissional
//  - Validar token e primeiro acesso (senha + termo LGPD + status ativo) com rate limit
//  - Solicitar novo link (token expirado com período válido, máx. 3 reenvios sem nova aprovação)
//  - Reenvio controlado, prorrogação (máx. 1/ciclo), revogação (encerra sessões + E7) e devolução ao gestor
//  - Jobs diários: expiração (E7), lembretes gestor (E2 48h/72h), escalonamento (E3 7d), aviso expiração (E6 5d) e lembrete profissional (E8 3d / 24h)
//  - Registro de visualizações (autoavaliação, PDI, resultados, PDF) no log imutável
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const fmtDateBR = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  return isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
};

// Rate limit em memória por IP + ação (janela de 60s)
const RL = new Map<string, { n: number; reset: number }>();
function checkRateLimit(key: string, maxReq = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const cur = RL.get(key);
  if (!cur || now > cur.reset) {
    RL.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  if (cur.n >= maxReq) return false;
  cur.n++;
  return true;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomTokenHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const MOTIVO_LABEL: Record<string, string> = {
  conversa_feedback: "Resultado exige conversa de feedback antes da liberação",
  inconsistencia_dados: "Inconsistência ou erro nos dados da avaliação",
  calibragem_pendente: "Calibragem pendente ou em revisão",
  afastamento_transicao: "Profissional em afastamento, transição ou desligamento",
  situacao_sensivel: "Situação disciplinar ou sensível em andamento",
  outro: "Outro",
};

// =====================================================================
// TEMPLATES DE E-MAIL (E1 a E8) — NUNCA incluir notas ou resultados!
// =====================================================================
function templateE1(vars: {
  nome_gestor: string;
  nome_ciclo: string;
  nome_cliente: string;
  qtd_liderados: number;
  liderados: Array<{ nome: string; cargo: string }>;
  dias_acesso: number;
  data_limite: string;
  link_painel_aprovacoes: string;
  nome_rh: string;
  email_rh: string;
  nome_consultoria: string;
  lembreteDias?: number;
}) {
  const isE2 = typeof vars.lembreteDias === "number" && vars.lembreteDias > 0;
  const subject = isE2
    ? `Lembrete: ${vars.qtd_liderados} aprovação(ões) pendente(s) – prazo ${vars.data_limite}`
    : `Ação necessária: aprovar a liberação de resultados de ${vars.qtd_liderados} liderado(s) – prazo ${vars.data_limite}`;

  const introE2 = isE2
    ? `Esta solicitação está aberta há ${vars.lembreteDias} dia(s) aguardando sua decisão. Sem decisão no prazo, o caso poderá ser escalonado.\n\n`
    : "";

  const listaTxt = vars.liderados.map((l) => `- ${l.nome} – ${l.cargo || "Profissional"}`).join("\n");
  const text = `Olá, ${vars.nome_gestor},

${introE2}O ciclo de avaliação "${vars.nome_ciclo}" da ${vars.nome_cliente} foi finalizado e calibrado.

Antes de os profissionais da sua equipe acessarem os próprios resultados, precisamos da sua aprovação.

LIDERADOS AGUARDANDO SUA DECISÃO (${vars.qtd_liderados})
${listaTxt}

O QUE ACONTECE DEPOIS DA SUA DECISÃO
- Se você aprovar: o profissional recebe um e-mail com link de acesso individual e passa a ver a própria Autoavaliação, o PDI e os resultados liberados, por ${vars.dias_acesso} dias.
- Se você reprovar: o profissional não recebe nada, e o RH é avisado para tratar o caso com você. Será necessário informar o motivo.

PRAZO PARA DECIDIR: ${vars.data_limite}
Sem decisão, nada será liberado, e enviaremos lembretes.

[ REVISAR E DECIDIR ] -> ${vars.link_painel_aprovacoes}

Boas práticas: prepare a conversa de devolutiva com cada liderado. O acesso aos resultados é pessoal e temporário.

Dúvidas? Fale com ${vars.nome_rh} (${vars.email_rh}).

Este e-mail não contém resultados. O link exige login e é pessoal.

${vars.nome_consultoria}`;

  const rowsHtml = vars.liderados
    .map(
      (l) =>
        `<tr><td style="padding:8px 10px;border-bottom:1px solid #e4e7ec;font-weight:600">${esc(l.nome)}</td><td style="padding:8px 10px;border-bottom:1px solid #e4e7ec;color:#475467">${esc(l.cargo || "Profissional")}</td></tr>`
    )
    .join("");

  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#101828;line-height:1.55">
  <h2 style="font-size:20px;margin:0 0 12px">${esc(subject)}</h2>
  <p>Olá, <b>${esc(vars.nome_gestor)}</b>,</p>
  ${isE2 ? `<div style="padding:10px 14px;border-radius:8px;background:#fffaeb;border:1px solid #fedf89;color:#b54708;margin:12px 0">Esta solicitação está aberta há <b>${vars.lembreteDias} dia(s)</b>. Sem decisão no prazo, a pendência será escalonada.</div>` : ""}
  <p>O ciclo de avaliação <b>"${esc(vars.nome_ciclo)}"</b> da <b>${esc(vars.nome_cliente)}</b> foi finalizado e calibrado. Antes de os profissionais da sua equipe acessarem os próprios resultados, precisamos da sua aprovação.</p>
  <h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:#475467;margin:18px 0 8px">Liderados aguardando sua decisão (${vars.qtd_liderados})</h3>
  <table style="width:100%;border-collapse:collapse;border:1px solid #e4e7ec;border-radius:8px;overflow:hidden;font-size:13px">
    <thead><tr style="background:#f9fafb"><th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e4e7ec">Profissional</th><th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e4e7ec">Cargo</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin:16px 0;padding:12px 14px;background:#f2f4f7;border-radius:8px;font-size:13px">
    <b>O que acontece depois da sua decisão:</b>
    <ul style="margin:6px 0 0;padding-left:18px">
      <li><b>Se você aprovar:</b> o profissional recebe um e-mail com link individual e passa a ver sua Autoavaliação, PDI e resultados liberados por <b>${vars.dias_acesso} dias</b>.</li>
      <li><b>Se você reprovar:</b> o profissional não recebe nada, e o RH é avisado para tratar o caso com você (motivo e justificativa obrigatórios).</li>
    </ul>
  </div>
  <p><b>Prazo para decidir:</b> ${esc(vars.data_limite)}. <i>Sem decisão, nada será liberado.</i></p>
  <p style="margin:22px 0"><a href="${esc(vars.link_painel_aprovacoes)}" style="background:#2563eb;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Revisar e decidir no painel</a></p>
  <p style="font-size:12px;color:#475467">Boas práticas: prepare a conversa de devolutiva com cada liderado. Dúvidas? Fale com ${esc(vars.nome_rh)} (${esc(vars.email_rh)}).</p>
  <p style="font-size:11px;color:#667085;border-top:1px solid #e4e7ec;padding-top:10px;margin-top:16px">Este e-mail não contém resultados. O botão leva ao painel autenticado e não executa aprovação/reprovação diretamente pelo e-mail. — ${esc(vars.nome_consultoria)}</p>
</div>`;

  return { subject, text, html };
}

function templateE3(vars: { nome_gestor: string; nome_ciclo: string; nome_cliente: string; qtd_pendentes: number; link_painel: string }) {
  const subject = `Escalonamento: ${vars.qtd_pendentes} aprovação(ões) sem decisão há 7 dias – ${vars.nome_ciclo}`;
  const text = `Atenção,\n\nExistem ${vars.qtd_pendentes} aprovação(ões) do gestor ${vars.nome_gestor} no ciclo "${vars.nome_ciclo}" (${vars.nome_cliente}) sem decisão há 7 dias.\nO silêncio nunca equivale a aprovação; os acessos permanecem bloqueados.\n\nAcesse o painel: ${vars.link_painel}\n\nEste e-mail não contém resultados.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><h2>${esc(subject)}</h2><p>Existem <b>${vars.qtd_pendentes}</b> aprovação(ões) sob responsabilidade de <b>${esc(vars.nome_gestor)}</b> no ciclo <b>"${esc(vars.nome_ciclo)}"</b> (${esc(vars.nome_cliente)}) sem decisão há 7 dias.</p><p>O silêncio nunca equivale a aprovação; nenhum resultado foi liberado.</p><p style="margin:20px 0"><a href="${esc(vars.link_painel)}" style="background:#d97706;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Abrir gestão de acessos</a></p><p style="font-size:11px;color:#667085">Este e-mail não contém resultados.</p></div>`;
  return { subject, text, html };
}

function templateE4(vars: { nome_gestor: string; nome_prof: string; nome_ciclo: string; nome_cliente: string; motivo: string; justificativa: string; rodada: number; escalonado: boolean; link_gestao: string }) {
  const subject = vars.escalonado
    ? `Escalonamento (3ª rodada): reprovação de ${vars.nome_prof} – ${vars.nome_ciclo}`
    : `Reprovação registrada: ${vars.nome_prof} – ${vars.nome_ciclo}`;
  const motivoTxt = MOTIVO_LABEL[vars.motivo] || vars.motivo;
  const text = `Olá,\n\nO gestor ${vars.nome_gestor} reprovou a liberação de acesso de ${vars.nome_prof} no ciclo "${vars.nome_ciclo}" (${vars.nome_cliente}).\nRodada: ${vars.rodada}${vars.escalonado ? " (ESCALONADO ao superior e RH)" : ""}\nMotivo: ${motivoTxt}\nJustificativa: ${vars.justificativa}\n\nO profissional NÃO recebeu nenhum e-mail e não vê esta justificativa.\nTrate a pendência em até 5 dias úteis: ${vars.link_gestao}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><h2>${esc(subject)}</h2><p><b>Gestor:</b> ${esc(vars.nome_gestor)}<br><b>Profissional:</b> ${esc(vars.nome_prof)}<br><b>Ciclo:</b> ${esc(vars.nome_ciclo)} (${esc(vars.nome_cliente)})<br><b>Rodada:</b> ${vars.rodada}${vars.escalonado ? ' <span style="color:#b91c1c;font-weight:bold">(ESCALONADO — 3ª rodada)</span>' : ""}</p><div style="padding:12px;border-radius:8px;background:#fef3f2;border:1px solid #fecdca;margin:14px 0"><b>Motivo:</b> ${esc(motivoTxt)}<br><b>Justificativa:</b> ${esc(vars.justificativa)}</div><p style="font-size:13px;color:#475467">O profissional <b>não</b> recebeu nenhuma mensagem e não tem acesso a esta justificativa.</p><p style="margin:20px 0"><a href="${esc(vars.link_gestao)}" style="background:#2563eb;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Tratar pendência no painel</a></p></div>`;
  return { subject, text, html };
}

function templateE5(vars: { nome_prof: string; nome_ciclo: string; nome_cliente: string; dias_acesso: number; data_fim: string; incluir_resultados: boolean; link_primeiro_acesso: string; email_rh: string }) {
  const subject = `Seu acesso à avaliação "${vars.nome_ciclo}" foi liberado`;
  const conteudo = vars.incluir_resultados ? "sua Autoavaliação, seu PDI e seus Resultados consolidados" : "sua Autoavaliação e seu PDI";
  const text = `Olá, ${vars.nome_prof},\n\nSeu gestor aprovou a liberação do seu acesso referente ao ciclo "${vars.nome_ciclo}" (${vars.nome_cliente}).\nVocê poderá consultar ${conteudo} até ${vars.data_fim} (${vars.dias_acesso} dias).\n\nLink pessoal de uso único (válido por 72h):\n${vars.link_primeiro_acesso}\n\nNo primeiro acesso, defina sua senha e aceite o termo de ciência (LGPD).\nDúvidas: ${vars.email_rh}\n\nEste e-mail não contém notas ou resultados.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828;line-height:1.55"><h2>${esc(subject)}</h2><p>Olá, <b>${esc(vars.nome_prof)}</b>,</p><p>Seu gestor aprovou a liberação do seu acesso referente ao ciclo <b>"${esc(vars.nome_ciclo)}"</b> (${esc(vars.nome_cliente)}).</p><p>Você poderá visualizar <b>${esc(conteudo)}</b> até <b>${esc(vars.data_fim)}</b> (${vars.dias_acesso} dias).</p><p style="margin:22px 0"><a href="${esc(vars.link_primeiro_acesso)}" style="background:#16a34a;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Acessar meus resultados</a></p><p style="font-size:12px;color:#475467">Este link é pessoal, de uso único e válido por <b>72 horas</b>. No primeiro acesso você definirá sua senha e aceitará o termo LGPD.</p><p style="font-size:11px;color:#667085">Dúvidas: ${esc(vars.email_rh)}. Este e-mail não contém notas ou resultados.</p></div>`;
  return { subject, text, html };
}

function templateE6(vars: { nome_prof: string; nome_ciclo: string; data_fim: string; link_portal: string; email_rh: string }) {
  const subject = `Seu acesso à avaliação "${vars.nome_ciclo}" expira em 5 dias`;
  const text = `Olá, ${vars.nome_prof},\n\nSeu período de acesso ao ciclo "${vars.nome_ciclo}" se encerra em ${vars.data_fim}.\nAcesse seus resultados antes do prazo: ${vars.link_portal}\nDúvidas: ${vars.email_rh}\n\nEste e-mail não contém notas ou resultados.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><h2>${esc(subject)}</h2><p>Olá, <b>${esc(vars.nome_prof)}</b>,</p><p>Seu acesso aos resultados do ciclo <b>"${esc(vars.nome_ciclo)}"</b> termina em <b>${esc(vars.data_fim)}</b>.</p><p style="margin:20px 0"><a href="${esc(vars.link_portal)}" style="background:#2563eb;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Acessar plataforma</a></p><p style="font-size:11px;color:#667085">Dúvidas: ${esc(vars.email_rh)}. Este e-mail não contém notas ou resultados.</p></div>`;
  return { subject, text, html };
}

function templateE7(vars: { nome_prof: string; nome_ciclo: string; motivo: string; semUso?: boolean; email_rh: string }) {
  const subject = vars.semUso
    ? `Acesso expirou sem uso: ${vars.nome_prof} – ${vars.nome_ciclo}`
    : `Acesso encerrado – ${vars.nome_ciclo}`;
  const text = vars.semUso
    ? `O acesso de ${vars.nome_prof} ao ciclo "${vars.nome_ciclo}" expirou sem nenhum login registrado (status: expirado_sem_uso). Para reabrir, utilize a Gestão de Acessos.`
    : `Olá, ${vars.nome_prof},\n\nInformamos que o seu período de acesso aos resultados do ciclo "${vars.nome_ciclo}" foi encerrado (${vars.motivo}).\nEm caso de dúvidas, contate o RH: ${vars.email_rh}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><h2>${esc(subject)}</h2><p>${esc(text).replace(/\n/g, "<br>")}</p></div>`;
  return { subject, text, html };
}

function templateE8(vars: { nome_prof: string; nome_ciclo: string; data_fim: string; link_acesso: string; email_rh: string }) {
  const subject = `Seu acesso à avaliação está disponível até ${vars.data_fim}`;
  const text = `Olá, ${vars.nome_prof},\n\nLembrete: seu acesso aos resultados do ciclo "${vars.nome_ciclo}" já foi liberado e fica disponível até ${vars.data_fim}.\nUse seu link de acesso antes que o prazo expire: ${vars.link_acesso}\nDúvidas: ${vars.email_rh}\n\nEste e-mail não contém notas ou resultados.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><h2>${esc(subject)}</h2><p>Olá, <b>${esc(vars.nome_prof)}</b>,</p><p>Seu acesso aos resultados do ciclo <b>"${esc(vars.nome_ciclo)}"</b> está disponível até <b>${esc(vars.data_fim)}</b>. Lembre-se de ativar seu link antes do vencimento.</p><p style="margin:20px 0"><a href="${esc(vars.link_acesso)}" style="background:#16a34a;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Acessar agora</a></p><p style="font-size:11px;color:#667085">Dúvidas: ${esc(vars.email_rh)}. Este e-mail não contém notas ou resultados.</p></div>`;
  return { subject, text, html };
}

async function enviarEmailResend(
  apiKey: string | undefined,
  from: string,
  to: string[],
  tpl: { subject: string; text: string; html: string },
  idempotencyKey: string
): Promise<{ ok: boolean; erro?: string }> {
  const dests = [...new Set(to.map((e) => String(e || "").trim().toLowerCase()).filter((e) => e.includes("@")))];
  if (!dests.length) return { ok: false, erro: "Nenhum destinatário válido" };
  if (!apiKey) return { ok: false, erro: "RESEND_API_KEY não configurada" };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.slice(0, 128),
      },
      body: JSON.stringify({ from, to: dests, subject: tpl.subject, text: tpl.text, html: tpl.html }),
    });
    if (!r.ok) return { ok: false, erro: `${r.status} ${(await r.text()).slice(0, 250)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: String((e as Error).message ?? e) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const sbUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const emailFrom = Deno.env.get("EMAIL_FROM") ?? "NexusConsulting <nao-responda@nexusia.work>";
  const appUrl = (Deno.env.get("APP_BASE_URL") ?? "https://rh.carlossilvajr.com.br").replace(/\/+$/, "");

  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0").split(",")[0].trim();
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 250);
  const authHeader = req.headers.get("Authorization") ?? "";

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }
  const action = String(body.action ?? "");
  const sbAdmin = createClient(sbUrl, srvKey, { auth: { persistSession: false } });

  // Helper: cliente autenticado com o JWT do chamador
  const sbUser = () =>
    createClient(sbUrl, anonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });

  // Helper: emitir token 72h + vincular/criar auth.users (role = profissional) + enviar E5
  async function emitirLiberacaoE5(acessoId: string, isReenvio = false, motivoReenvio = "") {
    const { data: ar, error: arErr } = await sbAdmin
      .from("acessos_resultado")
      .select("*, clients(nome_fantasia, email), cycles(nome, dias_acesso), employees!acessos_resultado_profissional_id_fkey(id, nome, email, user_id)")
      .eq("id", acessoId)
      .single();
    if (arErr || !ar) throw new Error("Registro de acesso não encontrado");
    if (!ar.aprovado_em || !ar.aprovado_por) throw new Error("Liberação exige aprovação do gestor registrada");
    if (!isReenvio && ar.status !== "aprovado") throw new Error(`Status inválido para liberação: ${ar.status}`);

    const prof = ar.employees;
    if (!prof?.email) throw new Error("Profissional sem e-mail cadastrado");

    // Cria ou vincula usuário Auth com role = profissional
    let userId: string | null = ar.user_id || prof.user_id || null;
    if (!userId) {
      const { data: created, error: cErr } = await sbAdmin.auth.admin.createUser({
        email: prof.email.trim().toLowerCase(),
        email_confirm: true,
        password: randomTokenHex(18),
        user_metadata: {
          tenant_id: ar.tenant_id,
          perfil: "profissional",
          nome: prof.nome,
          client_ids: [ar.cliente_id],
        },
      });
      if (cErr) {
        // Se já existe em auth.users, localizar pelo profile
        const { data: existingProf } = await sbAdmin
          .from("profiles")
          .select("id")
          .eq("email", prof.email.trim().toLowerCase())
          .maybeSingle();
        if (existingProf?.id) userId = existingProf.id;
        else throw new Error("Não foi possível provisionar usuário do profissional: " + cErr.message);
      } else {
        userId = created.user.id;
      }
      await sbAdmin.from("employees").update({ user_id: userId }).eq("id", prof.id);
    }

    const rawToken = randomTokenHex(32);
    const tokenHash = await sha256Hex(rawToken);
    const now = new Date();
    const tokenExp = new Date(now.getTime() + 72 * 3600 * 1000);
    const diasAcesso = ar.dias_acesso || ar.cycles?.dias_acesso || 30;
    const accessStart = ar.access_start ? new Date(ar.access_start) : now;
    const accessEnd = ar.access_end && new Date(ar.access_end) > now
      ? new Date(ar.access_end)
      : new Date(now.getTime() + diasAcesso * 86400 * 1000);

    const upd: Record<string, unknown> = {
      user_id: userId,
      status: "liberado",
      access_start: accessStart.toISOString(),
      access_end: accessEnd.toISOString(),
      token_hash: tokenHash,
      token_expira_em: tokenExp.toISOString(),
      token_usado_em: null,
    };
    if (isReenvio) upd.reenvios_count = (ar.reenvios_count || 0) + 1;

    const { error: uErr } = await sbAdmin.from("acessos_resultado").update(upd).eq("id", acessoId);
    if (uErr) throw new Error(uErr.message);

    await sbAdmin.rpc("registrar_log_acesso", {
      p_acesso_id: acessoId,
      p_evento: isReenvio ? "token_reenviado" : "token_gerado",
      p_status_anterior: ar.status,
      p_status_novo: "liberado",
      p_ator_papel: "sistema",
      p_motivo: motivoReenvio || null,
      p_detalhes: { token_expira_em: tokenExp.toISOString(), access_end: accessEnd.toISOString() },
    });

    const link = `${appUrl}/#primeiro-acesso?t=${rawToken}`;
    const tpl = templateE5({
      nome_prof: prof.nome,
      nome_ciclo: ar.cycles?.nome || "Avaliação de Desempenho",
      nome_cliente: ar.clients?.nome_fantasia || "Empresa",
      dias_acesso: diasAcesso,
      data_fim: fmtDateBR(accessEnd),
      incluir_resultados: ar.incluir_resultados !== false,
      link_primeiro_acesso: link,
      email_rh: ar.clients?.email || "rh@empresa.com",
    });

    const idemKey = `e5-${acessoId}-${isReenvio ? "r" + ((ar.reenvios_count || 0) + 1) : "init"}`;
    const sent = await enviarEmailResend(resendKey, emailFrom, [prof.email], tpl, idemKey);

    await sbAdmin.rpc("registrar_log_acesso", {
      p_acesso_id: acessoId,
      p_evento: sent.ok ? "email_enviado" : "email_falhou",
      p_status_anterior: "liberado",
      p_status_novo: "liberado",
      p_ator_papel: "sistema",
      p_detalhes: { template: "E5", reenvio: isReenvio, erro: sent.erro || null },
    });

    return { ok: true, email_enviado: sent.ok, erro_email: sent.erro || null, access_end: accessEnd.toISOString() };
  }

  // =====================================================================
  // AÇÕES PÚBLICAS (rate-limited): validar_token, primeiro_acesso, solicitar_novo_link
  // =====================================================================
  if (action === "validar_token") {
    if (!checkRateLimit(`val:${ip}`, 20, 60_000)) return json({ error: "Muitas tentativas. Aguarde um minuto." }, 429);
    const token = String(body.token ?? "").trim();
    if (!token || token.length < 32) return json({ ok: false, codigo: "TOKEN_INVALIDO", mensagem: "Link de acesso inválido." }, 400);
    const hash = await sha256Hex(token);
    const { data: ar } = await sbAdmin
      .from("acessos_resultado")
      .select("id, status, access_start, access_end, token_expira_em, token_usado_em, reenvios_count, cycles(nome), clients(nome_fantasia, email), employees!acessos_resultado_profissional_id_fkey(nome, email)")
      .eq("token_hash", hash)
      .maybeSingle();

    if (!ar) return json({ ok: false, codigo: "TOKEN_INVALIDO", mensagem: "Link inválido ou já utilizado." }, 404);
    const now = new Date();
    if (ar.token_usado_em) return json({ ok: false, codigo: "TOKEN_USADO", mensagem: "Este link já foi utilizado. Faça login com seu e-mail e senha." }, 410);
    if (ar.status === "revogado") return json({ ok: false, codigo: "REVOGADO", mensagem: "Seu acesso foi revogado. Entre em contato com o RH." }, 403);
    if (ar.access_end && now > new Date(ar.access_end)) {
      return json({ ok: false, codigo: "PERIODO_EXPIRADO", mensagem: "Seu período de acesso expirou", email_rh: ar.clients?.email || "" }, 403);
    }
    if (ar.token_expira_em && now > new Date(ar.token_expira_em)) {
      await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: ar.id, p_evento: "token_expirado", p_ator_papel: "profissional", p_ip: ip, p_user_agent: ua });
      return json({
        ok: false,
        codigo: "TOKEN_EXPIRADO_PERIODO_VALIDO",
        mensagem: "O link de 72h expirou, mas seu período de acesso ainda está válido.",
        pode_reenviar: (ar.reenvios_count || 0) < 3,
        reenvios_restantes: Math.max(0, 3 - (ar.reenvios_count || 0)),
        acesso_id: ar.id,
        email_rh: ar.clients?.email || "",
      }, 410);
    }
    return json({
      ok: true,
      acesso_id: ar.id,
      nome: ar.employees?.nome || "",
      email: ar.employees?.email || "",
      ciclo: ar.cycles?.nome || "",
      cliente: ar.clients?.nome_fantasia || "",
      access_end: ar.access_end,
    });
  }

  if (action === "solicitar_novo_link") {
    if (!checkRateLimit(`reenv:${ip}`, 5, 60_000)) return json({ error: "Muitas tentativas. Aguarde um minuto." }, 429);
    const token = String(body.token ?? "").trim();
    if (!token) return json({ error: "Token anterior obrigatório." }, 400);
    const hash = await sha256Hex(token);
    const { data: ar } = await sbAdmin
      .from("acessos_resultado")
      .select("id, status, access_end, token_usado_em, reenvios_count, aprovado_em, aprovado_por")
      .eq("token_hash", hash)
      .maybeSingle();
    if (!ar) return json({ error: "Solicitação inválida." }, 404);
    if (ar.token_usado_em) return json({ error: "Link já utilizado. Faça login normalmente." }, 409);
    if (!ar.aprovado_em || !ar.aprovado_por) return json({ error: "Acesso sem aprovação válida." }, 403);
    if (!ar.access_end || new Date() > new Date(ar.access_end)) return json({ error: "Seu período de acesso expirou" }, 403);
    if ((ar.reenvios_count || 0) >= 3) {
      return json({ error: "Limite de 3 reenvios automáticos atingido. Solicite ao RH ou Consultor." }, 429);
    }
    const res = await emitirLiberacaoE5(ar.id, true, "auto_reenvio_token_expirado");
    return json(res);
  }

  if (action === "primeiro_acesso") {
    if (!checkRateLimit(`pa:${ip}`, 10, 60_000)) return json({ error: "Muitas tentativas. Aguarde um minuto." }, 429);
    const token = String(body.token ?? "").trim();
    const senha = String(body.senha ?? "");
    const termoAceito = body.termo_aceito === true;
    if (!token || senha.length < 8) return json({ error: "Informe uma senha com pelo menos 8 caracteres." }, 422);
    if (!termoAceito) return json({ error: "O aceite do termo de ciência (LGPD) é obrigatório." }, 422);

    const hash = await sha256Hex(token);
    const { data: ar } = await sbAdmin
      .from("acessos_resultado")
      .select("id, user_id, status, access_start, access_end, token_expira_em, token_usado_em, aprovado_em, aprovado_por, employees!acessos_resultado_profissional_id_fkey(email)")
      .eq("token_hash", hash)
      .maybeSingle();
    if (!ar || !ar.user_id) return json({ error: "Link inválido ou expirado." }, 404);
    if (ar.status !== "liberado" || ar.token_usado_em) return json({ error: "Este link já foi utilizado." }, 410);
    if (!ar.aprovado_em || !ar.aprovado_por) return json({ error: "Acesso sem aprovação do gestor." }, 403);
    const now = new Date();
    if (!ar.access_end || now > new Date(ar.access_end)) return json({ error: "Seu período de acesso expirou" }, 403);
    if (!ar.token_expira_em || now > new Date(ar.token_expira_em)) return json({ error: "Link expirado. Solicite um novo link." }, 410);

    const { error: pwErr } = await sbAdmin.auth.admin.updateUserById(ar.user_id, { password: senha, email_confirm: true });
    if (pwErr) return json({ error: "Erro ao definir senha: " + pwErr.message }, 500);

    const { error: upErr } = await sbAdmin
      .from("acessos_resultado")
      .update({ status: "ativo", token_usado_em: now.toISOString(), termo_aceito_em: now.toISOString(), token_hash: null })
      .eq("id", ar.id);
    if (upErr) return json({ error: upErr.message }, 500);

    await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: ar.id, p_evento: "termo_aceito", p_status_anterior: "liberado", p_status_novo: "ativo", p_ator_papel: "profissional", p_ip: ip, p_user_agent: ua });
    await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: ar.id, p_evento: "primeiro_login", p_status_anterior: "liberado", p_status_novo: "ativo", p_ator_papel: "profissional", p_ip: ip, p_user_agent: ua });

    return json({ ok: true, email: ar.employees?.email || "" });
  }

  // =====================================================================
  // JOBS DIÁRIOS (service_role ou admin global)
  // =====================================================================
  if (action === "executar_jobs_diarios") {
    const bearer = authHeader.replace(/^Bearer\s+/i, "");
    if (bearer !== srvKey) return json({ error: "Restrito ao agendador (service_role)." }, 403);

    const now = new Date();
    // 1. Expirar acessos vencidos e enviar E7
    const { data: vencidos } = await sbAdmin
      .from("acessos_resultado")
      .select("id, user_id, status, token_usado_em, clients(email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome, email), gestor:employees!acessos_resultado_gestor_id_fkey(email)")
      .in("status", ["liberado", "ativo"])
      .lt("access_end", now.toISOString());

    await sbAdmin.rpc("expirar_acessos_diario");

    let e7Sent = 0;
    for (const a of vencidos ?? []) {
      const semUso = a.status === "liberado" && !a.token_usado_em;
      if (a.user_id) {
        try { await sbAdmin.auth.admin.signOut(a.user_id, "global"); } catch { /* ignore */ }
      }
      const dests = semUso
        ? [a.clients?.email, a.gestor?.email].filter(Boolean) as string[]
        : [a.employees?.email, a.clients?.email].filter(Boolean) as string[];
      const tpl = templateE7({
        nome_prof: a.employees?.nome || "Profissional",
        nome_ciclo: a.cycles?.nome || "Avaliação",
        motivo: "Prazo de acesso encerrado",
        semUso,
        email_rh: a.clients?.email || "",
      });
      const r = await enviarEmailResend(resendKey, emailFrom, dests, tpl, `e7-${a.id}`);
      if (r.ok) e7Sent++;
    }

    // 2. E2 (lembrete 48h e depois a cada 72h) e E3 (escalonamento 7 dias)
    const { data: pendentes } = await sbAdmin
      .from("acessos_resultado")
      .select("id, ciclo_id, gestor_id, criado_em, ultimo_lembrete_gestor, lembretes_gestor_count, escalonado_em, prazo_decisao, dias_acesso, clients(nome_fantasia, email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome, cargo), gestor:employees!acessos_resultado_gestor_id_fkey(nome, email)")
      .eq("status", "aguardando_gestor");

    let e2Sent = 0, e3Sent = 0;
    for (const p of pendentes ?? []) {
      const idadeH = (now.getTime() - new Date(p.criado_em).getTime()) / 3600_000;
      const desdeUltH = p.ultimo_lembrete_gestor ? (now.getTime() - new Date(p.ultimo_lembrete_gestor).getTime()) / 3600_000 : idadeH;
      if (idadeH >= 168 && !p.escalonado_em) {
        const tpl3 = templateE3({
          nome_gestor: p.gestor?.nome || "Gestor",
          nome_ciclo: p.cycles?.nome || "Avaliação",
          nome_cliente: p.clients?.nome_fantasia || "Empresa",
          qtd_pendentes: 1,
          link_painel: `${appUrl}/#gestao-acessos`,
        });
        const r = await enviarEmailResend(resendKey, emailFrom, [p.clients?.email || ""].filter(Boolean), tpl3, `e3-${p.id}`);
        if (r.ok) {
          e3Sent++;
          await sbAdmin.from("acessos_resultado").update({ escalonado_em: now.toISOString() }).eq("id", p.id);
          await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: p.id, p_evento: "escalonado", p_ator_papel: "sistema" });
        }
      } else if ((p.lembretes_gestor_count === 0 && idadeH >= 48) || (p.lembretes_gestor_count > 0 && desdeUltH >= 72)) {
        const tpl2 = templateE1({
          nome_gestor: p.gestor?.nome || "Gestor",
          nome_ciclo: p.cycles?.nome || "Avaliação",
          nome_cliente: p.clients?.nome_fantasia || "Empresa",
          qtd_liderados: 1,
          liderados: [{ nome: p.employees?.nome || "", cargo: p.employees?.cargo || "" }],
          dias_acesso: p.dias_acesso || 30,
          data_limite: fmtDateBR(p.prazo_decisao),
          link_painel_aprovacoes: `${appUrl}/#aprovacoes`,
          nome_rh: "RH",
          email_rh: p.clients?.email || "",
          nome_consultoria: "NexusConsulting",
          lembreteDias: Math.floor(idadeH / 24),
        });
        const r = await enviarEmailResend(resendKey, emailFrom, [p.gestor?.email || ""].filter(Boolean), tpl2, `e2-${p.id}-${p.lembretes_gestor_count + 1}`);
        if (r.ok) {
          e2Sent++;
          await sbAdmin.from("acessos_resultado").update({ ultimo_lembrete_gestor: now.toISOString(), lembretes_gestor_count: (p.lembretes_gestor_count || 0) + 1 }).eq("id", p.id);
          await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: p.id, p_evento: "lembrete_gestor", p_ator_papel: "sistema" });
        }
      }
    }

    // 3. E6 (5 dias antes de expirar) e E8 (3 dias após E5 / 24h antes do fim do token)
    const em5d = new Date(now.getTime() + 5 * 86400_000).toISOString();
    const { data: e6Rows } = await sbAdmin
      .from("acessos_resultado")
      .select("id, access_end, clients(email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome, email)")
      .in("status", ["liberado", "ativo"])
      .is("aviso_e6_enviado_em", null)
      .lte("access_end", em5d)
      .gt("access_end", now.toISOString());

    let e6Sent = 0;
    for (const a of e6Rows ?? []) {
      const tpl = templateE6({ nome_prof: a.employees?.nome || "", nome_ciclo: a.cycles?.nome || "", data_fim: fmtDateBR(a.access_end), link_portal: `${appUrl}/#prof-home`, email_rh: a.clients?.email || "" });
      const r = await enviarEmailResend(resendKey, emailFrom, [a.employees?.email || ""].filter(Boolean), tpl, `e6-${a.id}`);
      if (r.ok) {
        e6Sent++;
        await sbAdmin.from("acessos_resultado").update({ aviso_e6_enviado_em: now.toISOString() }).eq("id", a.id);
      }
    }

    const { data: e8Rows } = await sbAdmin
      .from("acessos_resultado")
      .select("id, access_start, access_end, token_expira_em, lembrete_e8_3d_em, lembrete_e8_24h_em, clients(email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome, email)")
      .eq("status", "liberado")
      .is("token_usado_em", null);

    let e8Sent = 0;
    for (const a of e8Rows ?? []) {
      const faltaTokenH = a.token_expira_em ? (new Date(a.token_expira_em).getTime() - now.getTime()) / 3600_000 : 999;
      const desdeLibH = a.access_start ? (now.getTime() - new Date(a.access_start).getTime()) / 3600_000 : 0;
      const send24h = !a.lembrete_e8_24h_em && faltaTokenH > 0 && faltaTokenH <= 24;
      const send3d = !a.lembrete_e8_3d_em && desdeLibH >= 72;
      if (send24h || send3d) {
        const tpl = templateE8({ nome_prof: a.employees?.nome || "", nome_ciclo: a.cycles?.nome || "", data_fim: fmtDateBR(a.access_end), link_acesso: `${appUrl}/#prof-home`, email_rh: a.clients?.email || "" });
        const r = await enviarEmailResend(resendKey, emailFrom, [a.employees?.email || ""].filter(Boolean), tpl, `e8-${a.id}-${send24h ? "24h" : "3d"}`);
        if (r.ok) {
          e8Sent++;
          await sbAdmin.from("acessos_resultado").update(send24h ? { lembrete_e8_24h_em: now.toISOString() } : { lembrete_e8_3d_em: now.toISOString() }).eq("id", a.id);
        }
      }
    }

    return json({ ok: true, e7Sent, e2Sent, e3Sent, e6Sent, e8Sent });
  }

  // =====================================================================
  // AÇÕES AUTENTICADAS
  // =====================================================================
  if (!/^Bearer\s+\S+/i.test(authHeader)) return json({ error: "Autenticação obrigatória." }, 401);
  const client = sbUser();

  if (action === "fechar_ciclo_e_notificar_gestores") {
    const cicloId = String(body.ciclo_id ?? "");
    if (!cicloId) return json({ error: "ciclo_id obrigatório." }, 400);
    const { data: openRes, error: openErr } = await client.rpc("abrir_acessos_ciclo_calibrado", { p_ciclo: cicloId });
    if (openErr) return json({ error: openErr.message }, 403);

    // Agrupa pendentes por gestor e envia E1 (sem resultados no corpo)
    const { data: pends } = await sbAdmin
      .from("acessos_resultado")
      .select("id, gestor_id, prazo_decisao, dias_acesso, clients(nome_fantasia, email), cycles(nome), tenants(nome), employees!acessos_resultado_profissional_id_fkey(nome, cargo), gestor:employees!acessos_resultado_gestor_id_fkey(nome, email)")
      .eq("ciclo_id", cicloId)
      .eq("status", "aguardando_gestor");

    const porGestor = new Map<string, typeof pends>();
    for (const p of pends ?? []) {
      const list = porGestor.get(p.gestor_id) ?? [];
      list.push(p);
      porGestor.set(p.gestor_id, list);
    }

    let gestoresNotificados = 0;
    for (const [gid, lista] of porGestor.entries()) {
      const first = lista![0];
      const tpl = templateE1({
        nome_gestor: first.gestor?.nome || "Gestor",
        nome_ciclo: first.cycles?.nome || "Avaliação",
        nome_cliente: first.clients?.nome_fantasia || "Empresa",
        qtd_liderados: lista!.length,
        liderados: lista!.map((x) => ({ nome: x.employees?.nome || "", cargo: x.employees?.cargo || "" })),
        dias_acesso: first.dias_acesso || 30,
        data_limite: fmtDateBR(first.prazo_decisao),
        link_painel_aprovacoes: `${appUrl}/#aprovacoes`,
        nome_rh: "RH",
        email_rh: first.clients?.email || "",
        nome_consultoria: first.tenants?.nome || "NexusConsulting",
      });
      const sent = await enviarEmailResend(resendKey, emailFrom, [first.gestor?.email || ""].filter(Boolean), tpl, `e1-${cicloId}-${gid}`);
      if (sent.ok) gestoresNotificados++;
      for (const item of lista!) {
        await sbAdmin.rpc("registrar_log_acesso", {
          p_acesso_id: item.id,
          p_evento: sent.ok ? "notificado_gestor" : "email_falhou",
          p_status_anterior: "aguardando_gestor",
          p_status_novo: "aguardando_gestor",
          p_ator_papel: "sistema",
          p_detalhes: { template: "E1", erro: sent.erro || null },
        });
      }
    }

    return json({ ok: true, ...openRes, gestores_notificados: gestoresNotificados });
  }

  if (action === "decidir") {
    const acessoId = String(body.acesso_id ?? "");
    const decisao = String(body.decisao ?? "");
    const motivo = body.motivo ? String(body.motivo) : null;
    const justificativa = body.justificativa ? String(body.justificativa) : null;

    if (decisao === "reprovar" && (!motivo || !justificativa || justificativa.trim().length < 30)) {
      return json({ error: "Motivo padronizado e justificativa com no mínimo 30 caracteres são obrigatórios." }, 422);
    }

    const { data: dec, error: decErr } = await client.rpc("decidir_acesso", {
      p_acesso: acessoId,
      p_decisao: decisao,
      p_motivo: motivo,
      p_justificativa: justificativa,
    });
    if (decErr) return json({ error: decErr.message }, 422);

    if (decisao === "aprovar") {
      try {
        const lib = await emitirLiberacaoE5(acessoId, false);
        return json({ ok: true, decisao: "aprovar", ...lib });
      } catch (e) {
        return json({ error: String((e as Error).message ?? e) }, 500);
      }
    }

    // Reprovação -> notifica RH/Consultor (E4); NUNCA envia e-mail ao profissional
    const { data: ar } = await sbAdmin
      .from("acessos_resultado")
      .select("reprovacoes_count, clients(nome_fantasia, email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome), gestor:employees!acessos_resultado_gestor_id_fkey(nome)")
      .eq("id", acessoId)
      .single();
    if (ar?.clients?.email) {
      const tpl4 = templateE4({
        nome_gestor: ar.gestor?.nome || "Gestor",
        nome_prof: ar.employees?.nome || "Profissional",
        nome_ciclo: ar.cycles?.nome || "Avaliação",
        nome_cliente: ar.clients?.nome_fantasia || "Empresa",
        motivo: motivo || "outro",
        justificativa: justificativa || "",
        rodada: ar.reprovacoes_count || 1,
        escalonado: (ar.reprovacoes_count || 1) >= 3,
        link_gestao: `${appUrl}/#gestao-acessos`,
      });
      await enviarEmailResend(resendKey, emailFrom, [ar.clients.email], tpl4, `e4-${acessoId}-r${ar.reprovacoes_count || 1}`);
    }
    return json({ ok: true, decisao: "reprovar", ...dec });
  }

  if (action === "reenviar_e5") {
    const acessoId = String(body.acesso_id ?? "");
    const { data: ar } = await client.from("acessos_resultado").select("id, cliente_id, status").eq("id", acessoId).maybeSingle();
    if (!ar) return json({ error: "Acesso não encontrado ou sem permissão." }, 403);
    const { data: isRh } = await client.rpc("eh_rh_ou_consultor", { p_cliente: ar.cliente_id });
    if (!isRh) return json({ error: "Apenas RH ou Consultor podem reenviar E5." }, 403);
    const res = await emitirLiberacaoE5(acessoId, true, "reenvio_rh_consultor");
    return json(res);
  }

  if (action === "revogar") {
    const acessoId = String(body.acesso_id ?? "");
    const motivo = String(body.motivo ?? "");
    const { data: rev, error: revErr } = await client.rpc("revogar_acesso_resultado", { p_acesso: acessoId, p_motivo: motivo });
    if (revErr) return json({ error: revErr.message }, 422);
    if (rev?.user_id) {
      try { await sbAdmin.auth.admin.signOut(rev.user_id, "global"); } catch { /* ignore */ }
    }
    const { data: ar } = await sbAdmin
      .from("acessos_resultado")
      .select("clients(email), cycles(nome), employees!acessos_resultado_profissional_id_fkey(nome, email)")
      .eq("id", acessoId)
      .single();
    if (ar) {
      const tpl = templateE7({
        nome_prof: ar.employees?.nome || "",
        nome_ciclo: ar.cycles?.nome || "",
        motivo: "Revogado pelo RH/Consultor",
        email_rh: ar.clients?.email || "",
      });
      await enviarEmailResend(resendKey, emailFrom, [ar.employees?.email || "", ar.clients?.email || ""].filter(Boolean), tpl, `e7-rev-${acessoId}`);
    }
    return json({ ok: true, ...rev });
  }

  if (action === "prorrogar") {
    const acessoId = String(body.acesso_id ?? "");
    const dias = Number(body.dias ?? 15);
    const justificativa = String(body.justificativa ?? "");
    const { data: pr, error: prErr } = await client.rpc("prorrogar_acesso_resultado", { p_acesso: acessoId, p_dias: dias, p_justificativa: justificativa });
    if (prErr) return json({ error: prErr.message }, 422);
    if (body.reenviar_email) {
      await emitirLiberacaoE5(acessoId, true, "prorrogacao");
    }
    return json({ ok: true, ...pr });
  }

  if (action === "devolver_gestor") {
    const acessoId = String(body.acesso_id ?? "");
    const justificativa = String(body.justificativa ?? "");
    const { data: dv, error: dvErr } = await client.rpc("devolver_acesso_ao_gestor", { p_acesso: acessoId, p_justificativa: justificativa });
    if (dvErr) return json({ error: dvErr.message }, 422);
    return json({ ok: true, ...dv });
  }

  if (action === "registrar_visualizacao") {
    const acessoId = String(body.acesso_id ?? "");
    const tipo = String(body.tipo ?? "");
    const permitidos = ["visualizou_autoavaliacao", "visualizou_pdi", "visualizou_resultados", "baixou_pdf"];
    if (!permitidos.includes(tipo)) return json({ error: "Evento de visualização inválido." }, 400);
    const { data: ar } = await client.from("acessos_resultado").select("id, status").eq("id", acessoId).maybeSingle();
    if (!ar) return json({ error: "Acesso inválido." }, 403);
    await sbAdmin.rpc("registrar_log_acesso", { p_acesso_id: ar.id, p_evento: tipo, p_status_anterior: ar.status, p_status_novo: ar.status, p_ator_papel: "profissional", p_ip: ip, p_user_agent: ua });
    return json({ ok: true });
  }

  return json({ error: `Ação desconhecida: ${action}` }, 400);
});
