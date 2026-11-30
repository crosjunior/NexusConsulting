#!/usr/bin/env bash
# NexusConsulting · restaura o conteúdo de ./export num projeto Supabase NOVO e vazio
set -euo pipefail
cd "$(dirname "$0")"; source ./config.env
export SUPABASE_ACCESS_TOKEN
OUT=export
echo "== 1/6 Extensões usadas (pg_cron, pg_net, pgcrypto, pg_trgm, unaccent, uuid-ossp, vault)"
psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -c "create extension if not exists pg_cron; create extension if not exists pg_net; create extension if not exists pg_trgm with schema extensions; create extension if not exists unaccent with schema extensions;"
echo "== 2/6 Banco: roles + schema + dados numa única transação (triggers desligados durante a carga)"
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file "$OUT/db/roles.sql" --file "$OUT/db/schema.sql" \
  --command 'SET session_replication_role = replica' \
  --file "$OUT/db/data.sql" --dbname "$NEW_DB_URL"
psql --single-transaction --variable ON_ERROR_STOP=1 --file "$OUT/db/history_schema.sql" --file "$OUT/db/history_data.sql" --dbname "$NEW_DB_URL" || echo "   (histórico de migrações: ignore se já existir)"
echo "== 3/6 Agendamentos apontando para o novo projeto"
psql "$NEW_DB_URL" -c "select cron.unschedule(jobname) from cron.job" >/dev/null || true
sed "s/$OLD_REF/$NEW_REF/g" "$OUT/db/cron_jobs.sql" | psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 >/dev/null
echo "== 4/6 Segredos do Vault (recriados com a chave do novo projeto)"
psql "$NEW_DB_URL" -c "delete from vault.secrets" >/dev/null || true
while IFS=$'\t' read -r nome desc valor; do
  [ -z "$nome" ] && continue
  psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -v n="$nome" -v d="$desc" -v s="$valor" -c "select vault.create_secret(:'s', :'n', :'d');" >/dev/null
  echo "   - $nome"
done < "$OUT/secrets/vault_secrets.tsv"
echo "== 5/6 Edge Functions e secrets"
[ -f "$OUT/secrets/edge_secrets.env" ] && supabase secrets set --env-file "$OUT/secrets/edge_secrets.env" --project-ref "$NEW_REF"
( cd "$OUT/functions" && for slug in $(jq -r '.[].slug' list.json); do
    vj=$(jq -r --arg s "$slug" '.[] | select(.slug==$s) | .verify_jwt' list.json)
    flag=""; [ "$vj" = "false" ] && flag="--no-verify-jwt"
    echo "   - $slug $flag"; supabase functions deploy "$slug" --project-ref "$NEW_REF" $flag >/dev/null
  done )
echo "== 6/6 Configurações de Auth (troca o domínio antigo pelo novo onde aparecer)"
jq 'del(.. | nulls)' "$OUT/config/auth_config.json" | sed "s/$OLD_REF/$NEW_REF/g" > "$OUT/config/auth_config_novo.json"
curl -fsS -X PATCH -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
  --data @"$OUT/config/auth_config_novo.json" "https://api.supabase.com/v1/projects/$NEW_REF/config/auth" >/dev/null \
  && echo "   Auth configurado" || echo "   Revise Authentication > URL Configuration, SMTP e Templates no painel"
echo; echo "Restauração concluída. Confira com: psql \"\$NEW_DB_URL\" -f 3_conferir.sql"
