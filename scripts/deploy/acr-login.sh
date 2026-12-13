#!/usr/bin/env bash
set -euo pipefail

ACR_PUBLIC="crpi-38bmeu3g678wiuei.cn-hangzhou.personal.cr.aliyuncs.com"
ACR_VPC="crpi-38bmeu3g678wiuei-vpc.cn-hangzhou.personal.cr.aliyuncs.com"

echo "=== 登录 ACR ==="
echo 'Qh2212508022.' | docker login --username nick1733880365 --password-stdin "$ACR_PUBLIC"

echo "=== VPC 地址解析 ==="
getent hosts "$ACR_VPC" || echo "VPC 地址未解析"

echo "=== 尝试拉到已存在的镜像清单（首次推送前会失败，属正常）==="
timeout 40 docker manifest inspect "$ACR_PUBLIC/zy-yyu/nexbase:latest" >/dev/null 2>&1 \
  && echo "镜像已存在" \
  || echo "镜像暂不存在"
