#!/usr/bin/env bash
# domeli · exporta SOMENTE o domeli do projeto compartilhado para ./export
#   - 56 migrações myhome_* (schema, funções, RLS, views, storage, cron, realtime, gatilho de cadastro)
#   - dados das tabelas public.myhome_*  (só linhas de usuários do domeli)
#   - usuários do domeli em auth.users / auth.identities (com senha criptografada)
#   - segredos do Vault myhome_*, Edge Functions myhome-* e nomes dos secrets
# Requisitos: psql/pg_dump 17, Supabase CLI, jq. Não precisa de Docker. Só LÊ o projeto atual.
set -euo pipefail
cd "$(dirname "$0")"; source ./config.env; export SUPABASE_ACCESS_TOKEN
OUT=export; rm -rf "$OUT"; mkdir -p "$OUT"/{migrations,data,auth,secrets,functions}
q(){ psql "$OLD_DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

echo "== 1/6 Migrações do domeli (myhome_*), na ordem em que foram aplicadas"
for v in $(q "select version from supabase_migrations.schema_migrations where name like 'myhome%' order by version"); do
  n=$(q "select name from supabase_migrations.schema_migrations where version='$v'")
  q "select array_to_string(statements, E';\n') from supabase_migrations.schema_migrations where version='$v'" > "$OUT/migrations/${v}_${n}.sql"
  echo "   - ${v}_${n}"
done

echo "== 2/6 Usuários do domeli (membros de família + admins do domeli)"
USERS="select user_id from public.myhome_members union select user_id from public.myhome_platform_admins"
q "select count(*) from ($USERS) x" | xargs -I{} echo "   {} usuário(s)"
q "select string_agg(quote_ident(column_name), ',' order by ordinal_position) from information_schema.columns where table_schema='auth' and table_name='users' and is_generated='NEVER'" > "$OUT/auth/users.cols"
q "select string_agg(quote_ident(column_name), ',' order by ordinal_position) from information_schema.columns where table_schema='auth' and table_name='identities' and is_generated='NEVER'" > "$OUT/auth/identities.cols"
psql "$OLD_DB_URL" -X -v ON_ERROR_STOP=1 -c "\copy (select $(cat $OUT/auth/users.cols) from auth.users where id in ($USERS)) to '$OUT/auth/users.copy'"
psql "$OLD_DB_URL" -X -v ON_ERROR_STOP=1 -c "\copy (select $(cat $OUT/auth/identities.cols) from auth.identities where user_id in ($USERS)) to '$OUT/auth/identities.copy'"

echo "== 3/6 Dados das tabelas public.myhome_* (linhas de outros usuários ficam de fora)"
: > "$OUT/data/tabelas.txt"
for t in $(q "select tablename from pg_tables where schemaname='public' and tablename like 'myhome%' order by tablename"); do
  cols=$(q "select string_agg(quote_ident(column_name), ',' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name='$t' and is_generated='NEVER'")
  filtro=$(q "select string_agg(format('(%1\$I is null or %1\$I in ($USERS))', a.attname), ' and ') from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum = any(c.conkey) where c.contype='f' and c.conrelid='public.$t'::regclass and c.confrelid='auth.users'::regclass")
  where=""; [ -n "$filtro" ] && where="where $filtro"
  psql "$OLD_DB_URL" -X -q -v ON_ERROR_STOP=1 -c "\copy (select $cols from public.$t $where) to '$OUT/data/$t.copy'"
  echo "$t|$cols" >> "$OUT/data/tabelas.txt"
  printf "   - %-40s %s linha(s)\n" "$t" "$(wc -l < "$OUT/data/$t.copy" | tr -d ' ')"
done

echo "== 4/6 Segredos do Vault do domeli (valores em texto: guarde em local seguro)"
psql "$OLD_DB_URL" -X -At -F $'\t' -v ON_ERROR_STOP=1 -c "select name, coalesce(description,''), decrypted_secret from vault.decrypted_secrets where name like 'myhome%' order by name" > "$OUT/secrets/vault_secrets.tsv"
cut -f1 "$OUT/secrets/vault_secrets.tsv" | sed 's/^/   - /'

echo "== 5/6 Edge Functions myhome-*"
supabase functions list --project-ref "$OLD_REF" -o json | jq '[.[] | select(.slug|startswith("myhome"))]' > "$OUT/functions/list.json"
( cd "$OUT/functions" && for s in $(jq -r '.[].slug' list.json); do echo "   - $s"; supabase functions download "$s" --project-ref "$OLD_REF" >/dev/null; done )
grep -rhoE 'Deno\.env\.get\(["'"'"'][A-Z0-9_]+["'"'"']\)' "$OUT/functions" | sed -E 's/.*\(["'"'"']([A-Z0-9_]+).*/\1/' | sort -u \
  | grep -vE '^SUPABASE_(URL|ANON_KEY|SERVICE_ROLE_KEY|DB_URL|PUBLISHABLE_KEY|SECRET_KEY)$' | sed 's/$/=/' > "$OUT/secrets/edge_secrets.env.template"

echo "== 6/6 Conferência"
q "select 'storage.objects (myhome-files): '||count(*) from storage.objects where bucket_id='myhome-files'"
q "select 'cron jobs myhome: '||count(*) from cron.job where jobname like 'myhome%'"
echo; echo "Pronto: ./$OUT"
echo "Preencha $OUT/secrets/edge_secrets.env.template e salve como $OUT/secrets/edge_secrets.env (valores no painel atual não são exibidos: use os originais)."
