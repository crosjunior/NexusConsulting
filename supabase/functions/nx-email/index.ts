// NexusConsulting · nx-email
// Envia os e-mails pendentes da fila public.email_outbox via Resend.
// Chamado pela página pública após concluir um diagnóstico ({response_id}).
// Só envia mensagens já geradas pelo banco (public_submit), então não aceita conteúdo do chamador.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "RESEND_API_KEY não configurada" }, 503);
  const from = Deno.env.get("EMAIL_FROM") ?? "NexusConsulting <nao-responda@nexusia.work>";

  let responseId: string | null = null;
  try {
    const b = await req.json();
    if (b && typeof b.response_id === "string" && /^[0-9a-f-]{36}$/i.test(b.response_id)) responseId = b.response_id;
  } catch (_) { /* corpo vazio: processa a fila */ }

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let q = sb.from("email_outbox").select("id, para, assunto, html, tentativas")
    .eq("status", "pendente").lt("tentativas", 5).order("created_at").limit(20);
  if (responseId) q = q.eq("response_id", responseId);
  const { data: fila, error } = await q;
  if (error) return json({ error: error.message }, 500);

  let enviados = 0, erros = 0;
  for (const m of fila ?? []) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `nx-${m.id}` },
        body: JSON.stringify({ from, to: [m.para], subject: m.assunto, html: m.html }),
      });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
      await sb.from("email_outbox").update({ status: "enviado", enviado_em: new Date().toISOString(), tentativas: m.tentativas + 1, erro: null }).eq("id", m.id);
      enviados++;
    } catch (e) {
      const t = m.tentativas + 1;
      await sb.from("email_outbox").update({ status: t >= 5 ? "erro" : "pendente", tentativas: t, erro: String((e as Error).message ?? e).slice(0, 500) }).eq("id", m.id);
      erros++;
    }
  }
  return json({ enviados, erros });
});
