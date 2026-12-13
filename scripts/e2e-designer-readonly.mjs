import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=流程设计", { timeout: 20000 });
console.log("1) 系统管理出现「流程设计」入口");

await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=流程设计", { timeout: 20000 });
await page.waitForTimeout(600);
const rows = await page.locator("tbody tr").count();
const names = await page.locator("tbody tr td:first-child a").allInnerTexts();
console.log("2) 流程列表：" + rows + " 条 —— " + names.join(" / "));

await page.goto(base + "/console/system/workflows/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#name", { timeout: 20000 });
const preview = await page.locator("text=流程预览").count();
console.log("3) 新建页可打开，预览区块：" + (preview > 0 ? "有" : "无"));

await browser.close();
