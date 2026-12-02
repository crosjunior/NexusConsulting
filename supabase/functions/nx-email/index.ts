// NexusConsulting · nx-email
// Envia os e-mails pendentes da fila public.email_outbox via Resend.
// Segurança:
//  - Chamada pública (anônima) só pode disparar e-mails de um response_id recém-criado.
//  - Processamento em lote (sem response_id) exige token de service_role ou admin global autenticado.
//  - Usa claim atômico (nx_claim_email_outbox / FOR UPDATE SKIP LOCKED) para evitar disparos duplicados.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "RESEND_API_KEY não configurada" }, 503);
  const from = Deno.env.get("EMAIL_FROM") ?? "NexusConsulting <nao-responda@nexusia.work>";
  const sbUrl = Deno.env.get("SUPABASE_URL")!;
  const srvKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  let responseId: string | null = null;
  try {
    const b = await req.json();
    if (b && typeof b.response_id === "string" && UUID_RE.test(b.response_id)) {
      responseId = b.response_id;
    }
  } catch (_) { /* corpo vazio */ }

  const sb = createClient(sbUrl, srvKey, { auth: { persistSession: false } });

  // Sem response_id, apenas service_role ou administrador global autenticado pode drenar a fila
  if (!responseId) {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Informe response_id ou autentique-se." }, 401);
    if (token !== srvKey) {
      const { data: who, error: whoErr } = await sb.auth.getUser(token);
      const email = who?.user?.email?.toLowerCase();
      if (whoErr || !email || !who.user?.email_confirmed_at) {
        return json({ error: "Sessão inválida." }, 401);
      }
      const { data: adm } = await sb.from("platform_admins").select("email").eq("email", email).maybeSingle();
      if (!adm) return json({ error: "Acesso restrito." }, 403);
    }
  } else {
    // Chamada por response_id: só permite respostas criadas nos últimos 15 minutos
    const { data: resp, error: rErr } = await sb
      .from("public_responses")
      .select("id, created_at")
      .eq("id", responseId)
      .maybeSingle();
    if (rErr || !resp) return json({ error: "Resposta não encontrada." }, 404);
    const ageMs = Date.now() - new Date(resp.created_at).getTime();
    if (ageMs > 15 * 60 * 1000) return json({ ok: true, enviados: 0, erros: 0 });
  }

  // Claim atômico (FOR UPDATE SKIP LOCKED) com fallback seguro caso migration 009 ainda não tenha sido aplicada
  let fila: Array<{ id: string; para: string; assunto: string; html: string; tentativas: number }> = [];
  const claimed = await sb.rpc("nx_claim_email_outbox", { p_response_id: responseId, p_limit: 20 });
  if (!claimed.error && Array.isArray(claimed.data)) {
    fila = claimed.data;
  } else {
    let q = sb.from("email_outbox")
      .select("id, para, assunto, html, tentativas")
      .eq("status", "pendente")
      .lt("tentativas", 5)
      .order("created_at")
      .limit(20);
    if (responseId) q = q.eq("response_id", responseId);
    const { data, error } = await q;
    if (error) return json({ error: "Erro ao consultar fila de e-mails." }, 500);
    fila = data ?? [];
  }

  let enviados = 0, erros = 0;
  for (const m of fila) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `nx-${m.id}`,
        },
        body: JSON.stringify({ from, to: [m.para], subject: m.assunto, html: m.html }),
      });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
      await sb.from("email_outbox")
        .update({ status: "enviado", enviado_em: new Date().toISOString(), tentativas: m.tentativas + 1, erro: null })
        .eq("id", m.id);
      enviados++;
    } catch (e) {
      const t = m.tentativas + 1;
      await sb.from("email_outbox")
        .update({
          status: t >= 5 ? "erro" : "pendente",
          tentativas: t,
          erro: String((e as Error).message ?? e).slice(0, 500),
        })
        .eq("id", m.id);
      erros++;
    }
  }
  return json({ ok: true, enviados, erros });
});
