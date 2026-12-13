import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3161";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const res = await page.goto(base + "/console/analytics", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");

console.log("1) 页面状态：", res.status());
console.log("2) 四个指标卡：", ["发起量", "办结量", "通过率", "平均办结时长"].every((k) => text.includes(k)));
console.log("3) 按流程表：", text.includes("按流程"));
console.log("4) 节点耗时表：", text.includes("节点耗时"));
console.log("5) 有数据行：", /请假|报销|审批/.test(text));

// 切换区间
await page.goto(base + "/console/analytics?days=7", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
const week = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("6) 近 7 天可切换：", week.includes("近 7 天"));

// 普通成员
const ctx = await browser.newContext();
const student = await ctx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });
await student.goto(base + "/console/analytics", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
const studentText = (await student.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("7) 学生看不到效率分析：", !studentText.includes("节点耗时"));

await browser.close();
