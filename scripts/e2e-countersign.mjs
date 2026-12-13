import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3125";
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

async function approveFirst(page) {
  await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  const before = await page.locator("article").count();
  const btn = page.locator("button:has-text('同意')").first();
  if ((await btn.count()) === 0) return { before, clicked: false };
  page.once("dialog", (d) => d.accept());
  await btn.click();
  await page.waitForTimeout(1800);
  const after = await page.locator("article").count();
  return { before, after, clicked: true };
}

// 1. 学生提交
const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "会签流程验证申请");
await student.fill("#startDate", "2026-12-15");
await student.fill("#endDate", "2026-12-16");
await student.fill("#contact", "13300001111");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交申请");

// 2. 两位会签人都应收到待办
const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);
const teacherTasks = await teacher.locator("article").count();
const teacherSeesCountersign = (await teacher.locator("article").first().innerText()).includes("会签进度");

const dean = await login("dean@demo.edu", "Dean@123");
await dean.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await dean.waitForTimeout(900);
const deanTasks = await dean.locator("article").count();

console.log(`2) 审批人待办 ${teacherTasks} 条（含会签进度提示：${teacherSeesCountersign ? "是" : "否"}），院长待办 ${deanTasks} 条`);

// 3. 审批人先通过 —— 会签未满，流程应仍在审批中
const t = await approveFirst(teacher);
console.log(`3) 审批人通过：待办 ${t.before} → ${t.after}`);

await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(800);
const stillRunning = (await student.locator("main").innerText()).includes("审批中");
console.log("4) 会签未完成，申请状态仍为审批中：" + (stillRunning ? "是（正确）" : "否（异常）"));

// 4. 院长再通过 —— 会签完成，流程结束
const d = await approveFirst(dean);
console.log(`5) 院长通过：待办 ${d.before} → ${d.after}`);

await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(900);
const mineText = await student.locator("main").innerText();
const done = mineText.includes("已办结");
console.log("6) 会签全部通过后状态：" + (done ? "已办结（正确）" : "仍未办结（异常）"));

await browser.close();
