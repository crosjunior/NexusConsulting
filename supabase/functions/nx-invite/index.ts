// NexusConsulting · nx-invite
// Envia convites de pesquisa/avaliação por e-mail (Resend) para pessoas ou e-mails de setor.
// Segurança: exige usuário autenticado da equipe da consultoria (is_staff); o registro em invite_log
// é feito com o token do próprio usuário, então o RLS garante o isolamento por consultoria.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

type Dest = { email: string; nome?: string; setor?: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "RESEND_API_KEY não configurada" }, 503);
  const from = Deno.env.get("EMAIL_FROM") ?? "NexusConsulting <nao-responda@nexusia.work>";
  const auth = req.headers.get("Authorization") ?? "";
  if (!/^Bearer\s+\S+/i.test(auth)) return json({ error: "Faça login para enviar convites." }, 401);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: auth } },
  });
  const { data: staff, error: sErr } = await sb.rpc("is_staff");
  if (sErr || staff !== true) return json({ error: "Apenas a equipe da consultoria pode enviar convites." }, 403);
  const { data: tenant } = await sb.rpc("current_tenant");
  if (!tenant) return json({ error: "Usuário sem consultoria ativa." }, 403);

  let b: { destinos?: Dest[]; link?: string; titulo?: string; mensagem?: string; prazo?: string; remetente?: string; referencia?: string };
  try { b = await req.json(); } catch (_) { return json({ error: "JSON inválido." }, 400); }
  const link = String(b.link ?? "");
  if (!/^https:\/\/[^\s"'<>]+$/.test(link)) return json({ error: "Link inválido (precisa ser https)." }, 400);
  const destinos = (Array.isArray(b.destinos) ? b.destinos : [])
    .map((d) => ({ email: String(d.email ?? "").trim().toLowerCase(), nome: String(d.nome ?? "").slice(0, 120), setor: String(d.setor ?? "").slice(0, 120) }))
    .filter((d) => EMAIL_RE.test(d.email));
  const unicos = [...new Map(destinos.map((d) => [d.email, d])).values()];
  if (!unicos.length) return json({ error: "Nenhum e-mail válido." }, 400);
  if (unicos.length > 200) return json({ error: "Máximo de 200 destinatários por envio." }, 400);

  const titulo = String(b.titulo ?? "Pesquisa").slice(0, 160);
  const msg = String(b.mensagem ?? "").slice(0, 2000);
  const prazo = String(b.prazo ?? "").slice(0, 40);
  const rem = String(b.remetente ?? "").slice(0, 120);

  let enviados = 0, erros = 0;
  const log: Record<string, unknown>[] = [];
  for (const d of unicos) {
    const saud = d.setor && !d.nome ? `Olá, equipe ${esc(d.setor)}!` : `Olá${d.nome ? ", " + esc(d.nome.split(" ")[0]) : ""}!`;
    const setorNota = d.setor
      ? `<p style="font-size:13px;color:#667085">Este convite foi enviado para o e-mail do setor <b>${esc(d.setor)}</b>. Repasse o link a todas as pessoas do setor — cada uma responde individualmente.</p>`
      : "";
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">
      <h2 style="font-size:20px">${esc(titulo)}</h2><p>${saud}</p>
      ${msg ? `<p style="white-space:pre-line">${esc(msg)}</p>` : ""}
      <p style="margin:24px 0"><a href="${esc(link)}" style="background:#465fff;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Responder agora</a></p>
      ${prazo ? `<p style="font-size:13px">Prazo: <b>${esc(prazo)}</b></p>` : ""}
      ${setorNota}
      <p style="font-size:12px;color:#98a2b3">Se o botão não funcionar, copie este endereço: ${esc(link)}</p>
      ${rem ? `<p style="font-size:12px;color:#98a2b3">Enviado por ${esc(rem)} via NexusConsulting.</p>` : ""}</div>`;
    let status = "enviado", erro: string | null = null;
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [d.email], subject: titulo, html }),
      });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
      enviados++;
    } catch (e) {
      status = "erro"; erro = String((e as Error).message ?? e); erros++;
    }
    log.push({ tenant_id: tenant, canal: "email", destino: d.email, nome: d.nome || null, setor: d.setor || null, link, referencia: b.referencia ?? null, status, erro });
  }
  await sb.from("invite_log").insert(log);
  return json({ ok: true, enviados, erros });
});
