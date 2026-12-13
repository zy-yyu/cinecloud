#!/usr/bin/env bash
echo "=== sites-enabled ==="
ls -la /etc/nginx/sites-enabled/
echo "=== conf.d ==="
ls -la /etc/nginx/conf.d/ 2>/dev/null || echo "none"
echo "=== server 块 ==="
nginx -T 2>/dev/null | grep -n "server {|listen|server_name|proxy_pass|root " | head -40
echo "=== 错误日志 ==="
tail -5 /var/log/nginx/error.log 2>/dev/null || echo "no log"
