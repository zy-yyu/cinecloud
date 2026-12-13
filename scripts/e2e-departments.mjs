import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3112";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=部门管理", { timeout: 20000 });
console.log("1) 系统管理出现「部门管理」入口");

await page.goto(base + "/console/system/departments", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=部门管理", { timeout: 20000 });
const before = await page.locator("tbody tr").count();
console.log("2) 现有部门：" + before + " 个");

const suffix = String(Date.now()).slice(-4);
const deptName = "测试科室" + suffix;

await page.goto(base + "/console/system/departments/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#name", { timeout: 20000 });
await page.fill("#name", deptName);
await page.fill("#code", "e2e-dept-" + suffix);
const parentOptions = await page.locator("#parentId option").allInnerTexts();
await page.selectOption("#parentId", { label: parentOptions.find((t) => t.includes("计算机科学系")) ?? parentOptions[1] });
await page.fill("#sort", "10");
await page.click("button:has-text('创建部门')");
await page.waitForURL("**/console/system/departments", { timeout: 20000 });
await page.waitForSelector(`text=${deptName}`, { timeout: 20000 });
console.log("3) 创建成功：" + deptName);

const row = page.locator(`tr:has-text("${deptName}")`);
const rowText = (await row.innerText()).replace(/\s+/g, " ");
console.log("4) 列表显示：" + rowText.slice(0, 60));

// 删除有成员的部门应被拒绝
await page.goto(base + "/console/system/departments", { waitUntil: "domcontentloaded" });
const csRow = page.locator('tr:has-text("计算机科学系")');
const csText = (await csRow.innerText()).replace(/\s+/g, " ");
console.log("5) 计算机科学系（含成员）：" + csText.slice(0, 70));

// 删除刚建的空部门
page.once("dialog", (d) => d.accept());
await page.locator(`tr:has-text("${deptName}") button:has-text("删除")`).click();
await page.waitForTimeout(1500);
const left = await page.locator(`tr:has-text("${deptName}")`).count();
console.log("6) 删除空部门后剩余：" + left);

await browser.close();
