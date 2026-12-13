#!/usr/bin/env bash
for m in ghcr.m.daocloud.io ghcr.dockerproxy.net ghcr.chenby.cn ghcr.io; do
  echo "== $m =="
  if timeout 90 docker pull "$m/zy-yyu/nexbase:latest" >/tmp/pull.log 2>&1; then
    echo "成功：$m"
    exit 0
  else
    echo "失败，最后一行：$(tail -1 /tmp/pull.log)"
  fi
done
echo "全部失败"
exit 1
