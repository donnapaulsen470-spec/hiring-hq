#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./config.sh
source "$SCRIPT_DIR/config.sh"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<EOF
Usage: ./deploy/rollback.sh <server-host> [git-ref]

Without a git ref, restores the latest VPS backup bundle for $APP_NAME.
With a git ref, redeploys that clean git ref through push-to-server.sh.
EOF
}

SERVER_HOST="${1:-}"
TARGET_REF="${2:-}"

[ -n "$SERVER_HOST" ] || {
  usage
  exit 1
}

if [ -n "$TARGET_REF" ]; then
  exec "$SCRIPT_DIR/push-to-server.sh" "$SERVER_HOST" "$TARGET_REF"
fi

CONFIG_DECLS="$(print_config_declarations)"
REMOTE_TARGET="$(ssh_target "$SERVER_HOST")"

ssh_command "$REMOTE_TARGET" "bash -s" <<REMOTE
set -euo pipefail
$CONFIG_DECLS

rlog() {
  printf '[rollback] %s\n' "\$*"
}

rdie() {
  printf '[rollback] ERROR: %s\n' "\$*" >&2
  exit 1
}

build_rsync_preserve_args() {
  local args=()
  local pattern
  for pattern in "\${PRESERVE_PATTERNS[@]}"; do
    args+=("--exclude=\$pattern")
  done
  for pattern in "\${DB_BACKUP_PATHS[@]}"; do
    args+=("--exclude=\$pattern")
  done
  printf '%s\n' "\${args[@]}"
}

check_url() {
  local url="\$1"
  shift
  local allowed=("\$@")
  local http_code="000"
  local attempt allowed_code
  for attempt in 1 2 3 4 5 6; do
    http_code="\$(curl -s -o /dev/null -w "%{http_code}" "\$url" || echo "000")"
    for allowed_code in "\${allowed[@]}"; do
      if [ "\$http_code" = "\$allowed_code" ]; then
        rlog "Health check passed for \$url (HTTP \$http_code)"
        return 0
      fi
    done
    sleep 2
  done
  rdie "Health check failed for \$url (HTTP \$http_code)"
}

run_health_check() {
  if [ -n "\${HEALTHCHECK_CMD:-}" ]; then
    bash -lc "\$HEALTHCHECK_CMD"
  else
    check_url "\$HEALTHCHECK_URL" "\${HEALTHCHECK_EXPECTED_CODES[@]}"
  fi
}

restore_preserved_state() {
  local backup_dir="\$1"
  if [ -d "\$backup_dir/env" ]; then
    rsync -az "\$backup_dir/env"/ "\$APP_DIR"/
  fi

  if [ -d "\$backup_dir/db" ]; then
    rsync -az "\$backup_dir/db"/ "\$APP_DIR"/
  fi

  if [ -n "\${CADDY_SITE_FILE:-}" ] && [ -f "\$backup_dir/caddy/\$CADDY_SITE_FILE" ]; then
    sudo -n cp "\$backup_dir/caddy/\$CADDY_SITE_FILE" "/etc/caddy/sites/\$CADDY_SITE_FILE"
    sudo -n caddy validate --config /etc/caddy/Caddyfile >/dev/null
    sudo -n systemctl reload caddy
  fi
}

latest_backup_dir="\$(find "\$HOME/backups/deploy/\$APP_NAME" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | sort | tail -n 1)"
[ -n "\$latest_backup_dir" ] || rdie "No backup bundle found for \$APP_NAME"
[ -f "\$latest_backup_dir/app/live-source.tar.gz" ] || rdie "Missing app source backup in \$latest_backup_dir"

restore_dir="\$(mktemp -d "\${TMPDIR:-/tmp}/\${APP_NAME}-rollback-XXXXXX")"
trap 'rm -rf "\$restore_dir"' EXIT INT TERM

rlog "Restoring live source from \$latest_backup_dir"
tar -xzf "\$latest_backup_dir/app/live-source.tar.gz" -C "\$restore_dir"
mapfile -t preserve_args < <(build_rsync_preserve_args)
rsync -az --delete "\${preserve_args[@]}" "\$restore_dir"/ "\$APP_DIR"/
restore_preserved_state "\$latest_backup_dir"

cd "\$APP_DIR"
if [ -n "\${ROLLBACK_BUILD_CMD:-}" ]; then
  bash -lc "\$ROLLBACK_BUILD_CMD"
else
  bash -lc "\$BUILD_CMD"
fi
bash -lc "\$RESTART_CMD"
run_health_check
rlog "Rollback completed from \$latest_backup_dir"
REMOTE
