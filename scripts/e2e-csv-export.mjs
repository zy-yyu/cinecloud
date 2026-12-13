import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3153";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function loginAs(email, password) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const admin = await loginAs("admin@demo.edu", "Admin@123");

// 1) 用户导出
const users = await admin.request.get(base + "/api/export/users");
const userCsv = await users.text();
console.log("1) 用户导出状态：", users.status(), "类型：", users.headers()["content-type"]);
console.log("2) 带 BOM：", userCsv.charCodeAt(0) === 0xfeff);
console.log("3) 表头正确：", userCsv.includes("姓名,邮箱,部门,角色,状态"));
console.log("4) 行数（含表头）：", userCsv.trim().split("\r\n").length);

// 2) 审计导出
const audit = await admin.request.get(base + "/api/export/audit?days=30");
const auditCsv = await audit.text();
console.log("5) 审计导出状态：", audit.status(), "行数：", auditCsv.trim().split("\r\n").length);

// 3) 普通用户无权导出
const student = await loginAs("student@demo.edu", "Student@123");
const denied = await student.request.get(base + "/api/export/users");
const body = await denied.json().catch(() => null);
console.log("6) 学生导出被拒：", denied.status(), body?.error?.code ?? "");

await browser.close();
