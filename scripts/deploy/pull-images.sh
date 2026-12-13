#!/usr/bin/env bash
set -euo pipefail
echo "=== node:24-slim ==="
docker pull node:24-slim 2>&1 | tail -2
echo "=== postgres:16-alpine ==="
docker pull postgres:16-alpine 2>&1 | tail -2
echo "=== nginx:1.27-alpine ==="
docker pull nginx:1.27-alpine 2>&1 | tail -2
echo "=== 本地镜像 ==="
docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}'
