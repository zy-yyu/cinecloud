import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3107";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 制造一条可审计操作：建一个事项
await page.goto(base + "/console/system/service-items/new", { waitUntil: "domcontentloaded" });
const suffix = String(Date.now()).slice(-6);
const itemName = "审计测试" + suffix;
await page.fill("#name", itemName);
await page.fill("#code", "audit-" + suffix);
await page.selectOption("#formCode", { index: 1 });
await page.selectOption("#workflowCode", { index: 1 });
await page.click("button:has-text('创建事项')");
await page.waitForURL("**/console/system/service-items", { timeout: 20000 });

await page.goto(base + "/console/system/audit", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=审计日志", { timeout: 20000 });
const count = await page.locator("ul > li").count();
const text = await page.locator("main").innerText();
console.log("1) 审计页可访问，记录数：" + count);
console.log("2) 出现登录记录：" + (text.includes("登录") ? "是" : "否"));
console.log("3) 出现新建事项记录：" + (text.includes("新建事项") ? "是" : "否"));

await page.goto(base + "/console/system/audit?action=LOGIN", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const loginOnly = await page.locator("ul > li").count();
const firstChip = (await page.locator("ul > li span.rounded-full").first().innerText()).trim();
console.log("4) 按动作筛选后记录数：" + loginOnly + "，首条标签：" + firstChip + (firstChip === "登录" ? "（正确）" : "（异常）"));

const details = await page.locator("summary:has-text('查看详情')").count();
console.log("5) 详情可展开的条目：" + details);

// 收尾：删掉测试事项，保持数据干净
await page.goto(base + "/console/system/service-items", { waitUntil: "domcontentloaded" });
await page.once("dialog", (dialog) => dialog.accept());
await page.locator(`tr:has-text("${itemName}") button:has-text("删除")`).click();
await page.waitForTimeout(1200);
console.log("6) 测试事项已清理");

await browser.close();
