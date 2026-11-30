-- Rode no projeto antigo e no novo: os números devem bater.
select 'auth.users' tabela, count(*) from auth.users
union all select 'tenants', count(*) from public.tenants
union all select 'profiles', count(*) from public.profiles
union all select 'platform_admins', count(*) from public.platform_admins
union all select 'workspace_state', count(*) from public.workspace_state
union all select 'instruments', count(*) from public.instruments
union all select 'public_links', count(*) from public.public_links
union all select 'public_responses', count(*) from public.public_responses
union all select 'audit_events', count(*) from public.audit_events
union all select 'myhome_families', count(*) from public.myhome_families
union all select 'cron.job', count(*) from cron.job
union all select 'vault.secrets', count(*) from vault.secrets
union all select 'storage.buckets', count(*) from storage.buckets
order by 1;
