#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./config.sh
source "$SCRIPT_DIR/config.sh"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<EOF
Usage: ./deploy/push-to-server.sh <server-host> [git-ref]

Deploys a clean export of the requested git ref from origin/$DEFAULT_DEPLOY_REF.
EOF
}

SERVER_HOST="${1:-}"
REQUESTED_REF="${2:-$DEFAULT_DEPLOY_REF}"

[ -n "$SERVER_HOST" ] || {
  usage
  exit 1
}

setup_cleanup_trap
require_local_commands

log "Resolving deploy ref $REQUESTED_REF"
TARGET_COMMIT="$(resolve_target_commit "$REQUESTED_REF")"
EXPORT_DIR="$(create_git_export "$TARGET_COMMIT")"
EXPORT_SIZE_MB="$(export_size_mb "$EXPORT_DIR")"
REMOTE_TARGET="$(ssh_target "$SERVER_HOST")"
REMOTE_STAGING_DIR="/home/${SERVER_USER}/.deploy-staging/${APP_NAME}/${TARGET_COMMIT}"

log "Checking SSH connectivity to $REMOTE_TARGET"
ssh_command "$REMOTE_TARGET" "mkdir -p /home/${SERVER_USER}/.deploy-staging/${APP_NAME}" >/dev/null

log "Syncing clean git export for $TARGET_COMMIT"
ssh_command "$REMOTE_TARGET" "rm -rf '$REMOTE_STAGING_DIR' && mkdir -p '$REMOTE_STAGING_DIR'"
rsync_command -az --delete "$EXPORT_DIR"/ "${REMOTE_TARGET}:${REMOTE_STAGING_DIR}/"

log "Running remote deploy flow"
ssh_command "$REMOTE_TARGET" \
  "TARGET_COMMIT='$TARGET_COMMIT' TARGET_REF='$REQUESTED_REF' EXPORT_SIZE_MB='$EXPORT_SIZE_MB' REMOTE_STAGING_DIR='$REMOTE_STAGING_DIR' bash -s" <<'REMOTE'
set -euo pipefail

source "$REMOTE_STAGING_DIR/deploy/config.sh"

backup_dir=""
rollback_enabled=0

rlog() {
  printf '[deploy] %s\n' "$*"
}

rwarn() {
  printf '[deploy] WARN: %s\n' "$*" >&2
}

rdie() {
  printf '[deploy] ERROR: %s\n' "$*" >&2
  exit 1
}

cleanup_remote() {
  rm -rf "$REMOTE_STAGING_DIR" >/dev/null 2>&1 || true
}

backup_copy_matches() {
  local base_dir="$1"
  local destination="$2"
  shift 2
  local pattern match relative
  mkdir -p "$destination"
  shopt -s nullglob dotglob
  for pattern in "$@"; do
    for match in "$base_dir"/$pattern; do
      [ -e "$match" ] || continue
      relative="${match#$base_dir/}"
      mkdir -p "$destination/$(dirname "$relative")"
      cp -a "$match" "$destination/$relative"
    done
  done
  shopt -u nullglob dotglob
}

build_rsync_preserve_args() {
  local args=()
  local pattern
  for pattern in "${PRESERVE_PATTERNS[@]}"; do
    args+=("--exclude=$pattern")
  done
  for pattern in "${DB_BACKUP_PATHS[@]}"; do
    args+=("--exclude=$pattern")
  done
  printf '%s\n' "${args[@]}"
}

build_tar_exclude_args() {
  local args=()
  local pattern
  for pattern in "${SOURCE_BACKUP_EXCLUDES[@]}"; do
    args+=("--exclude=$pattern")
  done
  printf '%s\n' "${args[@]}"
}

check_url() {
  local url="$1"
  shift
  local allowed=("$@")
  local http_code="000"
  local attempt allowed_code

  for attempt in 1 2 3 4 5 6; do
    http_code="$(curl -s -o /dev/null -w "%{http_code}" "$url" || echo "000")"
    for allowed_code in "${allowed[@]}"; do
      if [ "$http_code" = "$allowed_code" ]; then
        rlog "Health check passed for $url (HTTP $http_code)"
        return 0
      fi
    done
    sleep 2
  done

  rwarn "Health check failed for $url (HTTP $http_code)"
  return 1
}

