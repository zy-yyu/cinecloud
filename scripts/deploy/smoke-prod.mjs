import { chromium } from "playwright-core";

/**
 * 部署后线上自检：拿真实浏览器走一遍关键页面。
 * 用法：node scripts/deploy/smoke-prod.mjs http://101.37.32.204
 */
const base = process.argv[2] ?? "http://101.37.32.204";
const results = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`);
}

const health = await fetch(base + "/api/health").then((r) => r.json()).catch(() => null);
record("健康检查", health?.status === "ok" && health?.database === "up", health ? `db=${health.database}` : "无响应");

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
record("登录页可访问", (await page.locator("#email").count()) > 0);

await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
const loggedIn = await page.waitForURL("**/console", { timeout: 30000 }).then(() => true).catch(() => false);
record("管理员登录", loggedIn);

if (loggedIn) {
  await page.waitForTimeout(1500);
  const dash = await page.locator("main").first().innerText();
  record("工作台看板", dash.includes("本月申请") && dash.includes("申请趋势"));
}

const pages = [
  ["/console/hall", "办事大厅"],
  ["/console/workflow", "流程管理"],
  ["/console/form", "表单管理"],
  ["/console/system/users", "用户管理"],
  ["/console/system/departments/import", "部门批量导入"],
  ["/console/form/import", "表单导入"],
];
for (const [path, label] of pages) {
  const res = await page.goto(base + path, { waitUntil: "domcontentloaded" }).catch(() => null);
  record(label, res?.status() === 200, res ? String(res.status()) : "请求失败");
}

record("页面无 JS 报错", errors.length === 0, errors.slice(0, 2).join("; "));

await browser.close();

const failed = results.filter((item) => !item.ok);
console.log(`\n通过 ${results.length - failed.length}/${results.length}`);
process.exit(failed.length === 0 ? 0 : 1);
