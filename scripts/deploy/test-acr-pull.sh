#!/usr/bin/env bash
ACR_VPC="crpi-38bmeu3g678wiuei-vpc.cn-hangzhou.personal.cr.aliyuncs.com"
echo "=== 从 ACR 内网拉取 ==="
START=$(date +%s)
if timeout 180 docker pull "$ACR_VPC/zy-yyu/nexbase:latest"; then
  END=$(date +%s)
  echo "拉取成功，耗时 $((END-START)) 秒"
else
  echo "拉取失败"
fi
echo "=== 镜像清单 ==="
docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' | head -5
