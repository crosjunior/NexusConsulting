#!/usr/bin/env bash
# domeli · monta o projeto NOVO (vazio) com o conteúdo de ./export
set -euo pipefail
cd "$(dirname "$0")"; source ./config.env; export SUPABASE_ACCESS_TOKEN
OUT=export
p(){ psql "$NEW_DB_URL" -X -v ON_ERROR_STOP=1 "$@"; }

echo "== 1/6 Extensões"
p -q -c "create extension if not exists pg_cron; create extension if not exists pg_net; create extension if not exists pgcrypto with schema extensions; create extension if not exists pg_trgm with schema extensions; create extension if not exists unaccent with schema extensions; create extension if not exists \"uuid-ossp\" with schema extensions;"

echo "== 2/6 Migrações (endereço do projeto antigo trocado pelo novo)"
for f in $(ls "$OUT"/migrations/*.sql | sort); do
  b=$(basename "$f" .sql); v=${b%%_*}; n=${b#*_}
  sed "s/$OLD_REF/$NEW_REF/g" "$f" | p -q --single-transaction -f - >/dev/null
  p -q -v v="$v" -v n="$n" -v body="$(sed "s/$OLD_REF/$NEW_REF/g" "$f")" <<< "insert into supabase_migrations.schema_migrations(version, name, statements) values (:'v', :'n', array[:'body']) on conflict do nothing;" >/dev/null 2>&1 || true
  echo "   - $b"
done

echo "== 3/6 Segredos do Vault com os valores originais (necessário para ler dados criptografados)"
while IFS=$'\t' read -r nome desc valor; do
  [ -z "$nome" ] && continue
  p -q -v n="$nome" -v d="$desc" -v s="$valor" <<'SQL' >/dev/null
select case when exists (select 1 from vault.secrets where name = :'n')
  then (select vault.update_secret(id, :'s') from vault.secrets where name = :'n')::text
  else vault.create_secret(:'s', :'n', :'d')::text end;
SQL
  echo "   - $nome"
done < "$OUT/secrets/vault_secrets.tsv"

echo "== 4/6 Usuários e dados (gatilhos desligados durante a carga; dados de exemplo das migrações são substituídos)"
{
  echo "set session_replication_role = replica;"
  echo "\\copy auth.users ($(cat $OUT/auth/users.cols)) from '$OUT/auth/users.copy'"
  echo "\\copy auth.identities ($(cat $OUT/auth/identities.cols)) from '$OUT/auth/identities.copy'"
  echo "truncate $(cut -d'|' -f1 "$OUT/data/tabelas.txt" | sed 's/^/public./' | paste -sd, -) cascade;"
  while IFS='|' read -r t cols; do echo "\\copy public.$t ($cols) from '$OUT/data/$t.copy'"; done < "$OUT/data/tabelas.txt"
  echo "set session_replication_role = origin;"
} > "$OUT/carga.sql"
p --single-transaction -q -f "$OUT/carga.sql"
p -q <<'SQL' >/dev/null
do $$ declare r record; m bigint; begin
  for r in select c.relname t, a.attname col, pg_get_serial_sequence(format('public.%I', c.relname), a.attname) sq
           from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
           join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'myhome%' loop
    if r.sq is not null then execute format('select max(%I) from public.%I', r.col, r.t) into m; perform setval(r.sq, coalesce(m, 0) + 1, false); end if;
  end loop; end $$;
SQL

echo "== 5/6 Edge Functions e secrets"
[ -f "$OUT/secrets/edge_secrets.env" ] && supabase secrets set --env-file "$OUT/secrets/edge_secrets.env" --project-ref "$NEW_REF"
( cd "$OUT/functions" && for s in $(jq -r '.[].slug' list.json); do
    vj=$(jq -r --arg s "$s" '.[] | select(.slug==$s) | .verify_jwt' list.json); f=""; [ "$vj" = "false" ] && f="--no-verify-jwt"
    echo "   - $s $f"; supabase functions deploy "$s" --project-ref "$NEW_REF" $f >/dev/null; done )

echo "== 6/6 Conferência"
psql "$NEW_DB_URL" -X -f 3_conferir_domeli.sql
echo; echo "Concluído. Rode também: psql \"\$OLD_DB_URL\" -f 3_conferir_domeli.sql  e compare."
