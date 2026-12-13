import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3110";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const suffix = String(Date.now()).slice(-5);
const flowName = "测试流程" + suffix;

await page.goto(base + "/console/system/workflows/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#name", { timeout: 20000 });
await page.fill("#name", flowName);
await page.fill("#code", "e2e-flow-" + suffix);
await page.selectOption("#assignee-n1", { index: 1 });
await page.selectOption("#status", "PUBLISHED");
await page.click("button:has-text('创建流程')");
await page.waitForURL("**/console/system/workflows", { timeout: 20000 });
await page.waitForSelector(`text=${flowName}`, { timeout: 20000 });
console.log("1) 创建流程成功：" + flowName);

const row = page.locator(`tr:has-text("${flowName}")`);
console.log("2) 列表中状态：" + (await row.locator("td").nth(1).innerText()).trim());
console.log("3) 节点/连线：" + (await row.locator("td").nth(3).innerText()).trim());

await page.goto(base + "/console/system/service-items/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#workflowCode", { timeout: 20000 });
const options = await page.locator("#workflowCode option").allInnerTexts();
const bound = options.some((text) => text.includes(flowName));
console.log("4) 事项管理可绑定新流程：" + (bound ? "是" : "否"));

await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
page.once("dialog", (d) => d.accept());
await page.locator(`tr:has-text("${flowName}") button:has-text("删除")`).click();
await page.waitForTimeout(1500);
const left = await page.locator(`tr:has-text("${flowName}")`).count();
console.log("5) 删除后剩余：" + left);

await browser.close();
