#!/usr/bin/env bash
set -euo pipefail

echo "=== 写入 daemon.json ==="
mkdir -p /etc/docker
cat > /etc/docker/daemon.json <<'JSON'
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://docker.1ms.run",
    "https://dockerproxy.net"
  ],
  "log-driver": "json-file",
  "log-opts": { "max-size": "20m", "max-file": "3" }
}
JSON
systemctl daemon-reload
systemctl restart docker
sleep 3
systemctl is-active docker

echo "=== 拉取测试 ==="
timeout 240 docker pull node:24-slim 2>&1 | tail -4
