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

const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForSelector("text=全部申请", { timeout: 20000 });
console.log("1) 流程页有「全部申请」入口");

await teacher.click("a:has-text('全部申请')");
await teacher.waitForURL("**/console/workflow/all", { timeout: 20000 });
await teacher.waitForTimeout(600);
const desc = await teacher.locator("main p").first().innerText();
console.log("2) 审批人数据范围：" + desc.trim().slice(0, 40));

const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
console.log("3) 学生访问全部申请 → " + (student.url().includes("/console") && !student.url().includes("/workflow") ? "被拦回工作台（无审批权限）" : student.url()));

const admin = await login("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("text=数据范围", { timeout: 20000 });
const adminDesc = await admin.locator("main p").first().innerText();
console.log("4) 管理员数据范围：" + adminDesc.trim().slice(0, 40));
const rows = await admin.locator("tbody tr").count();
console.log("5) 管理员可见实例数：" + rows);

await browser.close();
