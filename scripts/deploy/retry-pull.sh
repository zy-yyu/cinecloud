#!/usr/bin/env bash
pkill -f "bash release.sh" 2>/dev/null || true
sleep 1
echo "== 当前镜像 =="
docker images --format '{{.Repository}}:{{.Tag}}' | head -5
echo "== 尝试拉取（最多 120 秒）=="
timeout 120 docker pull ghcr.1ms.run/zy-yyu/nexbase:latest 2>&1 | tail -6
echo "== 拉取结果码 $? =="
docker images --format '{{.Repository}}:{{.Tag}}' | grep -c "1ms.run" || true
