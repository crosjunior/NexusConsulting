# Carregado pelos scripts: lê config.env, monta as conexões e testa antes de começar.
cd "$(dirname "$0")"
[ -f config.env ] || { echo "Falta o arquivo config.env (copie de config.env.example e preencha)."; exit 1; }
source ./config.env; export SUPABASE_ACCESS_TOKEN
enc(){ jq -rn --arg x "$1" '$x|@uri'; }   # protege senhas com @ # / : ? & %
url(){ # ref host senha
  echo "postgresql://postgres.$1:$(enc "$3")@$2:5432/postgres?sslmode=require"; }
[ -n "${OLD_DB_PASSWORD:-}" ] && OLD_DB_URL=$(url "$OLD_REF" "${OLD_DB_HOST:-aws-0-us-east-2.pooler.supabase.com}" "$OLD_DB_PASSWORD")
[ -n "${NEW_DB_PASSWORD:-}" ] && NEW_DB_URL=$(url "$NEW_REF" "$NEW_DB_HOST" "$NEW_DB_PASSWORD")
testa(){ # nome url
  local err; if ! err=$(psql "$2" -X -At -c "select 1" 2>&1 >/dev/null); then
    echo; echo "✖ Não conectou no projeto $1:"; echo "   $err" | head -2
    case "$err" in
      *password*) echo "   → Senha incorreta. Em Supabase > Project Settings > Database > Reset database password, defina uma senha nova e cole em ${1}_DB_PASSWORD no config.env.";;
      *"Tenant or user not found"*) echo "   → Host ou ref errado. Copie o host do botão Connect > Session pooler (ex.: aws-0-us-east-2.pooler.supabase.com ou aws-1-...).";;
      *) echo "   → Confira o host em Connect > Session pooler e se o projeto não está pausado.";;
    esac; exit 1; fi
  echo "✔ Conectado ao projeto $1"; }
