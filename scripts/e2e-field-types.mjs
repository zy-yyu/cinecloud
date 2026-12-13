import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3148";
const browser = await chromium.launch({ channel: "msedge", headless: true });

// 每个账号用独立上下文，避免已登录时 /login 被重定向
async function loginAs(email, password) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const admin = await loginAs("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/form/new", { waitUntil: "domcontentloaded" });
await admin.waitForTimeout(800);
const designer = (await admin.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 设计器有「金额」：", designer.includes("金额"), "，有「日期区间」：", designer.includes("日期区间"));

const student = await loginAs("student@demo.edu", "Student@123");
const res = await student.goto(base + "/console/hall/expense-demo", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
console.log("2) 事项页状态：", res.status());

await student.fill("#title", "差旅报销");
await student.fill("#amount", "1234.567");

const dates = student.locator('input[type="date"]');
await dates.nth(0).fill("2026-12-01");
await dates.nth(1).fill("2026-12-05");
await student.click("button:has-text('提交')");
await student.waitForTimeout(2500);

const afterSubmit = (await student.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("3) 提交后跳转：", afterSubmit.includes("我的申请") || afterSubmit.includes("审批中") ? "进入我的申请" : afterSubmit.slice(0, 60));

await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
await student.locator('a[href^="/console/workflow/"]').first().click();
await student.waitForTimeout(1200);
const detail = (await student.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("4) 金额显示千分位：", detail.includes("1,234.57 元"));
console.log("5) 日期区间显示：", detail.includes("2026-12-01 至 2026-12-05"));

await browser.close();
