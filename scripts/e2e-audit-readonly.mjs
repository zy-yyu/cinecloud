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
await page.waitForSelector("text=审计日志", { timeout: 20000 });
console.log("1) 系统管理出现「审计日志」入口");

await page.goto(base + "/console/system/audit", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=审计日志", { timeout: 20000 });
await page.waitForTimeout(800);
const count = await page.locator("ul > li").count();
const firstChip = count > 0 ? (await page.locator("ul > li span.rounded-full").first().innerText()).trim() : "—";
console.log("2) 审计页记录数：" + count + "，首条动作：" + firstChip);
console.log("3) 本次登录是否被记录：" + (firstChip === "登录" ? "是" : "待确认"));

await browser.close();
