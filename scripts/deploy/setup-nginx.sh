#!/usr/bin/env bash
set -euo pipefail

cp /opt/nexbase/nginx-nexbase.conf /etc/nginx/sites-available/nexbase
ln -sf /etc/nginx/sites-available/nexbase /etc/nginx/sites-enabled/nexbase
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo "=== 本地直连应用 ==="
curl -s -o /dev/null -w "app 127.0.0.1:3000 -> %{http_code} (%{time_total}s)\n" --max-time 15 http://127.0.0.1:3000/login

echo "=== 经 Nginx ==="
curl -s -o /dev/null -w "nginx 127.0.0.1:80 -> %{http_code} (%{time_total}s)\n" --max-time 15 http://127.0.0.1/login

echo "=== 容器状态 ==="
docker ps --format '{{.Names}} {{.Status}}'
