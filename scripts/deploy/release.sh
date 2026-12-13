#!/usr/bin/env bash
set -euo pipefail
cd /opt/nexbase/app

# 镜像来源优先级：
#   1. 阿里云 ACR 专有网络地址（服务器同区域，内网拉取，最快且不计公网流量）
#   2. 阿里云 ACR 公网地址
#   3. ghcr.io 镜像加速
#   4. 全部失败 → 服务器本地构建（带内存守卫）
IMAGE_TAG="/zy-yyu/nexbase:latest"
IMAGE_LOCAL="ghcr.io/zy-yyu/nexbase:latest"
ACR_VPC="crpi-38bmeu3g678wiuei-vpc.cn-hangzhou.personal.cr.aliyuncs.com"
ACR_PUBLIC="crpi-38bmeu3g678wiuei.cn-hangzhou.personal.cr.aliyuncs.com"
PULL_TIMEOUT=90

SOURCES=(
  "${ACR_VPC}${IMAGE_TAG}"
  "${ACR_PUBLIC}${IMAGE_TAG}"
  "${IMAGE_MIRROR:-ghcr.1ms.run/zy-yyu/nexbase:latest}"
  "$IMAGE_LOCAL"
)

echo "=== $(date '+%H:%M:%S') 部署前检查 ==="
FREE_MB=$(free -m | awk '/^Mem:/ {print $7}')
DISK_FREE_GB=$(df -BG --output=avail / | tail -1 | tr -dc '0-9')
echo "可用内存 ${FREE_MB}MB · 磁盘剩余 ${DISK_FREE_GB}GB"

if [ "${DISK_FREE_GB}" -lt 3 ]; then
  echo "磁盘剩余不足 3GB，先清理再部署"
  exit 1
fi

echo "=== 拉取镜像（每源限时 ${PULL_TIMEOUT}s）==="
PULLED=0
for src in "${SOURCES[@]}"; do
  echo "尝试：$src"
  if timeout "$PULL_TIMEOUT" docker pull "$src" >/dev/null 2>&1; then
    docker tag "$src" "$IMAGE_LOCAL"
    PULLED=1
    echo "已拉取：$src"
    break
  fi
  echo "该源不可用，继续"
done

if [ "$PULLED" -eq 0 ]; then
  # 2026-12-09 事故：在应用运行时于生产机构建，2C2G 内存被占满导致整机卡死，
  # 站点失联约 30 分钟。因此默认不再自动本地构建。
  if [ "${ALLOW_LOCAL_BUILD:-0}" != "1" ]; then
    echo "所有镜像源拉取失败，停止部署。"
    echo ""
    echo "出于安全考虑，本脚本不再自动在生产机构建镜像——"
    echo "构建与应用抢内存曾导致整机卡死、站点失联。"
    echo ""
    echo "正确做法：等 CI 构建完成，或把镜像推到 ACR 后重跑本脚本。"
    echo "确实需要在服务器构建时，先停应用再显式授权："
    echo "  docker compose stop app && ALLOW_LOCAL_BUILD=1 bash release.sh"
    exit 1
  fi

  echo "=== 本地构建（已显式授权）==="
  docker compose stop app || true
  sleep 3
  FREE_MB=$(free -m | awk '/^Mem:/ {print $7}')
  echo "停应用后可用内存 ${FREE_MB}MB"
  if [ "${FREE_MB}" -lt 600 ]; then
    echo "内存仍不足（${FREE_MB}MB < 600MB），拒绝构建，恢复服务"
    docker compose up -d
    exit 1
  fi
  docker image prune -f >/dev/null 2>&1 || true
  docker compose build
fi

echo "=== 应用数据库迁移 ==="
docker compose run --rm app pnpm exec prisma migrate deploy

echo "=== 灌入种子数据（幂等，不覆盖已有配置）==="
docker compose run --rm app pnpm exec prisma db seed || echo "种子已存在，跳过"

echo "=== 启动服务 ==="
docker compose up -d

echo "=== 清理旧镜像 ==="
docker image prune -f >/dev/null 2>&1 || true

sleep 5
docker compose ps
