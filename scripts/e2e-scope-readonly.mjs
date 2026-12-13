import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=全部申请", { timeout: 20000 });
console.log("1) 流程页出现「全部申请」入口");

await page.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=数据范围", { timeout: 20000 });
await page.waitForTimeout(600);
const desc = await page.locator("main p").first().innerText();
console.log("2) 管理员数据范围：" + desc.trim().slice(0, 40));
console.log("3) 可见实例数：" + (await page.locator("tbody tr").count()));

await browser.close();
