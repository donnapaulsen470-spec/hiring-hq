#!/bin/bash
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <site-src> <site-filename>"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BOOTSTRAP_SRC="$SCRIPT_DIR/Caddyfile"
SITE_SRC="$1"
SITE_FILENAME="$2"

if [ ! -f "$BOOTSTRAP_SRC" ]; then
  echo "[caddy] Missing bootstrap file: $BOOTSTRAP_SRC"
  exit 1
fi

if [ ! -f "$SITE_SRC" ]; then
  echo "[caddy] Missing site file: $SITE_SRC"
  exit 1
fi

required_sites=(
  /etc/caddy/sites/10-hiringhq-core.caddy
  /etc/caddy/sites/20-hire.caddy
  /etc/caddy/sites/30-sales.caddy
  /etc/caddy/sites/40-amazon.caddy
)

echo "[caddy] Installing bootstrap and site file: $SITE_FILENAME"
sudo mkdir -p /etc/caddy/sites /var/log/caddy
sudo cp "$BOOTSTRAP_SRC" /etc/caddy/Caddyfile
sudo cp "$SITE_SRC" "/etc/caddy/sites/$SITE_FILENAME"
sudo chown caddy:caddy /var/log/caddy

if [ "${ALLOW_PARTIAL_CADDY:-0}" != "1" ]; then
  for path in "${required_sites[@]}"; do
    if [ ! -f "$path" ]; then
      echo "[caddy] Missing required site file: $path"
      exit 1
    fi
  done
fi

sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
echo "[caddy] Reloaded successfully"
