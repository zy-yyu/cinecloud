#!/usr/bin/env bash
for m in docker.m.daocloud.io docker.1ms.run hub.rat.dev dockerproxy.net docker.1panel.live registry.cn-hangzhou.aliyuncs.com; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --connect-timeout 5 --max-time 8 "https://$m/v2/" || echo "ERR")
  echo "$m -> $code"
done
