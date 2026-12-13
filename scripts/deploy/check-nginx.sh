#!/usr/bin/env bash
echo "=== 配置里是否有我们的 upstream ==="
nginx -T 2>/dev/null | grep -c "proxy_pass http://127.0.0.1:3000" || true

echo "=== 重新加载 ==="
systemctl restart nginx
sleep 2

echo "=== 经 Nginx 访问 ==="
curl -s -o /dev/null -w "http://127.0.0.1/login -> %{http_code}\n" --max-time 15 http://127.0.0.1/login
curl -s -o /dev/null -w "http://127.0.0.1/      -> %{http_code}\n" --max-time 15 http://127.0.0.1/

echo "=== 响应头 ==="
curl -s -I --max-time 15 http://127.0.0.1/login | head -8

echo "=== nginx 进程 ==="
ps aux | grep -c "[n]ginx: worker"
