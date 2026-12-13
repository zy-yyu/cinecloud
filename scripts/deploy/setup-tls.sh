#!/usr/bin/env bash
set -euo pipefail

DOMAIN="zy-yyu.space"
EMAIL="3072997031@qq.com"
WEBROOT="/var/www/certbot"

echo "=== 1/5 检查域名解析 ==="
IP=$(getent hosts "$DOMAIN" | awk '{print $1}' | head -1 || true)
echo "$DOMAIN -> ${IP:-未解析}"
if [ "${IP:-}" != "101.37.32.204" ]; then
  echo "解析尚未指向本机，终止。当前: ${IP:-无}"
  exit 1
fi

echo "=== 2/5 安装 certbot ==="
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq certbot >/dev/null
mkdir -p "$WEBROOT"

echo "=== 3/5 申请证书 ==="
certbot certonly --webroot -w "$WEBROOT" \
  -d "$DOMAIN" -d "www.$DOMAIN" \
  --non-interactive --agree-tos -m "$EMAIL" \
  --keep-until-expiring

echo "=== 4/5 应用 HTTPS 配置 ==="
cp /opt/nexbase/nginx-nexbase-tls.conf /etc/nginx/sites-available/nexbase-tls
ln -sf /etc/nginx/sites-available/nexbase-tls /etc/nginx/sites-enabled/nexbase-tls
nginx -t
systemctl reload nginx

echo "=== 5/5 自动续期 ==="
systemctl enable --now certbot.timer >/dev/null 2>&1 || true
systemctl list-timers certbot.timer --no-pager | head -3 || true

echo "=== 验证 ==="
curl -s -o /dev/null -w "https 本机 -> %{http_code}\n" --max-time 15 "https://$DOMAIN/login" || true
