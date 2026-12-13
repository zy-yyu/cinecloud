#!/usr/bin/env bash
set -uo pipefail

restore() {
  cd /tmp
  sudo -u postgres psql -d nexbase -q -c "UPDATE users SET email='teacher@demo.edu' WHERE email='3556125860@qq.com';" >/dev/null 2>&1
  echo "已恢复审批人邮箱"
}
trap restore EXIT

echo "=== 1. 临时把审批人邮箱指向真实邮箱 ==="
cd /tmp
sudo -u postgres psql -d nexbase -q -c "UPDATE users SET email='3556125860@qq.com' WHERE email='teacher@demo.edu';"
sudo -u postgres psql -d nexbase -t -A -c "SELECT email FROM users WHERE name='张老师';"

echo "=== 2. 学生提交一条申请（会触发待办邮件）==="
