#!/usr/bin/env bash
echo "=== nginx.conf include 行 ==="
grep -n "include" /etc/nginx/nginx.conf
echo "=== nginx -T 前 40 行（含 stderr）==="
nginx -T 2>&1 | head -40
echo "=== 我们的配置文件前 10 行 ==="
head -10 /etc/nginx/sites-available/nexbase
echo "=== 文件类型 ==="
file /etc/nginx/sites-available/nexbase
