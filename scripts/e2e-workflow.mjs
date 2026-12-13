import { chromium } from "playwright-core";

const id = process.argv[2];
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=我的待办", { timeout: 20000 });
console.log("1) 待办标题:", await page.locator("h2:has-text('我的待办')").innerText());
console.log("2) 待办卡片:", (await page.locator("article h3").allInnerTexts()).join(" | "));

await page.fill("textarea", "同意，注意出行安全");
await page.click("button:has-text('同意')");
await page.waitForSelector("h2:has-text('我的待办（0）')", { timeout: 20000 });
console.log("3) 处理后:", await page.locator("h2:has-text('我的待办')").innerText());
console.log("4) 已处理条数:", await page.locator("section:has(h2:has-text('已处理')) a").count());
await page.screenshot({ path: "_shots/workflow-board.png", fullPage: true });

await page.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=流转记录", { timeout: 20000 });
const logs = await page.locator("ol li").allInnerTexts();
console.log("5) 流转记录:");
for (const line of logs) console.log("   " + line.replace(/\s+/g, " "));
await page.screenshot({ path: "_shots/workflow-detail.png", fullPage: true });

await browser.close();
