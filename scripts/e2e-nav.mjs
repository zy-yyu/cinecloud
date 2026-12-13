import { chromium } from "playwright-core";
const base = "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.click("header a:has-text('登录')");
await page.waitForURL("**/login", { timeout: 20000 });
console.log("1) 点击「登录」->", page.url());

await page.goto(base + "/", { waitUntil: "domcontentloaded" });
await page.click("header a:has-text('进入控制台')");
await page.waitForURL("**/login", { timeout: 20000 });
console.log("2) 未登录点「进入控制台」->", page.url(), "（被拦到登录页，符合预期）");

await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 30000 });
console.log("3) 登录后 ->", page.url());

const docHref = await page.locator("header a:has-text('文档')").getAttribute("href").catch(() => null);
console.log("4) 导航「文档」链接:", docHref ?? "（登录页无此导航）");
await browser.close();
