#!/usr/bin/env bash
# 上传的脚本可能带 Windows 换行符，会导致 bash 解析失败
for f in /opt/nexbase/*.sh; do
  sed -i 's/\r$//' "$f"
done
echo "已清理换行符"
head -2 /opt/nexbase/release.sh
