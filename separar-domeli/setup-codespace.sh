#!/usr/bin/env bash
# Prepara o Codespace (roda sozinho ao criar): psql/pg_dump 17, jq e Supabase CLI.
set -euo pipefail
sudo apt-get update -qq
sudo apt-get install -y -qq curl ca-certificates gnupg jq lsb-release >/dev/null
sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" | sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null
sudo apt-get update -qq && sudo apt-get install -y -qq postgresql-client-17 >/dev/null
curl -fsSL https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.tar.gz | sudo tar -xz -C /usr/local/bin supabase
[ -f separar-domeli/config.env ] || cp separar-domeli/config.env.example separar-domeli/config.env
echo; psql --version; supabase --version; jq --version
echo "Pronto. Preencha separar-domeli/config.env e rode: bash separar-domeli/1_exportar_domeli.sh"
