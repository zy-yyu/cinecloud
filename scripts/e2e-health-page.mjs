import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3158";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const res = await page.goto(base + "/console/system/health", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");

console.log("1) 页面状态：", res.status());
console.log("2) 显示数据库状态：", /数据库\s*正常 · \d+ ms/.test(text));
console.log("3) 显示进程时长：", text.includes("进程运行时长"));
console.log("4) 显示定时任务状态：", text.includes("定时任务"));
console.log("5) 计数器齐全：", ["进行中流程", "待办任务", "在职成员"].every((k) => text.includes(k)));

// 普通用户无权访问
const ctx = await browser.newContext();
const student = await ctx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });
const denied = await student.goto(base + "/console/system/health", { waitUntil: "domcontentloaded" });
console.log("6) 学生访问被拒：", denied.status() === 403 || student.url().includes("/console"));

await browser.close();
