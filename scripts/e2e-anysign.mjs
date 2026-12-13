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
await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForSelector("#reason", { timeout: 20000 });
await student.fill("#reason", "或签流程验证申请");
await student.fill("#startDate", "2026-12-17");
await student.fill("#endDate", "2026-12-18");
await student.fill("#contact", "13300002222");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交申请（或签节点）");

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);

const dean = await login("dean@demo.edu", "Dean@123");
await dean.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await dean.waitForTimeout(900);

// 审批人一人通过即可
const btn = teacher.locator("button:has-text('同意')").first();
teacher.once("dialog", (d) => d.accept());
await btn.click();
await teacher.waitForTimeout(2000);
console.log("2) 审批人（其中一人）点了同意");

await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(900);
const text = await student.locator("main").innerText();
console.log("3) 或签一人通过后状态：" + (text.includes("已办结") ? "已办结（正确）" : "未办结（异常）"));

// 院长的同节点待办应已作废
await dean.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await dean.waitForTimeout(900);
// 只看"待办"卡片（article），已处理列表里出现节点名是正常的
const deanPending = await dean.locator("article", { hasText: "辅导员审批（或签）" }).count();
console.log("4) 院长待办区是否还有该节点：" + (deanPending > 0 ? "有（未作废，异常）" : "没有（已作废，正确）"));

await browser.close();
