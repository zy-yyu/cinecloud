#!/usr/bin/env bash
# 恢复演练：把最新备份还原到临时库，逐表比对行数
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/nexbase/backups}"
SRC_DB="nexbase"
TEST_DB="nexbase_restore_test"
LATEST=$(ls -1t "$BACKUP_DIR"/nexbase-*.sql.gz | head -1)

cd /tmp

echo "=== 使用备份：$LATEST ==="
sudo -u postgres dropdb --if-exists "$TEST_DB" 2>/dev/null || true
sudo -u postgres createdb -O nexbase "$TEST_DB"

echo "=== 还原中 ==="
gunzip -c "$LATEST" | sudo -u postgres psql -q -d "$TEST_DB" >/dev/null 2>&1
echo "还原完成"

count() {
  sudo -u postgres psql -tAc "select count(*) from \"$2\"" "$1" 2>/dev/null | tr -d ' '
}

echo "=== 逐表比对（源库 vs 恢复库）==="
FAIL=0
for t in tenants users roles permissions departments form_definitions workflow_definitions workflow_instances service_items knowledge_documents attachments notifications audit_logs; do
  a=$(count "$SRC_DB" "$t")
  b=$(count "$TEST_DB" "$t")
  if [ "$a" = "$b" ]; then
    echo "  ✓ $t: $a"
  else
    echo "  ✗ $t: 源=$a 恢复=$b"
    FAIL=1
  fi
done

sudo -u postgres dropdb "$TEST_DB"

if [ "$FAIL" -eq 0 ]; then
  echo "=== 恢复演练通过 ==="
else
  echo "=== 恢复演练存在差异 ===" >&2
  exit 1
fi
