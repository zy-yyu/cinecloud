#!/usr/bin/env bash
# 在服务器内部测量页面真实 SSR 时间（绕开公网延迟）
set -uo pipefail

TOKEN=$(. /opt/nexbase/app/.env.production 2>/dev/null; head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)
HASH=$(printf '%s' "$TOKEN" | sha256sum | awk '{print $1}')

sudo -u postgres psql -d nexbase -q -c "
INSERT INTO sessions (id, token_hash, user_id, tenant_id, expires_at, created_at)
SELECT 'bench_session', '$HASH', u.id, u.tenant_id,
       (now() AT TIME ZONE 'UTC') + interval '1 hour', (now() AT TIME ZONE 'UTC')
FROM users u WHERE u.email = 'admin@demo.edu' LIMIT 1
ON CONFLICT (token_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at;" >/dev/null

echo "页面                 第1次   第2次   第3次"
for path in /console /console/system/users /console/system/audit /console/workflow /console/hall; do
  times=""
  for i in 1 2 3; do
    t=$(curl -s -o /dev/null -w "%{time_total}" -H "Cookie: nexbase_session=$TOKEN" "http://127.0.0.1:3000$path")
    ms=$(awk -v t="$t" 'BEGIN {printf "%d", t*1000}')
    times="$times $(printf '%6s' "$ms")"
  done
  printf "%-20s%s\n" "$path" "$times"
done

sudo -u postgres psql -d nexbase -q -c "DELETE FROM sessions WHERE id = 'bench_session';" >/dev/null
echo "（已清理测试会话）"
