#!/bin/bash

SERVER_USER="${DEPLOY_SERVER_USER:-hiringhq}"
SERVER_SSH_PORT="${DEPLOY_SERVER_SSH_PORT:-22}"
REPO_NAME="hiringhq-hiring-hq"
APP_NAME="monica-hire"
APP_DIR="/home/${SERVER_USER}/BA-Hiring-HQ"
PM2_PROCESS="hiring-hq"
DEFAULT_DEPLOY_REF="main"
HEALTHCHECK_URL="http://127.0.0.1:3001/api/health"
HEALTHCHECK_EXPECTED_CODES=("200" "302")
HEALTHCHECK_CMD=$'http_code="000"\nfor attempt in 1 2 3 4 5 6 7 8 9 10; do\n  http_code="$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:3001/api/health" || echo "000")"\n  case "$http_code" in\n    200|302) break ;;\n  esac\n  sleep 2\ndone\ncase "$http_code" in\n  200|302) ;;\n  *) echo "[deploy] Web health check failed with HTTP $http_code"; exit 1 ;;\nesac'
ENV_PATTERNS=(".env" ".env.local" ".deploy-secrets.txt")
REQUIRED_ENV_FILES=(".env")
DB_BACKUP_PATHS=("data")
PRESERVE_PATTERNS=(".env" ".env.local" ".deploy-secrets.txt")
REQUIRED_REMOTE_COMMANDS=("bash" "node" "npm" "pm2" "rsync" "tar" "curl" "sudo")
CADDY_SITE_SOURCE="deploy/caddy/sites/20-hire.caddy"
CADDY_SITE_FILE="20-hire.caddy"
SOURCE_BACKUP_EXCLUDES=(
  ".git"
  ".next"
  "node_modules"
  ".env"
  ".env.local"
  "*.db"
  "*.db-shm"
  "*.db-wal"
  "*.db-journal"
  "tsconfig.tsbuildinfo"
)
MIGRATE_CMD=$'npm ci\nnpm run prisma:migrate'
BUILD_CMD=$'npm run build\n[ -f .next/BUILD_ID ] || { echo "[deploy] Build did not produce .next/BUILD_ID"; exit 1; }'
ROLLBACK_BUILD_CMD=$'npm ci\nnpm run build\n[ -f .next/BUILD_ID ] || { echo "[rollback] Build did not produce .next/BUILD_ID"; exit 1; }'
RESTART_CMD=$'if pm2 describe "hiring-hq" >/dev/null 2>&1; then\n  ENABLE_CRON=false pm2 restart "hiring-hq" --update-env\nelse\n  ENABLE_CRON=false pm2 start npm --name "hiring-hq" -- start -- --port 3001\nfi\nif pm2 describe "hiring-hq-cron" >/dev/null 2>&1; then\n  ENABLE_CRON=true pm2 restart "hiring-hq-cron" --update-env\nelse\n  ENABLE_CRON=true pm2 start npm --name "hiring-hq-cron" -- run worker:cron\nfi\npm2 save'
POST_DEPLOY_CMD=$'./deploy/install-caddy-site.sh ./deploy/caddy/sites/20-hire.caddy 20-hire.caddy'
