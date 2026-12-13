import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3147";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/settings/notifications", { waitUntil: "domcontentloaded" });
await teacher.waitForSelector("table", { timeout: 20000 });

const before = (await teacher.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 设置页列出三类通知：", ["有新待办", "申请办结", "申请被驳回"].every((k) => before.includes(k)));

// 关掉「有新待办」的站内信
const row = teacher.locator("tr", { hasText: "有新待办" });
await row.locator('input[type="checkbox"]').first().uncheck();
await teacher.click("button:has-text('保存设置')");
await teacher.waitForTimeout(1500);
console.log("2) 保存提示：", (await teacher.locator("main").first().innerText()).includes("已保存"));

// 学生提交一条申请，触发待办通知
const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "通知偏好验证申请");
await student.fill("#startDate", "2026-12-30");
await student.fill("#endDate", "2026-12-31");
await student.fill("#contact", "13700007777");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("3) 学生已提交申请（应触发待办通知）");

// 教师待办仍然存在（业务不受影响），但不应该有新通知
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(800);
const tasks = await teacher.locator("article").count();
console.log("4) 教师待办数量：", tasks, "（业务不受影响）");

await teacher.goto(base + "/console/settings/notifications", { waitUntil: "domcontentloaded" });
await teacher.waitForSelector("table", { timeout: 20000 });
const after = (await teacher.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("5) 设置持久化（重新进入仍为关闭）：", after.includes("关闭"));

await browser.close();
