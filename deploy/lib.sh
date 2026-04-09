#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

_cleanup_paths=()

log() {
  printf '[deploy] %s\n' "$*"
}

warn() {
  printf '[deploy] WARN: %s\n' "$*" >&2
}

die() {
  printf '[deploy] ERROR: %s\n' "$*" >&2
  exit 1
}

register_cleanup_path() {
  local path="$1"
  _cleanup_paths+=("$path")
}

cleanup_registered_paths() {
  local path
  if [ "${#_cleanup_paths[@]}" -eq 0 ]; then
    return 0
  fi
  for path in "${_cleanup_paths[@]}"; do
    [ -e "$path" ] && rm -rf "$path"
  done
}

setup_cleanup_trap() {
  trap cleanup_registered_paths EXIT INT TERM
}

require_local_commands() {
  local cmd
  for cmd in git tar rsync ssh mktemp du; do
    command -v "$cmd" >/dev/null 2>&1 || die "Missing required local command: $cmd"
  done
}

ssh_command() {
  if [ -n "${SERVER_SSH_PORT:-}" ]; then
    ssh -o BatchMode=yes -o ConnectTimeout=10 -p "$SERVER_SSH_PORT" "$@"
  else
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$@"
  fi
}

rsync_command() {
  local ssh_cmd="ssh -o BatchMode=yes -o ConnectTimeout=10"
  if [ -n "${SERVER_SSH_PORT:-}" ]; then
    ssh_cmd="$ssh_cmd -p $SERVER_SSH_PORT"
  fi
  rsync -e "$ssh_cmd" "$@"
}

fetch_origin_default_branch() {
  git -C "$REPO_ROOT" fetch --prune origin "$DEFAULT_DEPLOY_REF" >/dev/null 2>&1 \
    || die "Failed to fetch origin/$DEFAULT_DEPLOY_REF"
}

resolve_target_commit() {
  local requested_ref="${1:-$DEFAULT_DEPLOY_REF}"
  local resolved_commit=""
  local default_head=""

  git -C "$REPO_ROOT" fetch --prune origin >/dev/null 2>&1 || die "Failed to reach origin"
  fetch_origin_default_branch

  if git ls-remote --exit-code --heads origin "$requested_ref" >/dev/null 2>&1; then
    git -C "$REPO_ROOT" fetch --prune origin "$requested_ref" >/dev/null 2>&1 \
      || die "Failed to fetch origin ref: $requested_ref"
    resolved_commit="$(git -C "$REPO_ROOT" rev-parse FETCH_HEAD^{commit})"
  elif git ls-remote --exit-code --tags origin "$requested_ref" >/dev/null 2>&1; then
    git -C "$REPO_ROOT" fetch --prune --tags origin "$requested_ref" >/dev/null 2>&1 \
      || die "Failed to fetch origin tag: $requested_ref"
    resolved_commit="$(git -C "$REPO_ROOT" rev-parse FETCH_HEAD^{commit})"
  elif git -C "$REPO_ROOT" rev-parse --verify -q "$requested_ref^{commit}" >/dev/null 2>&1; then
    resolved_commit="$(git -C "$REPO_ROOT" rev-parse "$requested_ref^{commit}")"
  else
    die "Could not resolve git ref: $requested_ref"
  fi

  git -C "$REPO_ROOT" merge-base --is-ancestor "$resolved_commit" "origin/$DEFAULT_DEPLOY_REF" >/dev/null 2>&1 \
    || die "Ref $requested_ref is not on origin/$DEFAULT_DEPLOY_REF"

  default_head="$(git -C "$REPO_ROOT" rev-parse "origin/$DEFAULT_DEPLOY_REF^{commit}")"
  if [ "${DEPLOY_ALLOW_STALE_REF:-0}" != "1" ] && [ "$resolved_commit" != "$default_head" ]; then
    die "Ref $requested_ref is behind origin/$DEFAULT_DEPLOY_REF. Deploy origin/$DEFAULT_DEPLOY_REF or set DEPLOY_ALLOW_STALE_REF=1 to override."
  fi

  printf '%s\n' "$resolved_commit"
}

create_git_export() {
  local commit="$1"
  local export_dir
  export_dir="$(mktemp -d "${TMPDIR:-/tmp}/${APP_NAME}-export-XXXXXX")"
  register_cleanup_path "$export_dir"
  git -C "$REPO_ROOT" archive "$commit" | tar -x -C "$export_dir"
  printf '%s\n' "$export_dir"
}

export_size_mb() {
  local path="$1"
  du -sm "$path" | awk '{print $1}'
}

ssh_target() {
  local server_host="$1"
  printf '%s@%s\n' "$SERVER_USER" "$server_host"
}

remote_current_release_json() {
  local server_host="$1"
  local app_id="$2"
  ssh_command "$(ssh_target "$server_host")" \
    "test -f ~/backups/deploy/$app_id/current.json && cat ~/backups/deploy/$app_id/current.json" 2>/dev/null || true
}

print_config_declarations() {
  declare -p \
    SERVER_USER \
    SERVER_SSH_PORT \
    REPO_NAME \
    APP_NAME \
    APP_DIR \
    PM2_PROCESS \
    DEFAULT_DEPLOY_REF \
    HEALTHCHECK_URL \
    HEALTHCHECK_EXPECTED_CODES \
    HEALTHCHECK_CMD \
    ENV_PATTERNS \
    REQUIRED_ENV_FILES \
    DB_BACKUP_PATHS \
    PRESERVE_PATTERNS \
    REQUIRED_REMOTE_COMMANDS \
    CADDY_SITE_SOURCE \
    CADDY_SITE_FILE \
    SOURCE_BACKUP_EXCLUDES \
    MIGRATE_CMD \
    BUILD_CMD \
    ROLLBACK_BUILD_CMD \
    RESTART_CMD \
    POST_DEPLOY_CMD
}
