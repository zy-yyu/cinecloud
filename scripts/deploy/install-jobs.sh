#!/usr/bin/env bash
# 安装定时任务：每 30 分钟扫描一次超时待办
# 用法：bash /opt/nexbase/install-jobs.sh
set -euo pipefail

TOKEN=$(grep -E '^JOBS_TOKEN=' /opt/nexbase/app/.env.production 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"' || true)

if [ -z "$TOKEN" ]; then
  echo "未配置 JOBS_TOKEN，跳过安装（在 .env.production 里加一行 JOBS_TOKEN="随机串"）"
  exit 0
fi

LINE="*/30 * * * * curl -s -o /dev/null -X POST -H 'Authorization: Bearer $TOKEN' http://127.0.0.1:3000/api/jobs/tasks/remind"

# 先删掉旧的同类任务，再写入
( crontab -l 2>/dev/null | grep -v '/api/jobs/tasks/remind' || true; echo "$LINE" ) | crontab -

echo "已安装定时任务："
crontab -l | grep 'api/jobs/tasks/remind'
