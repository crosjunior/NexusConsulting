-- Rode no projeto antigo e no novo e compare (no antigo, auth.users conta todos os usuários dos dois apps).
select 'auth.users do domeli' item, count(*)::text valor from auth.users where id in (select user_id from public.myhome_members union select user_id from public.myhome_platform_admins)
union all select 'tabelas myhome', count(*)::text from pg_tables where schemaname='public' and tablename like 'myhome%'
union all select 'funções myhome', count(*)::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','myhome_private') and p.proname like 'myhome%'
union all select 'políticas RLS myhome', count(*)::text from pg_policies where tablename like 'myhome%'
union all select 'famílias', count(*)::text from public.myhome_families
union all select 'membros', count(*)::text from public.myhome_members
union all select 'cron jobs myhome', count(*)::text from cron.job where jobname like 'myhome%'
union all select 'cron apontando p/ projeto', coalesce(string_agg(distinct substring(command from 'https://([a-z0-9]+)\.supabase'), ', '), '-') from cron.job where jobname like 'myhome%'
union all select 'vault myhome', count(*)::text from vault.secrets where name like 'myhome%'
union all select 'bucket myhome-files', count(*)::text from storage.buckets where id='myhome-files'
union all select 'realtime myhome', count(*)::text from pg_publication_tables where tablename like 'myhome%'
order by 1;
