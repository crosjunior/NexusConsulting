-- NexusConsulting · 013 · Multi-tenant admin global + Perfil completo da consultoria
-- 1) Garante carlos@conexaoagil.com.br como administrador global (ao lado de crosjunior@gmail.com)
insert into public.platform_admins (email)
values ('carlos@conexaoagil.com.br')
on conflict do nothing;

-- 2) Coluna JSONB para armazenar dados completos do perfil da consultoria (CNPJ, CEP/endereço, marca, contatos, CNAE, regime, etc.)
alter table public.tenants
  add column if not exists perfil_dados jsonb not null default '{}'::jsonb;

-- 3) Expõe tenant_perfil em my_context() mantendo isolamento estrito por p.tenant_id
create or replace function public.my_context() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'user_id', p.id,
    'nome', p.nome,
    'email', p.email,
    'perfil', p.perfil,
    'tenant_id', p.tenant_id,
    'consultoria', t.nome,
    'logo_url', t.logo_url,
    'tenant_perfil', coalesce(t.perfil_dados, '{}'::jsonb),
    'admin_global', public.is_platform_admin(),
    'permissoes', (select to_jsonb(x) - 'tenant_id' - 'updated_at'
                   from public.permissoes x
                   where x.tenant_id = p.tenant_id and x.perfil = p.perfil)
  )
  from public.profiles p
  join public.tenants t on t.id = p.tenant_id
  where p.id = auth.uid()
$$;
