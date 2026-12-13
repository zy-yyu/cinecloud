import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/workflow/cmxa73f0z0000m08jrvof6dib", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=流转记录", { timeout: 20000 });
const pairs = await page.locator("dl > div").allInnerTexts();
console.log(pairs.map((p) => p.replace(/\s+/g, " ")).join(" | "));
await page.screenshot({ path: "_shots/workflow-detail.png", fullPage: true });
await browser.close();
