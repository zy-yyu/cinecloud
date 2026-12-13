#!/usr/bin/env bash
set -uo pipefail
COOKIE=$(cat /opt/nexbase/sess.cookie)

echo "=== 1. 轮询分发（公网入口 10 次）==="
OK=0
for i in $(seq 1 10); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/)
  [ "$CODE" = "200" ] && OK=$((OK+1))
done
echo "  200 次数：$OK/10"

echo "=== 2. 会话跨实例（同一 Cookie 打两个端口）==="
A=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3000/console)
B=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3001/console)
echo "  实例 A(3000)：$A   实例 B(3001)：$B"

echo "=== 3. 现有附件跨实例读取 ==="
ATT=$(sudo -u postgres psql -d nexbase -t -A -c "SELECT id FROM attachments LIMIT 1" 2>/dev/null)
if [ -n "$ATT" ]; then
  A2=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3000/api/files/$ATT)
  B2=$(curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $COOKIE" http://127.0.0.1:3001/api/files/$ATT)
  echo "  附件 $ATT → A:$A2  B:$B2"
else
  echo "  当前没有附件记录，跳过"
fi

echo "=== 4. 故障切换（停掉实例 B）==="
docker stop nexbase-app-2 >/dev/null 2>&1
sleep 3
OK2=0
for i in $(seq 1 10); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/)
  [ "$CODE" = "200" ] && OK2=$((OK2+1))
done
echo "  停掉 B 后 200 次数：$OK2/10"
