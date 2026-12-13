#!/usr/bin/env bash
echo "=== 构建日志尾部 ==="
tail -6 /opt/nexbase/build.log 2>/dev/null || echo "（无日志）"
echo "=== 容器 ==="
docker ps --format '{{.Names}} {{.Status}}'
echo "=== 健康检查 ==="
curl -s -o /dev/null -w "health=%{http_code}\n" http://127.0.0.1:3000/api/health
echo "=== 内存 ==="
free -m | awk '/^Mem:/ {print "可用 "$7" MB"}'
