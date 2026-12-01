#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

# Ensure non-interactive bash shells pick up PATH additions in ~/.bashrc
if [ -f "$HOME/.bashrc" ]; then
  sed -i '/case \$- in/,/esac/d' "$HOME/.bashrc" 2>/dev/null || true
fi
mkdir -p "$HOME/.local/bin"
PATH_LINE='export PATH="$HOME/.local/bin:$PATH"'
touch "$HOME/.bashrc"
grep -qxF "$PATH_LINE" "$HOME/.bashrc" || echo "$PATH_LINE" >> "$HOME/.bashrc"
export PATH="$HOME/.local/bin:$PATH"

# Install system prerequisites and PostgreSQL 17 client (PGDG) if missing
MISSING_APT=0
for pkg in curl ca-certificates gnupg jq lsb-release unzip postgresql-client-17; do
  if ! dpkg -s "$pkg" >/dev/null 2>&1; then
    MISSING_APT=1
    break
  fi
done

if [ "$MISSING_APT" -eq 1 ]; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq curl ca-certificates gnupg jq lsb-release unzip >/dev/null
  sudo install -d /usr/share/postgresql-common/pgdg
  if [ ! -f /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc ]; then
    sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
      https://www.postgresql.org/media/keys/ACCC4CF8.asc
  fi
  PGDG_LINE="deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main"
  if ! grep -qxF "$PGDG_LINE" /etc/apt/sources.list.d/pgdg.list 2>/dev/null; then
    echo "$PGDG_LINE" | sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null
  fi
  sudo apt-get update -qq
  sudo apt-get install -y -qq postgresql-client-17 >/dev/null
fi

# Install Supabase CLI into ~/.local/bin if missing
if ! command -v supabase >/dev/null 2>&1; then
  ARCH="$(dpkg --print-architecture)"
  curl -fsSL "https://github.com/supabase/cli/releases/latest/download/supabase_linux_${ARCH}.tar.gz" \
    | tar -xz -C "$HOME/.local/bin" supabase
  chmod +x "$HOME/.local/bin/supabase"
fi

# Install Deno into ~/.local/bin for Supabase Edge Functions type-checking if missing
if ! command -v deno >/dev/null 2>&1; then
  UNAME_M="$(uname -m)"
  case "$UNAME_M" in
    x86_64) DENO_TARGET="x86_64-unknown-linux-gnu" ;;
    aarch64|arm64) DENO_TARGET="aarch64-unknown-linux-gnu" ;;
    *) echo "Unsupported architecture for Deno: $UNAME_M" >&2; exit 1 ;;
  esac
  TMPZIP="$(mktemp)"
  trap 'rm -f "$TMPZIP"' EXIT
  curl -fsSL "https://github.com/denoland/deno/releases/latest/download/deno-${DENO_TARGET}.zip" -o "$TMPZIP"
  unzip -qo "$TMPZIP" deno -d "$HOME/.local/bin"
  rm -f "$TMPZIP"
  trap - EXIT
  chmod +x "$HOME/.local/bin/deno"
fi

psql --version
pg_dump --version
(cd /tmp && supabase --version)
jq --version
deno --version | head -n 1
