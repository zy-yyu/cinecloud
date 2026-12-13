import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await page.waitForSelector("a[href^='/console/workflow/']", { timeout: 20000 });
await page.locator("a[href^='/console/workflow/']").first().click();
await page.waitForSelector("text=流转记录", { timeout: 20000 });

console.log("1) 发起人可查看详情: 是");
console.log("2) 审批按钮数（应为 0）:", await page.locator("button:has-text('同意')").count());
console.log("3) 返回链接:", (await page.locator("main a").first().innerText()).replace(/\s+/g, " "));
console.log("4) 申请内容:", (await page.locator("dl > div").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).join(" | "));
await page.screenshot({ path: "_shots/hall-mine-detail.png", fullPage: true });
await browser.close();
