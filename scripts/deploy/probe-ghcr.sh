#!/usr/bin/env bash
for m in ghcr.1ms.run ghcr.dockerproxy.net ghcr.m.daocloud.io ghcr.nju.edu.cn ghcr.chenby.cn ghcr.io; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --connect-timeout 6 --max-time 12 "https://$m/v2/" || echo ERR)
  echo "$m -> $code"
done
