import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "http://127.0.0.1:3229";
const outDir = process.argv[3] ?? "docs/assets/manual";
const channel = process.env.E2E_CHANNEL ?? "msedge";

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel, headless: true });
const context = await browser.newContext({ viewport: { width: 1040, height: 756 }, deviceScaleFactor: 1 });
const page = await context.newPage();

async function shot(name) {
  await page.waitForTimeout(700);
  const path = join(outDir, name);
  await page.screenshot({ path, fullPage: false });
  console.log("已截图", name);
}

async function login(email, password) {
  await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
}

// 01 登录页
await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await shot("01-login.png");

// 02 工作台（学生）
await login("student@demo.edu", "Student@123");
await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
await shot("02-dashboard.png");

// 03 办事大厅
await page.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await shot("03-hall.png");

// 04 填写申请
await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
await page.fill("#reason", "参加省级程序设计竞赛集训，需要请假三天。").catch(() => {});
await page.fill("#startDate", "2026-12-20").catch(() => {});
await page.fill("#endDate", "2026-12-22").catch(() => {});
await page.fill("#contact", "13800001111").catch(() => {});
await page.locator('label:has-text("病假") input').first().check().catch(() => {});
await shot("04-form-fill.png");

// 05 我的申请
await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await shot("05-my-applications.png");

// 06 我的待办（教师）
await context.clearCookies();
await login("teacher@demo.edu", "Teacher@123");
await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await shot("06-tasks.png");

// 07 申请详情（会签进度）：先造一条会签实例，教师先同意一位
await context.clearCookies();
await login("student@demo.edu", "Student@123");
await page.goto(base + "/console/hall/thesis", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const title = "基于知识图谱的选课推荐方法研究";
await page.fill("#paperTitle", title);
await page.fill("#venue", "校学报");
await page.fill("#publishedAt", "2026-11-20");
await page.fill("#summary", "面向院系课程体系构建知识图谱，给出个性化选课建议。");
await page.locator("form:has(#paperTitle) button[type=submit]").first().click();
await page.waitForTimeout(2200);

await context.clearCookies();
await login("teacher@demo.edu", "Teacher@123");
await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const card = page.locator("article").filter({ hasText: "优秀论文评选" }).first();
if (await card.count()) {
  await card.locator('button:text-is("同意")').first().click();
  await page.waitForTimeout(2000);
}

// 学生视角看详情：处理人状态与 1/2 进度
await context.clearCookies();
await login("student@demo.edu", "Student@123");
await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const link = page.locator(`a:has-text("优秀论文评选")`).first();
if (await link.count()) {
  await link.click();
  await page.waitForTimeout(1200);
}
await shot("07-instance-detail.png");

// 08 表单设计器（管理员）
await context.clearCookies();
await login("admin@demo.edu", "Admin@123");
await page.goto(base + "/console/form/new", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const addText = page.locator('button:has-text("单行文本")').first();
if (await addText.count()) { await addText.click(); await page.waitForTimeout(500); }
await shot("08-form-designer.png");

// 09 流程设计器：打开一个已有流程
await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const wfLink = page.locator('a[href^="/console/system/workflows/"]').first();
if (await wfLink.count()) {
  await wfLink.click();
  await page.waitForTimeout(1000);
}
await shot("09-workflow-designer.png");

// 10 部门导入
await page.goto(base + "/console/system/departments/import", { waitUntil: "domcontentloaded" });
await shot("10-department-import.png");

// 11 用户导入
await page.goto(base + "/console/system/users/import", { waitUntil: "domcontentloaded" });
await shot("11-user-import.png");

// 12 账号安全（学生）
await context.clearCookies();
await login("student@demo.edu", "Student@123");
await page.goto(base + "/console/settings/security", { waitUntil: "domcontentloaded" });
await shot("12-security.png");

await browser.close();
console.log("全部截图完成");
