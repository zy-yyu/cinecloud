#!/usr/bin/env bash
set -uo pipefail
cd /opt/nexbase/app
COOKIE=$(cat /opt/nexbase/sess.cookie)

docker compose -f docker-compose.yml -f docker-compose.multi.yml up -d app2 >/dev/null 2>&1
for i in $(seq 1 30); do
  curl -sf http://127.0.0.1:3001/api/health >/dev/null 2>&1 && break
  sleep 2
done
echo "实例 B 已启动"

echo "=== 通过实例 B(3001) 上传，经实例 A(3000) 读取 ==="
printf 'cross-instance-file' > /tmp/cross.png
RESP=$(curl -s -H "Cookie: $COOKIE" -F "file=@/tmp/cross.png;type=image/png" http://127.0.0.1:3001/api/upload)
ID=$(echo "$RESP" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
echo "  上传返回 id：$ID"

A=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3000/api/files/$ID)
B=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3001/api/files/$ID)
echo "  经 A 读取：$A   经 B 读取：$B"

echo "=== 内存占用 ==="
free -m | awk '/^Mem:/ {print "  已用 "$3" MB，可用 "$7" MB"}'
