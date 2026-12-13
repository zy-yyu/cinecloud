#!/usr/bin/env bash
set -euo pipefail

echo "=== 停止第二实例 ==="
docker stop nexbase-app-2 >/dev/null 2>&1 || true
docker rm -f nexbase-app-2 >/dev/null 2>&1 || true

echo "=== 恢复单实例 Nginx 配置 ==="
LATEST=$(ls -t /opt/nexbase/nginx-backups/nexbase.conf.* 2>/dev/null | head -1)
TARGET=/etc/nginx/sites-enabled/nexbase

if [ -n "$LATEST" ]; then
  cp "$LATEST" "$TARGET"
  echo "已恢复：$LATEST"
else
  echo "找不到备份，改为直接改回 3000"
  sed -i 's|proxy_pass http://nexbase_app;|proxy_pass http://127.0.0.1:3000;|g' "$TARGET"
fi

nginx -t 2>&1 && systemctl reload nginx && echo "Nginx 已重载"

sleep 2
curl -s -o /dev/null -w "站点状态=%{http_code}\n" http://127.0.0.1/
docker ps --format '{{.Names}} {{.Status}}'
free -m | awk '/^Mem:/ {print "可用内存 "$7" MB"}'