ensure_remote_commands() {
  local cmd
  for cmd in "${REQUIRED_REMOTE_COMMANDS[@]}"; do
    command -v "$cmd" >/dev/null 2>&1 || rdie "Missing required remote command: $cmd"
  done
}

ensure_required_env_files() {
  local path
  for path in "${REQUIRED_ENV_FILES[@]}"; do
    [ -f "$APP_DIR/$path" ] || rdie "Missing required env file: $APP_DIR/$path"
  done
}

ensure_disk_space() {
  local available_mb required_mb
  available_mb="$(df -Pm "$HOME" | awk 'NR==2 {print $4}')"
  required_mb=$(( EXPORT_SIZE_MB * 4 + 512 ))
  if [ "$available_mb" -lt "$required_mb" ]; then
    rdie "Insufficient disk space. Need ${required_mb}MB, have ${available_mb}MB"
  fi
}

backup_current_state() {
  local timestamp
  timestamp="$(date +%Y%m%d-%H%M%S)"
  backup_dir="$HOME/backups/deploy/$APP_NAME/$timestamp"
  mkdir -p "$backup_dir/env" "$backup_dir/db" "$backup_dir/caddy" "$backup_dir/pm2" "$backup_dir/cron" "$backup_dir/app"

  if [ -d "$APP_DIR" ]; then
    mapfile -t tar_excludes < <(build_tar_exclude_args)
    tar "${tar_excludes[@]}" -czf "$backup_dir/app/live-source.tar.gz" -C "$APP_DIR" .
    backup_copy_matches "$APP_DIR" "$backup_dir/env" "${ENV_PATTERNS[@]}"
  fi

  if [ "${#DB_BACKUP_PATHS[@]}" -gt 0 ]; then
    local db_path source_path
    for db_path in "${DB_BACKUP_PATHS[@]}"; do
      source_path="$APP_DIR/$db_path"
      [ -e "$source_path" ] || continue
      mkdir -p "$backup_dir/db/$(dirname "$db_path")"
      cp -a "$source_path" "$backup_dir/db/$db_path"
    done
  fi

  if [ -n "${CADDY_SITE_FILE:-}" ] && sudo -n test -f "/etc/caddy/sites/$CADDY_SITE_FILE" 2>/dev/null; then
    sudo -n cp "/etc/caddy/sites/$CADDY_SITE_FILE" "$backup_dir/caddy/$CADDY_SITE_FILE"
  fi

  pm2 jlist > "$backup_dir/pm2/jlist.json"
  [ -f "$HOME/.pm2/dump.pm2" ] && cp -a "$HOME/.pm2/dump.pm2" "$backup_dir/pm2/dump.pm2"
  crontab -l 2>/dev/null > "$backup_dir/cron/crontab.txt" || true
  [ -f "$HOME/backups/deploy/$APP_NAME/current.json" ] && cp -a "$HOME/backups/deploy/$APP_NAME/current.json" "$backup_dir/previous-current.json"

  cat > "$backup_dir/backup-meta.txt" <<EOF
app_name=$APP_NAME
target_ref=$TARGET_REF
target_commit=$TARGET_COMMIT
captured_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
app_dir=$APP_DIR
EOF
}

sync_staging_to_app() {
  mapfile -t preserve_args < <(build_rsync_preserve_args)
  mkdir -p "$APP_DIR"
  rm -rf "$APP_DIR/node_modules" "$APP_DIR/.next"
  rsync -az --delete "${preserve_args[@]}" "$REMOTE_STAGING_DIR"/ "$APP_DIR"/
}

restore_preserved_state() {
  if [ -d "$backup_dir/env" ]; then
    rsync -az "$backup_dir/env"/ "$APP_DIR"/
  fi

  if [ -d "$backup_dir/db" ]; then
    rsync -az "$backup_dir/db"/ "$APP_DIR"/
  fi

  if [ -n "${CADDY_SITE_FILE:-}" ] && [ -f "$backup_dir/caddy/$CADDY_SITE_FILE" ]; then
    sudo -n cp "$backup_dir/caddy/$CADDY_SITE_FILE" "/etc/caddy/sites/$CADDY_SITE_FILE"
    sudo -n caddy validate --config /etc/caddy/Caddyfile >/dev/null
    sudo -n systemctl reload caddy
  fi
}

