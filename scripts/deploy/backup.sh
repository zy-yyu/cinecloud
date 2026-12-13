#!/usr/bin/env bash
# 备份：数据库 pg_dump + 附件目录，保留最近 N 份
# 安装在服务器 /opt/nexbase/bin/backup.sh，由 cron 每天执行
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/nexbase/backups}"
DB_NAME="${DB_NAME:-nexbase}"
UPLOAD_DIR="${UPLOAD_DIR:-/opt/nexbase/app/uploads}"
RETENTION="${RETENTION:-14}"
STAMP=$(date '+%Y%m%d-%H%M%S')
DB_FILE="$BACKUP_DIR/${DB_NAME}-${STAMP}.sql.gz"
UPLOAD_FILE="$BACKUP_DIR/uploads-${STAMP}.tar.gz"

mkdir -p "$BACKUP_DIR"
cd /tmp

echo "=== $(date '+%F %T') 开始备份 ==="

# 1. 数据库：用本地 peer 认证，避免把密码写进脚本
if ! sudo -u postgres pg_dump --no-owner --no-privileges "$DB_NAME" | gzip -9 > "$DB_FILE"; then
  echo "数据库备份失败" >&2
  rm -f "$DB_FILE"
  exit 1
fi
if ! gzip -t "$DB_FILE" 2>/dev/null; then
  echo "数据库备份文件损坏" >&2
  rm -f "$DB_FILE"
  exit 1
fi
echo "数据库：$DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

# 2. 附件：只备数据库会导致恢复后附件全部失效
if [ -d "$UPLOAD_DIR" ] && [ -n "$(ls -A "$UPLOAD_DIR" 2>/dev/null)" ]; then
  tar -czf "$UPLOAD_FILE" -C "$(dirname "$UPLOAD_DIR")" "$(basename "$UPLOAD_DIR")"
  echo "附件：  $UPLOAD_FILE ($(du -h "$UPLOAD_FILE" | cut -f1))"
else
  echo "附件目录为空，跳过"
fi

# 3. 保留最近 N 份
for pattern in "$DB_NAME"-*.sql.gz uploads-*.tar.gz; do
  OLD=$(ls -1t "$BACKUP_DIR"/$pattern 2>/dev/null | tail -n +$((RETENTION + 1)) | wc -l)
  if [ "${OLD:-0}" -gt 0 ]; then
    ls -1t "$BACKUP_DIR"/$pattern | tail -n +$((RETENTION + 1)) | xargs -r rm -f
    echo "清理 $OLD 份过期 $pattern"
  fi
done

echo "=== 当前备份 ==="
ls -lh "$BACKUP_DIR" | tail -6
