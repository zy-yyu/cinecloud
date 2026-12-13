#!/usr/bin/env bash
set -euo pipefail

echo "=== 扩容 swap 到 4G ==="
if [ ! -f /swapfile2 ]; then
  fallocate -l 2G /swapfile2
  chmod 600 /swapfile2
  mkswap /swapfile2 >/dev/null
  swapon /swapfile2
  grep -q '/swapfile2' /etc/fstab || echo '/swapfile2 none swap sw 0 0' >> /etc/fstab
fi
free -m | tail -2

echo "=== 当前应用 ==="
curl -s -o /dev/null -w "login  -> %{http_code}\n" --max-time 10 http://127.0.0.1/login
curl -s -o /dev/null -w "health -> %{http_code}\n" --max-time 10 http://127.0.0.1/api/health

echo "=== 磁盘 ==="
df -h / | tail -1
