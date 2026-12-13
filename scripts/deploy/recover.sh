#!/usr/bin/env bash
# 服务器异常后的恢复脚本：清理 → 拉镜像 → 迁移 → 启动 → 自检
#
# 适用：站点打不开、磁盘吃紧、容器起不来、构建残留堆积
# 用法：bash /opt/nexbase/recover.sh
#
# 注意：绝不删除 docker volume（可能含数据库/附件），只清理镜像与构建缓存。
set -uo pipefail
cd /opt/nexbase/app

echo "=== 1. 体检 ==="
df -h / | tail -1
free -m | head -2
echo "--- 容器 ---"
docker ps -a --format '{{.Names}}	{{.Status}}' || true

DISK_FREE_GB=$(df -BG --output=avail / | tail -1 | tr -dc '0-9')
echo "磁盘剩余 ${DISK_FREE_GB}GB"

if [ "${DISK_FREE_GB}" -lt 5 ]; then
  echo "=== 2. 清理镜像与构建缓存（不动 volume）==="
  docker image prune -af >/dev/null 2>&1 || true
  docker builder prune -af >/dev/null 2>&1 || true
  docker system prune -af >/dev/null 2>&1 || true
  df -h / | tail -1
else
  echo "=== 2. 磁盘充足，跳过清理 ==="
fi

echo "=== 3. 拉取镜像 ==="
IMAGE_TAG="/zy-yyu/nexbase:latest"
ACR_VPC="crpi-38bmeu3g678wiuei-vpc.cn-hangzhou.personal.cr.aliyuncs.com"
ACR_PUBLIC="crpi-38bmeu3g678wiuei.cn-hangzhou.personal.cr.aliyuncs.com"
LOCAL="ghcr.io/zy-yyu/nexbase:latest"

PULLED=0
for src in "${ACR_VPC}${IMAGE_TAG}" "${ACR_PUBLIC}${IMAGE_TAG}" "${LOCAL}"; do
  echo "尝试：$src"
  if timeout 90 docker pull "$src" >/dev/null 2>&1; then
    docker tag "$src" "$LOCAL"
    PULLED=1
    echo "已拉取：$src"
    break
  fi
done

if [ "$PULLED" -eq 0 ]; then
  echo "所有镜像源均不可用，保留现有镜像继续启动"
fi

echo "=== 4. 数据库迁移 ==="
docker compose run --rm app pnpm exec prisma migrate deploy || echo "迁移失败或无需迁移，继续"

echo "=== 5. 启动服务 ==="
docker compose up -d

echo "=== 6. 健康检查（最多等 120 秒）==="
OK=0
for i in $(seq 1 60); do
  if curl -sf http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    OK=1
    break
  fi
  sleep 2
done

if [ "$OK" -eq 1 ]; then
  echo "服务已就绪："
  curl -s http://127.0.0.1:3000/api/health
  echo
  docker compose ps
else
  echo "服务未在 120 秒内就绪，最近日志："
  docker compose logs --tail 40 app
  exit 1
fi
