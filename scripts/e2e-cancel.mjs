import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3113";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const student = await login("student@demo.edu", "Student@123");

// 1. 提交一条请假申请（会排在最前面）
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "撤回功能验证申请");
await student.fill("#startDate", "2026-12-25");
await student.fill("#endDate", "2026-12-26");
await student.fill("#contact", "13800001111");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交请假申请");

// 2. 审批人待办数量
const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);
const beforeCount = await teacher.locator("article").count();
console.log("2) 撤回前，审批人待办：" + beforeCount + " 条");

// 3. 学生撤回最新一条（列表按时间倒序，第一行就是刚提交的）
await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForSelector("button:has-text('撤回')", { timeout: 20000 });
student.once("dialog", (d) => d.accept());
await student.locator("button:has-text('撤回')").first().click();
await student.waitForTimeout(2500);

const listAfter = await student.locator("main").innerText();
const cancelledCount = (listAfter.match(/已撤销/g) ?? []).length;
console.log("3) 撤回后页面出现「已撤销」：" + cancelledCount + " 处");

// 4. 审批人待办应减少
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);
const afterCount = await teacher.locator("article").count();
console.log("4) 撤回后，审批人待办：" + afterCount + " 条 " + (afterCount < beforeCount ? "（已减少，正确）" : "（未减少，需检查）"));

// 5. 已撤销的单子不应再有撤回按钮（第一行现在是已撤销）
const firstRowButtons = await student.locator("button:has-text('撤回')").count();
console.log("5) 撤回按钮总数（应为剩余进行中的数量）：" + firstRowButtons);

await browser.close();
