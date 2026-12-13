#!/usr/bin/env bash
set -euo pipefail
cd /opt/nexbase/app

ENV_FILE=.env.production
TOKEN="$1"

mkdir -p /opt/nexbase/env-backups
cp "$ENV_FILE" "/opt/nexbase/env-backups/env.production.$(date +%Y%m%d%H%M%S)" 2>/dev/null || true

if grep -q '^METRICS_TOKEN=' "$ENV_FILE"; then
  sed -i "s|^METRICS_TOKEN=.*|METRICS_TOKEN=\"$TOKEN\"|" "$ENV_FILE"
else
  echo "METRICS_TOKEN=\"$TOKEN\"" >> "$ENV_FILE"
fi

echo "已写入 METRICS_TOKEN（长度 ${#TOKEN}）"
chmod 600 "$ENV_FILE"
