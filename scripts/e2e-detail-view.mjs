import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3128";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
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
await student.fill("#reason", "会签详情页验证申请");
await student.fill("#startDate", "2026-12-26");
await student.fill("#endDate", "2026-12-27");
await student.fill("#contact", "13400004444");
await student.locator("label:has-text('事假') input").first().check();
await student.click("button:has-text('提交')");
await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("1) 学生提交会签申请");

// 审批人通过一人
const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(900);
teacher.once("dialog", (d) => d.accept());
await teacher.locator("button:has-text('同意')").first().click();
await teacher.waitForTimeout(1800);
console.log("2) 审批人通过（会签未满）");

// 学生打开详情
await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(800);
await student.locator('a[href^="/console/workflow/"]').first().click();
await student.waitForTimeout(1500);

const body = (await student.locator("main").innerText()).replace(/\s+/g, " ");
console.log("3) 详情页出现「审批节点」区块：" + (body.includes("审批节点") ? "是" : "否"));
console.log("4) 显示会签标记：" + (body.includes("会签") ? "是" : "否"));
console.log("5) 显示每人状态：" + (/张老师 · (已通过|待处理)/.test(body) || body.includes("· 已通过") ? "是" : "否"));
const snippet = body.slice(body.indexOf("审批节点"), body.indexOf("审批节点") + 120);
console.log("   片段：" + snippet);

await browser.close();
