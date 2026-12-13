#!/usr/bin/env bash
# 删除 uploads 目录中"数据库里已没有记录"的孤儿文件
set -euo pipefail
cd /opt/nexbase/app

KEYS=$(mktemp)
sudo -u postgres psql -d nexbase -t -A -c "SELECT storage_key FROM attachments" > "$KEYS"

BEFORE=$(find uploads -type f 2>/dev/null | wc -l)
DELETED=0

while IFS= read -r file; do
  rel="${file#uploads/}"
  if ! grep -qxF "$rel" "$KEYS"; then
    rm -f "$file"
    DELETED=$((DELETED + 1))
  fi
done < <(find uploads -type f 2>/dev/null)

AFTER=$(find uploads -type f 2>/dev/null | wc -l)
echo "文件数：清理前 $BEFORE，删除 $DELETED，剩余 $AFTER"
rm -f "$KEYS"
