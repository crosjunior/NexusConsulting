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

type Dest = { email: string; nome?: string; code?: string; direct_link?: string };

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
    .map((d) => ({
      email: String(d.email ?? "").trim().toLowerCase(),
      nome: String(d.nome ?? "").slice(0, 120),
      code: String(d.code ?? "").trim().toUpperCase().slice(0, 32),
      direct_link: String(d.direct_link ?? "").trim(),
    }))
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
    const destLink = /^https:\/\/[^\s"'<>]+$/.test(d.direct_link) ? d.direct_link : link;
    const saud = `Olá${d.nome && d.nome !== d.email ? ", " + esc(d.nome.split(" ")[0]) : ""}!`;
    const codeBox = d.code
      ? `<div style="margin:20px 0;padding:16px 20px;border-radius:10px;background:#f2f4f7;border:1px solid #d0d5dd;text-align:center">
           <div style="font-size:12px;color:#475467;text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px">Seu código único de acesso</div>
           <div style="font-size:24px;font-weight:800;letter-spacing:.14em;color:#101828;font-family:monospace">${esc(d.code)}</div>
           <div style="font-size:12px;color:#667085;margin-top:6px">Uso único, vinculado ao e-mail <b>${esc(d.email)}</b>. Ao clicar no botão abaixo o acesso é preenchido automaticamente.</div>
         </div>`
      : "";
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">
      <h2 style="font-size:20px">${esc(titulo)}</h2><p>${saud}</p>
      ${msg ? `<p style="white-space:pre-line">${esc(msg)}</p>` : ""}
      ${codeBox}
      <p style="margin:24px 0"><a href="${esc(destLink)}" style="background:#465fff;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Responder agora</a></p>
      ${prazo ? `<p style="font-size:13px">Prazo: <b>${esc(prazo)}</b></p>` : ""}
      <p style="font-size:12px;color:#98a2b3">Se o botão não funcionar, copie este endereço: ${esc(destLink)}</p>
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
    log.push({ tenant_id: tenant, canal: "email", destino: d.email, nome: d.nome || null, setor: null, link: destLink, referencia: b.referencia ?? null, status, erro });
  }
  await sb.from("invite_log").insert(log);
  return json({ ok: true, enviados, erros });
});
