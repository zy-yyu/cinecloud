#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

echo "=== 安装 PostgreSQL 与 Nginx ==="
apt-get install -y -qq postgresql postgresql-contrib nginx >/dev/null

echo "=== 启动服务 ==="
systemctl enable --now postgresql >/dev/null 2>&1 || true
systemctl enable --now nginx >/dev/null 2>&1 || true

# 密码从环境变量读取，未提供时用演示默认值；生产请显式传入
DB_PASSWORD="${NEXBASE_DB_PASSWORD:-nexbase_dev_2026}"

echo "=== 创建数据库与用户 ==="
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='nexbase'" | grep -q 1 || sudo -u postgres psql -c "CREATE ROLE nexbase LOGIN PASSWORD '${DB_PASSWORD}' CREATEDB;"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='nexbase'" | grep -q 1 ||   sudo -u postgres psql -c "CREATE DATABASE nexbase OWNER nexbase ENCODING 'UTF8';"

echo "=== 版本确认 ==="
psql --version
nginx -v 2>&1
sudo -u postgres psql -tc "SELECT datname FROM pg_database WHERE datname='nexbase';"
free -m | head -2
