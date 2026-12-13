import { chromium } from "playwright-core";

const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

await page.goto(base + "/console", { waitUntil: "networkidle" });
console.log("unauth redirect ->", page.url());

await page.goto(base + "/login", { waitUntil: "networkidle" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });
await page.waitForLoadState("networkidle");
console.log("after login ->", page.url());
console.log("nav:", (await page.locator("aside nav > *").allInnerTexts()).join(" | "));
console.log("header:", (await page.locator("header").first().innerText()).replace(/\n/g, " / "));
await page.screenshot({ path: "_shots/console-student.png", fullPage: false });

await page.click("text=退出登录");
await page.waitForURL("**/login", { timeout: 15000 });
console.log("after logout ->", page.url());

await browser.close();
