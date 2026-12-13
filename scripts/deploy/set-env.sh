#!/usr/bin/env bash
# 安全地设置一个环境变量：set-env.sh KEY VALUE
set -euo pipefail
cd /opt/nexbase/app

KEY="$1"
VALUE="$2"
ENV_FILE=.env.production

mkdir -p /opt/nexbase/env-backups
cp "$ENV_FILE" "/opt/nexbase/env-backups/env.production.$(date +%Y%m%d%H%M%S)" 2>/dev/null || true

if grep -q "^${KEY}=" "$ENV_FILE"; then
  sed -i "s|^${KEY}=.*|${KEY}=\"$VALUE\"|" "$ENV_FILE"
else
  echo "${KEY}=\"$VALUE\"" >> "$ENV_FILE"
fi

echo "已设置 $KEY（长度 ${#VALUE}）"
chmod 600 "$ENV_FILE"