run_health_check() {
  if [ -n "${HEALTHCHECK_CMD:-}" ]; then
    bash -lc "$HEALTHCHECK_CMD"
  else
    check_url "$HEALTHCHECK_URL" "${HEALTHCHECK_EXPECTED_CODES[@]}"
  fi
}

restore_from_backup() {
  local restore_dir
  restore_dir="$(mktemp -d "${TMPDIR:-/tmp}/${APP_NAME}-restore-XXXXXX")"
  trap 'rm -rf "$restore_dir" "$REMOTE_STAGING_DIR"' EXIT INT TERM

  if [ ! -f "$backup_dir/app/live-source.tar.gz" ]; then
    rdie "Missing app source backup at $backup_dir/app/live-source.tar.gz"
  fi

  tar -xzf "$backup_dir/app/live-source.tar.gz" -C "$restore_dir"
  mapfile -t preserve_args < <(build_rsync_preserve_args)
  rm -rf "$APP_DIR/node_modules" "$APP_DIR/.next"
  rsync -az --delete "${preserve_args[@]}" "$restore_dir"/ "$APP_DIR"/
  restore_preserved_state

  cd "$APP_DIR"
  if [ -n "${ROLLBACK_BUILD_CMD:-}" ]; then
    bash -lc "$ROLLBACK_BUILD_CMD"
  else
    bash -lc "$BUILD_CMD"
  fi
  bash -lc "$RESTART_CMD"
  run_health_check
  rm -rf "$restore_dir"
}

write_release_metadata() {
  local current_json="$HOME/backups/deploy/$APP_NAME/current.json"
  local releases_log="$HOME/backups/deploy/$APP_NAME/releases.jsonl"
  mkdir -p "$(dirname "$current_json")"

  node - "$current_json" "$releases_log" "$REPO_NAME" "$APP_NAME" "$TARGET_REF" "$TARGET_COMMIT" "$backup_dir" "$PM2_PROCESS" "$HEALTHCHECK_URL" "$APP_DIR" <<'NODE'
const fs = require('fs');
const [currentFile, releasesFile, repoName, appName, deployedRef, deployedCommit, backupPath, pm2Process, healthUrl, appDir] = process.argv.slice(2);
let previous = null;
if (fs.existsSync(currentFile)) {
  try {
    previous = JSON.parse(fs.readFileSync(currentFile, 'utf8'));
  } catch (error) {
    previous = { invalid: true, error: String(error.message || error) };
  }
}
const payload = {
  repoName,
  appName,
  deployedRef,
  deployedCommit,
  deployedAt: new Date().toISOString(),
  backupPath,
  pm2Process,
  healthUrl,
  appDir,
  previous,
};
fs.writeFileSync(currentFile, JSON.stringify(payload, null, 2) + '\n');
fs.appendFileSync(releasesFile, JSON.stringify(payload) + '\n');
NODE
}

rollback_on_error() {
  local status=$?
  cleanup_remote
  if [ "$status" -ne 0 ] && [ "$rollback_enabled" -eq 1 ] && [ -n "$backup_dir" ]; then
    rlog "Deploy failed. Restoring previous live source from $backup_dir"
    restore_from_backup || rwarn "Rollback restore failed. Manual intervention required."
  fi
  exit "$status"
}

trap rollback_on_error EXIT INT TERM

ensure_remote_commands
ensure_required_env_files
ensure_disk_space
backup_current_state
rollback_enabled=1

rlog "Syncing staged release into $APP_DIR"
sync_staging_to_app

cd "$APP_DIR"

if [ -n "${MIGRATE_CMD:-}" ]; then
  rlog "Running migrations"
  bash -lc "$MIGRATE_CMD"
fi

if [ -n "${BUILD_CMD:-}" ]; then
  rlog "Running build"
  bash -lc "$BUILD_CMD"
fi

rlog "Restarting services"
bash -lc "$RESTART_CMD"

run_health_check

if [ -n "${POST_DEPLOY_CMD:-}" ]; then
  rlog "Running post-deploy hooks"
  bash -lc "$POST_DEPLOY_CMD"
fi

write_release_metadata
rollback_enabled=0
cleanup_remote
rlog "Deploy complete for $APP_NAME at $TARGET_COMMIT"
REMOTE

log "Deploy finished for $APP_NAME at $TARGET_COMMIT"
