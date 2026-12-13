#!/usr/bin/env bash
set -euo pipefail
cd /opt/nexbase/app

ENV_FILE=.env.production
if grep -q '^MAIL_REDIRECT_TO=' "$ENV_FILE"; then
  sed -i 's|^MAIL_REDIRECT_TO=.*|MAIL_REDIRECT_TO="3556125860@qq.com"|' "$ENV_FILE"
else
  echo 'MAIL_REDIRECT_TO="3556125860@qq.com"' >> "$ENV_FILE"
fi

echo "=== 当前邮件配置（密码遮蔽）==="
grep -E '^(SMTP_|MAIL_)' "$ENV_FILE" | sed 's/SMTP_PASS=.*/SMTP_PASS=***/'
