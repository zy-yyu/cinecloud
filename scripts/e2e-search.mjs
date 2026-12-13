import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3160";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 头部搜索框
const box = page.locator('input[name="q"]');
await box.waitFor({ state: "visible", timeout: 15000 });
console.log("1) 头部有搜索框：", await box.isVisible());

await box.fill("请假");
await box.press("Enter");
await page.waitForURL("**/console/search**", { timeout: 20000 });
await page.waitForTimeout(900);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("2) 结果页标题：", text.includes("搜索「请假」"));
console.log("3) 找到事项：", text.includes("办事事项"));
console.log("4) 结果计数：", (text.match(/共 (\d+) 条结果/) ?? [])[1] ?? "0");

// 2) 搜不到时给提示
await page.goto(base + "/console/search?q=zzzz-nothing", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const empty = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("5) 无结果提示：", empty.includes("没有找到匹配的内容"));

// 3) 普通成员的范围限制
const ctx = await browser.newContext();
const student = await ctx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });
await student.goto(base + "/console/search?q=demo", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(900);
const studentText = (await student.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("6) 学生看不到成员配置区：", !studentText.includes("配置与成员"));

await browser.close();
