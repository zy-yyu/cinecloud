import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3179";
const logFile = process.argv[3] ?? "F:\\Project\\queries.log";

const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

// Next 会预取页面里所有链接，预取也会触达数据库；不排除掉就会把别人的查询算到当前页头上
await page.route("**/*", (route) => {
  const headers = route.request().headers();
  if (headers["next-router-prefetch"] || headers["purpose"] === "prefetch") {
    return route.abort();
  }
  return route.continue();
});

function queryCount() {
  try {
    const buffer = readFileSync(logFile);
    // PowerShell 重定向写出的是 UTF-16LE，先按 BOM/空字节判断编码
    const isUtf16 = buffer[1] === 0 || buffer[0] === 0xff;
    const text = buffer.toString(isUtf16 ? "utf16le" : "utf8");
    return (text.match(/\[db\] /g) ?? []).length;
  } catch {
    return 0;
  }
}

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });
await page.waitForTimeout(1200);

const pages = [
  ["/console", "工作台"],
  ["/console/hall", "办事大厅"],
  ["/console/workflow", "待办"],
  ["/console/workflow/all", "全部申请"],
  ["/console/system/users", "用户管理"],
  ["/console/analytics", "效率分析"],
  ["/console/system/integrity", "数据自检"],
  ["/console/notifications", "消息中心"],
];

let previous = queryCount();
for (const [path, label] of pages) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const now = queryCount();
  console.log(`${label.padEnd(8, "　")} ${path.padEnd(28)} SQL ${now - previous}`);
  previous = now;
}

// 学生视角的事项页（含字典、人员、审批链查询）
const studentCtx = await browser.newContext();
const student = await studentCtx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });

previous = queryCount();
await student.goto(base + "/console/hall/leave-approval", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(1500);
console.log(`${"办事页".padEnd(8, "　")} /console/hall/leave-approval    SQL ${queryCount() - previous}`);

await browser.close();
