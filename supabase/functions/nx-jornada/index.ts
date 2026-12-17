// NexusConsulting · nx-jornada
// Envia a fila de e-mails das Jornadas (convites, lembretes, confirmações e devolutivas) pelo Resend,
// em lotes de até 100 por requisição (API batch). Pode ser chamada pela plataforma logo após
// enfileirar e pelo agendamento a cada 10 minutos; o "claim" atômico evita envios duplicados.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "RESEND_API_KEY não configurada" }, 503);
  const from = Deno.env.get("EMAIL_FROM") ?? "NexusConsulting <nao-responda@nexusia.work>";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const inicio = Date.now();
  let enviados = 0, erros = 0, lotes = 0;
  // até ~45 s por chamada e no máximo 10 lotes (1.000 e-mails); o restante segue no próximo ciclo
  while (Date.now() - inicio < 45000 && lotes < 10) {
    const { data: fila, error } = await sb.rpc("nx_claim_jornada_outbox", { p_limit: 100 });
    if (error) return json({ error: error.message }, 500);
    if (!fila || !fila.length) break;
    lotes++;
    const payload = fila.map((e: { para: string; assunto: string; html: string }) => ({ from, to: [e.para], subject: e.assunto, html: e.html }));
    let ok = false, msg = "";
    try {
      const r = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      ok = r.ok; if (!ok) msg = `${r.status} ${(await r.text()).slice(0, 300)}`;
      if (r.status === 429) await new Promise((res) => setTimeout(res, 1500));
    } catch (e) { msg = String((e as Error).message ?? e); }
    const ids = fila.map((e: { id: string }) => e.id);
    if (ok) {
      await sb.from("email_outbox").update({ status: "enviado", enviado_em: new Date().toISOString(), erro: null }).in("id", ids);
      enviados += ids.length;
    } else {
      // volta para a fila (o claim incrementa tentativas; após 5 vira erro definitivo)
      const esgotados = fila.filter((e: { tentativas: number }) => e.tentativas >= 5).map((e: { id: string }) => e.id);
      const retentar = ids.filter((id: string) => !esgotados.includes(id));
      if (retentar.length) await sb.from("email_outbox").update({ status: "pendente", erro: msg }).in("id", retentar);
      if (esgotados.length) await sb.from("email_outbox").update({ status: "erro", erro: msg }).in("id", esgotados);
      erros += ids.length;
      break;
    }
    await new Promise((res) => setTimeout(res, 600)); // respeita o limite de requisições do Resend
  }
  return json({ ok: true, enviados, erros, lotes });
});
