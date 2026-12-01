// NexusConsulting · nx-admin-users
// Gestão de usuários de toda a plataforma, restrita ao administrador global (tabela platform_admins).
// Ações: listar, criar, editar, remover, redefinir_senha.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const PERFIS = ["dono", "consultor", "analista", "gestor", "respondente", "rh_cliente"];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeRedirect(raw: unknown): string | undefined {
  const s = String(raw ?? "").trim();
  if (!s) return undefined;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || (u.protocol === "http:" && u.hostname === "localhost")) return u.toString();
  } catch (_) { /* inválido */ }
  return undefined;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // 1) quem está chamando precisa ser admin global com e-mail confirmado
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Faça login." }, 401);
  const { data: who, error: whoErr } = await adm.auth.getUser(token);
  const me = who?.user;
  if (whoErr || !me?.email) return json({ error: "Sessão inválida. Entre novamente." }, 401);
  const { data: ok, error: admErr } = await adm.from("platform_admins").select("email").eq("email", me.email.toLowerCase()).maybeSingle();
  if (admErr || !ok || !me.email_confirmed_at) return json({ error: "Acesso restrito ao administrador da plataforma." }, 403);

  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch (_) { /* vazio */ }
  const acao = String(b.acao ?? "listar");
  const audit = async (tenant: string | null, acaoTxt: string, resumo: string, antes: unknown = null, depois: unknown = null) => {
    if (!tenant) return;
    await adm.from("audit_events").insert({ tenant_id: tenant, user_id: me.id, usuario: me.email, perfil: "admin global", acao: acaoTxt, entidade: "usuarios", resumo, antes, depois });
  };

  try {
    if (acao === "listar") {
      // Pagina todos os usuários sem truncar em 1000
      const allUsers: Array<{ id: string; email?: string; user_metadata?: Record<string, unknown>; email_confirmed_at?: string | null; last_sign_in_at?: string | null; created_at?: string }> = [];
      for (let page = 1; page <= 20; page++) {
        const { data: lu, error: e1 } = await adm.auth.admin.listUsers({ page, perPage: 1000 });
        if (e1) throw e1;
        const batch = lu?.users ?? [];
        allUsers.push(...batch);
        if (batch.length < 1000) break;
      }

      const [rProfs, rTens, rAdmins, rConv] = await Promise.all([
        adm.from("profiles").select("id, nome, email, perfil, ativo, tenant_id"),
        adm.from("tenants").select("id, nome").order("nome"),
        adm.from("platform_admins").select("email"),
        adm.from("tenant_invites").select("email, tenant_id, perfil, usado_em, created_at").is("usado_em", null),
      ]);
      if (rProfs.error) throw rProfs.error;
      if (rTens.error) throw rTens.error;
      if (rAdmins.error) throw rAdmins.error;
      if (rConv.error) throw rConv.error;

      const pm = new Map((rProfs.data ?? []).map((p) => [p.id, p]));
      const tm = new Map((rTens.data ?? []).map((t) => [t.id, t.nome]));
      const am = new Set((rAdmins.data ?? []).map((a) => a.email));
      const usuarios = allUsers.map((u) => {
        const p = pm.get(u.id);
        return {
          id: u.id, email: u.email, nome: p?.nome ?? String(u.user_metadata?.nome ?? ""),
          perfil: p?.perfil ?? null, ativo: p?.ativo ?? false,
          tenant_id: p?.tenant_id ?? null, empresa: p ? tm.get(p.tenant_id) ?? "" : "",
          confirmado: !!u.email_confirmed_at, ultimo_acesso: u.last_sign_in_at, criado_em: u.created_at,
          admin_global: am.has((u.email ?? "").toLowerCase()), eu: u.id === me.id,
        };
      }).sort((a, b) => (a.empresa + a.nome).localeCompare(b.empresa + b.nome));
      return json({
        usuarios,
        empresas: rTens.data ?? [],
        convites: (rConv.data ?? []).map((c) => ({ ...c, empresa: tm.get(c.tenant_id) ?? "" })),
      });
    }

    if (acao === "criar") {
      const email = String(b.email ?? "").trim().toLowerCase(), nome = String(b.nome ?? "").trim(), perfil = String(b.perfil ?? "consultor");
      const senha = b.senha ? String(b.senha) : "", novaEmpresa = String(b.nova_empresa ?? "").trim();
      let tenant = b.tenant_id ? String(b.tenant_id) : "";
      let createdTenantId: string | null = null;
      if (!EMAIL.test(email)) return json({ error: "Informe um e-mail válido." }, 400);
      if (!nome) return json({ error: "Informe o nome." }, 400);
      if (!PERFIS.includes(perfil)) return json({ error: "Perfil inválido." }, 400);
      if (senha && senha.length < 8) return json({ error: "A senha precisa ter pelo menos 8 caracteres." }, 400);
      if (novaEmpresa) {
        const { data: t, error } = await adm.from("tenants").insert({ nome: novaEmpresa, consultor_principal: nome }).select("id").single();
        if (error) throw error;
        tenant = t.id;
        createdTenantId = t.id;
        const { error: seedErr } = await adm.rpc("seed_tenant_defaults", { t: tenant });
        if (seedErr) {
          await adm.from("tenants").delete().eq("id", createdTenantId);
          throw seedErr;
        }
      }
      if (!UUID.test(tenant)) return json({ error: "Escolha a empresa." }, 400);
      const { error: ei } = await adm.from("tenant_invites").upsert({ email, tenant_id: tenant, perfil, usado_em: null });
      if (ei) {
        if (createdTenantId) await adm.from("tenants").delete().eq("id", createdTenantId);
        throw ei;
      }
      const redirectTo = safeRedirect(b.redirect);
      const r = senha
        ? await adm.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome, trocar_senha: b.trocar_senha !== false } })
        : await adm.auth.admin.inviteUserByEmail(email, { data: { nome }, redirectTo });
      if (r.error) {
        await adm.from("tenant_invites").delete().eq("email", email).is("usado_em", null);
        if (createdTenantId) await adm.from("tenants").delete().eq("id", createdTenantId);
        throw r.error;
      }
      await audit(tenant, "Admin global criou usuário", `${nome} <${email}> · ${perfil}${novaEmpresa ? " · nova empresa " + novaEmpresa : ""}`);
      return json({ ok: true, id: r.data.user?.id, convite_enviado: !senha });
    }

    const uid = String(b.user_id ?? "");
    if (!UUID.test(uid)) return json({ error: "Usuário inválido." }, 400);
    const { data: antes, error: antesErr } = await adm.from("profiles").select("nome, perfil, tenant_id, ativo, email").eq("id", uid).maybeSingle();
    if (antesErr) throw antesErr;

    if (acao === "editar") {
      const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof b.nome === "string" && b.nome.trim()) upd.nome = b.nome.trim();
      if (typeof b.perfil === "string") { if (!PERFIS.includes(b.perfil)) return json({ error: "Perfil inválido." }, 400); upd.perfil = b.perfil; upd.todos_clientes = ["dono", "consultor", "analista"].includes(b.perfil); }
      if (typeof b.tenant_id === "string" && b.tenant_id) { if (!UUID.test(b.tenant_id)) return json({ error: "Empresa inválida." }, 400); upd.tenant_id = b.tenant_id; }
      if (typeof b.ativo === "boolean") { if (uid === me.id && !b.ativo) return json({ error: "Você não pode desativar a própria conta." }, 400); upd.ativo = b.ativo; }
      if (antes) {
        const { error } = await adm.from("profiles").update(upd).eq("id", uid); if (error) throw error;
        if (upd.tenant_id && upd.tenant_id !== antes.tenant_id) {
          const { error: ucErr } = await adm.from("user_clients").delete().eq("user_id", uid);
          if (ucErr) throw ucErr;
        }
      } else {
        const { data: u, error: uErr } = await adm.auth.admin.getUserById(uid);
        if (uErr) throw uErr;
        if (!upd.tenant_id) return json({ error: "Escolha a empresa para este usuário." }, 400);
        const { error } = await adm.from("profiles").insert({ id: uid, email: u.user?.email, nome: upd.nome ?? u.user?.email, perfil: upd.perfil ?? "consultor", tenant_id: upd.tenant_id, ativo: upd.ativo ?? true, todos_clientes: upd.todos_clientes ?? true });
        if (error) throw error;
      }
      if (b.senha) {
        if (String(b.senha).length < 8) return json({ error: "A senha precisa ter pelo menos 8 caracteres." }, 400);
        const { error } = await adm.auth.admin.updateUserById(uid, { password: String(b.senha), user_metadata: { trocar_senha: true } }); if (error) throw error;
      }
      if (typeof b.ativo === "boolean") {
        const { error: banErr } = await adm.auth.admin.updateUserById(uid, { ban_duration: b.ativo ? "none" : "876000h" });
        if (banErr) throw banErr;
      }
      await audit((upd.tenant_id as string) ?? antes?.tenant_id ?? null, "Admin global editou usuário", antes?.email ?? uid, antes, upd);
      return json({ ok: true });
    }

    if (acao === "remover") {
      if (uid === me.id) return json({ error: "Você não pode remover a própria conta." }, 400);
      const { error } = await adm.auth.admin.deleteUser(uid); if (error) throw error;
      if (antes?.email) await adm.from("tenant_invites").delete().eq("email", antes.email.toLowerCase());
      await audit(antes?.tenant_id ?? null, "Admin global removeu usuário", antes?.email ?? uid, antes, null);
      return json({ ok: true });
    }

    if (acao === "redefinir_senha") {
      const { data: u, error: uErr } = await adm.auth.admin.getUserById(uid);
      if (uErr || !u.user?.email) return json({ error: "Usuário sem e-mail." }, 400);
      const { error } = await adm.auth.resetPasswordForEmail(u.user.email, { redirectTo: safeRedirect(b.redirect) }); if (error) throw error;
      await audit(antes?.tenant_id ?? null, "Admin global enviou redefinição de senha", u.user.email);
      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    const msg = String((e as Error).message ?? e);
    const friendly = /already been registered|already registered|exists/i.test(msg)
      ? "Já existe um usuário com este e-mail."
      : /foreign key|violates|Database error deleting/i.test(msg)
        ? "Este usuário tem registros vinculados (ex.: clientes que cadastrou). Desative o acesso em vez de remover."
        : "Não foi possível concluir a operação. Tente novamente.";
    return json({ error: friendly }, 400);
  }
});
