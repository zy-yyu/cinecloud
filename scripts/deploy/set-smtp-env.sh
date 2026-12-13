#!/usr/bin/env bash
# 配置 SMTP：密码从环境变量读取，**绝不写进脚本**
# 用法：SMTP_HOST=... SMTP_USER=... SMTP_PASS=... SMTP_FROM=... bash set-smtp-env.sh
set -euo pipefail
cd /opt/nexbase/app

: "${SMTP_HOST:?需要 SMTP_HOST}"
: "${SMTP_USER:?需要 SMTP_USER}"
: "${SMTP_PASS:?需要 SMTP_PASS（从命令行传入，不要写进脚本）}"
: "${SMTP_FROM:?需要 SMTP_FROM}"

SMTP_PORT="${SMTP_PORT:-465}"
SMTP_SECURE="${SMTP_SECURE:-1}"
ENV_FILE=.env.production

mkdir -p /opt/nexbase/env-backups
cp "$ENV_FILE" "/opt/nexbase/env-backups/env.production.$(date +%Y%m%d%H%M%S)" 2>/dev/null || true

grep -v '^SMTP_' "$ENV_FILE" > "$ENV_FILE.tmp" || true
cat >> "$ENV_FILE.tmp" <<EOF
SMTP_HOST="$SMTP_HOST"
SMTP_PORT="$SMTP_PORT"
SMTP_USER="$SMTP_USER"
SMTP_PASS="$SMTP_PASS"
SMTP_FROM="$SMTP_FROM"
SMTP_SECURE="$SMTP_SECURE"
SMTP_STARTTLS="1"
SMTP_TIMEOUT_MS="15000"
EOF
mv "$ENV_FILE.tmp" "$ENV_FILE"

echo "已写入 SMTP 配置（密码不回显）"
docker compose up -d --force-recreate app >/dev/null 2>&1

for i in $(seq 1 40); do
  curl -sf http://127.0.0.1:3000/api/health >/dev/null 2>&1 && { echo "服务已就绪"; break; }
  sleep 2
done
