#!/usr/bin/env bash
echo "=== 数据库中事项 ==="
sudo -u postgres psql -d nexbase -tc "select code, name, status from service_items;" 2>/dev/null || PGPASSWORD=nexbase_dev_2026 psql -h 127.0.0.1 -U nexbase -d nexbase -tc "select code,name,status from service_items;"
echo "=== 租户 ==="
PGPASSWORD=nexbase_dev_2026 psql -h 127.0.0.1 -U nexbase -d nexbase -tc "select code,name from tenants;"
echo "=== 容器日志（最近 40 行）==="
docker logs nexbase-app --tail 40 2>&1
