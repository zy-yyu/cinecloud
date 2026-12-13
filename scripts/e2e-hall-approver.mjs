import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=我的待办", { timeout: 20000 });
console.log("待办计数:", await page.locator("h2:has-text('我的待办')").innerText());
console.log("待办事项:", (await page.locator("article h3").allInnerTexts()).join(" | "));
console.log("发起人:", (await page.locator("article p").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).join(" | "));
await browser.close();
