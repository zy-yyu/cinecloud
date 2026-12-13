import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3116";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForTimeout(2000);
console.log("解锁窗口后正确密码 → " + (page.url().includes("/console") ? "登录成功" : "仍被拒绝"));
await browser.close();
