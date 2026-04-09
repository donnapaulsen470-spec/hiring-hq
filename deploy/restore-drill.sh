#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./config.sh
source "$SCRIPT_DIR/config.sh"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<EOF
Usage: ./deploy/restore-drill.sh <server-host>

Verifies the latest VPS backup bundle for $APP_NAME without changing production state.
EOF
}

SERVER_HOST="${1:-}"
[ -n "$SERVER_HOST" ] || {
  usage
  exit 1
}

CONFIG_DECLS="$(print_config_declarations)"
REMOTE_TARGET="$(ssh_target "$SERVER_HOST")"

ssh_command "$REMOTE_TARGET" "bash -s" <<REMOTE
set -euo pipefail
$CONFIG_DECLS

rlog() {
  printf '[restore-drill] %s\n' "\$*"
}

rdie() {
  printf '[restore-drill] ERROR: %s\n' "\$*" >&2
  exit 1
}

latest_backup_dir="\$(find "\$HOME/backups/deploy/\$APP_NAME" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | sort | tail -n 1)"
[ -n "\$latest_backup_dir" ] || rdie "No backup bundle found for \$APP_NAME"
[ -f "\$latest_backup_dir/app/live-source.tar.gz" ] || rdie "Missing app source archive in \$latest_backup_dir"
[ -f "\$latest_backup_dir/pm2/jlist.json" ] || rdie "Missing PM2 backup in \$latest_backup_dir"
[ -f "\$latest_backup_dir/cron/crontab.txt" ] || rdie "Missing crontab backup in \$latest_backup_dir"

if [ "\${#REQUIRED_ENV_FILES[@]}" -gt 0 ]; then
  [ -d "\$latest_backup_dir/env" ] || rdie "Missing env backup directory in \$latest_backup_dir"
fi

if [ "\${#DB_BACKUP_PATHS[@]}" -gt 0 ]; then
  [ -d "\$latest_backup_dir/db" ] || rdie "Missing DB backup directory in \$latest_backup_dir"
  find "\$latest_backup_dir/db" -mindepth 1 -print -quit | grep -q . || rdie "DB backup directory is empty in \$latest_backup_dir"
  while IFS= read -r db_file; do
    [ -z "\$db_file" ] && continue
    if command -v sqlite3 >/dev/null 2>&1; then
      result="\$(sqlite3 "\$db_file" 'PRAGMA integrity_check;' 2>/dev/null || true)"
      [ "\$result" = "ok" ] || rdie "SQLite integrity check failed for \$db_file"
    fi
  done < <(find "\$latest_backup_dir/db" -type f \\( -name '*.db' -o -name '*.sqlite' \\) | sort)
fi

tar -tzf "\$latest_backup_dir/app/live-source.tar.gz" >/dev/null
rlog "Backup bundle looks restorable: \$latest_backup_dir"
REMOTE
