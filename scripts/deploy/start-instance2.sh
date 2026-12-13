#!/usr/bin/env bash
set -euo pipefail
cd /opt/nexbase/app

echo "=== 启动前内存 ==="
free -m | awk '/^Mem:/ {print "可用 "$7" MB"}'

docker rm -f nexbase-app-2 >/dev/null 2>&1 || true

docker compose -f docker-compose.yml -f docker-compose.multi.yml up -d app2

echo "=== 等待就绪 ==="
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:3001/api/health > /dev/null 2>&1; then
    echo "第二实例已就绪（3001）"
    break
  fi
  sleep 2
done

curl -s http://127.0.0.1:3001/api/health
echo
docker ps --format '{{.Names}} {{.Status}}'
