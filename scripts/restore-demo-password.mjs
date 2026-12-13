import { hash } from "bcryptjs";
import { execFileSync } from "node:child_process";

// 演示账号的密码不满足现行策略（含邮箱前缀），改密入口不让他们改回去，
// 这里直接改库恢复，仅用于本地/演示环境。
const email = process.argv[2] ?? "teacher@demo.edu";
const password = process.argv[3] ?? "Teacher@123";

const passwordHash = await hash(password, 10);
const sql = `UPDATE users SET password_hash = '${passwordHash}' WHERE email = '${email}';`;

execFileSync(
  "D:/VirtualC/AppAndPkg/Language/scoop/apps/postgresql/current/bin/psql.exe",
  ["-h", "127.0.0.1", "-U", "nexbase", "-d", "nexbase", "-c", sql],
  { env: { ...process.env, PGPASSWORD: "nexbase" }, stdio: "inherit" },
);

console.log("已恢复", email);
