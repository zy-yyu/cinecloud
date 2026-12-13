import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3106";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "参加校运动会");
await student.fill("#startDate", "2026-12-15");
await student.fill("#endDate", "2026-12-16");
await student.fill("#contact", "13800002222");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交了一条事假申请");

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/notifications", { waitUntil: "domcontentloaded" });
await teacher.waitForSelector("text=待办：辅导员审批", { timeout: 20000 });
console.log("2) 审批人收到待办通知：是");

const bellBadge = await teacher.locator("header a[aria-label*='未读']").count();
console.log("3) 顶栏铃铛显示未读数：" + (bellBadge > 0 ? "是" : "否"));

await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.locator("a:has-text('查看详情')").first().click();
await teacher.waitForSelector("text=流转记录", { timeout: 20000 });
await teacher.fill("textarea", "同意，注意安全");
await teacher.click("button:has-text('同意')");
await teacher.waitForTimeout(2500);
console.log("4) 审批人已同意");

await student.goto(base + "/console/notifications", { waitUntil: "domcontentloaded" });
await student.waitForSelector("text=已办结", { timeout: 20000 });
console.log("5) 学生收到办结通知：是");

await browser.close();
