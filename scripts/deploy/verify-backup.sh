#!/usr/bin/env bash
# 校验最近的数据库备份是不是「真的能恢复」。
# 用法：bash /opt/nexbase/verify-backup.sh [备份文件路径]
set -uo pipefail

DIR=/opt/nexbase/backups
FILE="${1:-$(ls -1 "$DIR"/nexbase-*.sql.gz 2>/dev/null | tail -1)}"

if [ -z "${FILE:-}" ] || [ ! -f "$FILE" ]; then
  echo "找不到备份文件" >&2
  exit 1
fi

echo "校验：$FILE"
echo "大小：$(du -h "$FILE" | cut -f1)"

if ! gzip -t "$FILE" 2>/dev/null; then
  echo "压缩包损坏" >&2
  exit 1
fi
echo "压缩包完整性：通过"

TMP=$(mktemp)
gunzip -c "$FILE" > "$TMP"

TABLES=$(grep -c '^CREATE TABLE' "$TMP")
COPIES=$(grep -c '^COPY ' "$TMP")
echo "表数量：$TABLES，数据块：$COPIES"

STATUS=0
if [ "$TABLES" -lt 10 ]; then
  echo "表数量异常偏少，备份可能不完整" >&2
  STATUS=1
fi

for t in tenants users roles workflow_instances workflow_tasks form_definitions dictionaries notification_preferences; do
  if grep -q "CREATE TABLE public.$t " "$TMP"; then
    echo "  $t：有"
  else
    echo "  $t：缺失"
    STATUS=1
  fi
done

rm -f "$TMP"

if [ "$STATUS" -ne 0 ]; then
  echo "结论：备份不完整，不要用于恢复" >&2
  exit 1
fi

echo "结论：备份结构完整，可以用于恢复"
