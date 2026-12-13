#!/usr/bin/env bash
# 安装每日 03:00 的备份任务（幂等）
set -euo pipefail

CRON_LINE="0 3 * * * /opt/nexbase/bin/backup.sh >> /opt/nexbase/backups/backup.log 2>&1"

mkdir -p /opt/nexbase/backups

( crontab -l 2>/dev/null | grep -v "nexbase/bin/backup.sh" || true; echo "$CRON_LINE" ) | crontab -

echo "=== 当前 crontab ==="
crontab -l

echo "=== cron 服务状态 ==="
systemctl is-active cron || systemctl is-active crond
