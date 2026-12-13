import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3121";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#reason", { timeout: 20000 });
await page.fill("#reason", "级联删除验证申请");
await page.fill("#startDate", "2026-12-30");
await page.fill("#endDate", "2026-12-31");
await page.fill("#contact", "13100001111");
await page.locator("label:has-text('事假') input").first().check();
await page.click("button:has-text('提交')");
await page.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("已提交一条申请");
await browser.close();
