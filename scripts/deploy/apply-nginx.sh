#!/usr/bin/env bash
set -euo pipefail

TARGET=$(ls /etc/nginx/sites-enabled/nexbase 2>/dev/null || ls /etc/nginx/conf.d/nexbase.conf)
BACKUP_DIR=/opt/nexbase/nginx-backups
mkdir -p "$BACKUP_DIR"

# 备份不能放在 sites-enabled 里：nginx 会把同目录下所有文件都加载，
# 导致"duplicate default server"
BACKUP="$BACKUP_DIR/nexbase.conf.$(date +%Y%m%d%H%M%S)"
cp "$TARGET" "$BACKUP"
echo "已备份到 $BACKUP"

# 清理历史误留的备份
rm -f "$TARGET".bak.*

cp /opt/nexbase/nginx-nexbase.conf "$TARGET"

if nginx -t 2>&1; then
  systemctl reload nginx
  echo "已重载 Nginx"
else
  echo "配置有误，回滚"
  cp "$BACKUP" "$TARGET"
  exit 1
fi

sleep 2
curl -s -o /dev/null -w "站点状态=%{http_code}\n" http://127.0.0.1/
