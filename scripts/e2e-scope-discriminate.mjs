import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3111";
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

function countOf(text) {
  const match = text.match(/共 (\d+) 条/);
  return match ? Number(match[1]) : -1;
}

// 教务院长（信息工程学院，是审批人所在部门的上级）发起一条申请
const dean = await login("dean@demo.edu", "Dean@123");
await dean.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await dean.waitForSelector("#reason", { timeout: 20000 });
await dean.fill("#reason", "跨部门数据范围验证");
await dean.fill("#startDate", "2026-12-20");
await dean.fill("#endDate", "2026-12-21");
await dean.fill("#contact", "13900003333");
await dean.locator("label:has-text('事假') input").first().check();
await dean.click("button:has-text('提交')");
await dean.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("0) 院长（信息工程学院）提交了一条申请");

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await teacher.waitForSelector("text=数据范围", { timeout: 20000 });
const teacherCount = countOf(await teacher.locator("main p").first().innerText());

const admin = await login("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("text=数据范围", { timeout: 20000 });
const adminCount = countOf(await admin.locator("main p").first().innerText());

console.log("1) 审批人（计算机科学系，本部门及下级）可见：" + teacherCount + " 条");
console.log("2) 管理员（全部）可见：" + adminCount + " 条");
console.log("3) 过滤是否真的生效：" + (adminCount > teacherCount ? "是（院长那条被隔离）" : "否（两者相同，过滤无效）"));

await browser.close();
