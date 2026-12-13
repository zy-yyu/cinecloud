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

const student = await login("student@demo.edu", "Student@123");
await student.context().clearCookies;
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "转办功能验证申请");
await student.fill("#startDate", "2026-12-19");
await student.fill("#endDate", "2026-12-20");
await student.fill("#contact", "13300003333");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交申请");

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);
const before = await teacher.locator("article").count();

// 点第一张卡片的转办
const card = teacher.locator("article").first();
await card.locator("button:has-text('转办')").click();
await teacher.waitForTimeout(1200);
const hasSelect = await card.locator("select").count();
console.log("2) 打开转办面板，出现候选人下拉：" + (hasSelect > 0 ? "是" : "否"));

const select = card.locator("select").first();
const targetValue = await select.inputValue();
const targetText = await select.locator(`option[value="${targetValue}"]`).innerText();
await card.locator("button:has-text('确认转办')").click();
await teacher.waitForTimeout(2000);
const after = await teacher.locator("article").count();
console.log(`3) 转办给「${targetText.trim()}」，审批人待办：${before} → ${after}（应减少 1）`);
console.log("4) 候选人是否都具备审批权限：见上（不含学生账号即为正确）");

await browser.close();
