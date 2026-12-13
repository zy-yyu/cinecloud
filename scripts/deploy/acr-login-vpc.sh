#!/usr/bin/env bash
set -euo pipefail

ACR_VPC="crpi-38bmeu3g678wiuei-vpc.cn-hangzhou.personal.cr.aliyuncs.com"
ACR_PUBLIC="crpi-38bmeu3g678wiuei.cn-hangzhou.personal.cr.aliyuncs.com"

echo "=== 登录 VPC 地址 ==="
echo 'Qh2212508022.' | docker login --username nick1733880365 --password-stdin "$ACR_VPC"

echo "=== 公网地址检查镜像是否存在 ==="
timeout 40 docker manifest inspect "$ACR_PUBLIC/zy-yyu/nexbase:latest" >/dev/null 2>&1 \
  && echo "公网可见：镜像已推送" \
  || echo "公网也不可见：镜像未推送成功"

echo "=== 从 VPC 拉取 ==="
START=$(date +%s)
if timeout 180 docker pull "$ACR_VPC/zy-yyu/nexbase:latest"; then
  END=$(date +%s)
  echo "拉取成功，耗时 $((END-START)) 秒"
else
  echo "拉取失败"
fi
