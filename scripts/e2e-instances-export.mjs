import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3163";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 效率分析页有导出按钮
await page.goto(base + "/console/analytics", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(900);
console.log("1) 分析页有导出按钮：", (await page.locator('a:has-text("导出数据 CSV")').count()) > 0);

// 2) 导出内容
const res = await page.request.get(base + "/api/export/instances?days=90");
const csv = await res.text();
const lines = csv.trim().split("\r\n");
console.log("2) 导出状态：", res.status(), "行数（含表头）：", lines.length);
console.log("3) 固定表头：", lines[0].includes("编号,流程,申请人,部门,状态,发起时间(UTC),办结时间(UTC),耗时(小时)"));
const header = lines[0].replace(/^\ufeff/, "").split(",");
console.log("4) 动态列数（表单字段）：", header.length - 8);
console.log("5) 表头样例：", header.slice(8, 12).join(" / "));
console.log("6) 带 BOM：", csv.charCodeAt(0) === 0xfeff);

// 3) 按流程过滤
const one = await page.request.get(base + "/api/export/instances?days=90&code=leave-approval");
const oneCsv = await one.text();
console.log("7) 按流程导出行数：", oneCsv.trim().split("\r\n").length);

// 4) 无权限
const ctx = await browser.newContext();
const student = await ctx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });
const denied = await student.request.get(base + "/api/export/instances");
console.log("8) 学生导出被拒：", denied.status());

await browser.close();
