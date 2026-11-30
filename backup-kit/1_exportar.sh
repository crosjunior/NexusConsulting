#!/usr/bin/env bash
# NexusConsulting · exporta TUDO do projeto antigo para a pasta ./export
# Requisitos: Supabase CLI (>= 2.x), Docker Desktop aberto, psql 17, curl, jq.
set -euo pipefail
cd "$(dirname "$0")"; source ./config.env
export SUPABASE_ACCESS_TOKEN
OUT=export; mkdir -p "$OUT"/{db,functions,secrets,config}
echo "== 1/7 Banco: roles, schema e dados (inclui usuários do Auth com senhas criptografadas)"
supabase db dump --db-url "$OLD_DB_URL" -f "$OUT/db/roles.sql" --role-only
supabase db dump --db-url "$OLD_DB_URL" -f "$OUT/db/schema.sql"
supabase db dump --db-url "$OLD_DB_URL" -f "$OUT/db/data.sql" --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
echo "== 2/7 Histórico de migrações"
supabase db dump --db-url "$OLD_DB_URL" -f "$OUT/db/history_schema.sql" --schema supabase_migrations
supabase db dump --db-url "$OLD_DB_URL" -f "$OUT/db/history_data.sql" --use-copy --data-only --schema supabase_migrations
echo "== 3/7 Agendamentos (pg_cron)"
psql "$OLD_DB_URL" -At -c "select format('select cron.schedule(%L, %L, %L);', jobname, schedule, command) from cron.job order by jobid" > "$OUT/db/cron_jobs.sql"
echo "== 4/7 Segredos do Vault (valores em texto: guarde em local seguro)"
psql "$OLD_DB_URL" -At -F $'\t' -c "select name, coalesce(description,''), decrypted_secret from vault.decrypted_secrets order by name" > "$OUT/secrets/vault_secrets.tsv"
echo "== 5/7 Edge Functions (código-fonte)"
supabase functions list --project-ref "$OLD_REF" --output json > "$OUT/functions/list.json"
( cd "$OUT/functions" && mkdir -p supabase && for slug in $(jq -r '.[].slug' list.json); do echo "   - $slug"; supabase functions download "$slug" --project-ref "$OLD_REF" >/dev/null; done )
echo "== 6/7 Nomes dos secrets das Edge Functions (o Supabase não devolve os valores)"
supabase secrets list --project-ref "$OLD_REF" > "$OUT/secrets/edge_secrets_nomes.txt" || true
grep -rhoE 'Deno\.env\.get\("[A-Z0-9_]+"\)' "$OUT/functions" | sed -E 's/.*"([A-Z0-9_]+)".*/\1/' | sort -u \
  | grep -vE '^SUPABASE_(URL|ANON_KEY|SERVICE_ROLE_KEY|DB_URL|PUBLISHABLE_KEY|SECRET_KEY)$' | sed 's/$/=/' > "$OUT/secrets/edge_secrets.env.template"
echo "== 7/7 Configurações de Auth (URLs de redirecionamento, SMTP, provedores, templates)"
curl -fsS -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" "https://api.supabase.com/v1/projects/$OLD_REF/config/auth" > "$OUT/config/auth_config.json"
curl -fsS -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" "https://api.supabase.com/v1/projects/$OLD_REF/storage/buckets" > "$OUT/config/storage_buckets.json" || true
psql "$OLD_DB_URL" -At -c "select count(*) from storage.objects" > "$OUT/config/storage_objects_count.txt"
echo; echo "Pronto. Backup em ./$OUT  (Storage com $(cat $OUT/config/storage_objects_count.txt) arquivos)."
echo "Preencha os valores em $OUT/secrets/edge_secrets.env.template e salve como $OUT/secrets/edge_secrets.env antes de importar."
