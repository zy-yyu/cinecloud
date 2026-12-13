import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3103";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const admin = await login("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("text=事项管理", { timeout: 20000 });
console.log("1) 系统管理页可访问，事项管理入口存在");

await admin.goto(base + "/console/system/service-items/new", { waitUntil: "domcontentloaded" });
await admin.fill("#name", "测试事项");
await admin.fill("#code", "test-item");
await admin.fill("#category", "测试分类");
await admin.fill("#description", "端到端测试创建的事项");
const formOptions = await admin.locator("#formCode option").count();
const workflowOptions = await admin.locator("#workflowCode option").count();
await admin.selectOption("#formCode", { index: 1 });
await admin.selectOption("#workflowCode", { index: 1 });
await admin.click("button:has-text('创建事项')");
await admin.waitForURL("**/console/system/service-items", { timeout: 20000 });
await admin.waitForSelector("text=测试事项", { timeout: 20000 });
console.log("2) 创建成功，表单选项 " + (formOptions - 1) + " 个，流程选项 " + (workflowOptions - 1) + " 个");

const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await student.waitForSelector("text=测试事项", { timeout: 20000 });
console.log("3) 学生端大厅立即出现「测试事项」，无需重启");

await admin.reload({ waitUntil: "domcontentloaded" });
await admin.once("dialog", (d) => d.accept());
await admin.locator("tr:has-text('测试事项') button:has-text('删除')").click();
await admin.waitForTimeout(1500);
const stillThere = await admin.locator("tr:has-text('测试事项')").count();
console.log("4) 删除后列表剩余条目：" + stillThere);

await student.reload({ waitUntil: "domcontentloaded" });
await student.waitForTimeout(800);
const inHall = await student.locator("text=测试事项").count();
console.log("5) 删除后学生端大厅剩余：" + inHall);

await browser.close();
