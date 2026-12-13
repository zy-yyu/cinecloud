import { chromium } from "playwright-core";

const base = "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });

// 1. 学生提交一条新的请假，制造待办
const s1 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await s1.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await s1.fill("#email", "student@demo.edu");
await s1.fill("#password", "Student@123");
await s1.click("button[type=submit]");
await s1.waitForURL("**/console", { timeout: 30000 });

await s1.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await s1.waitForSelector("text=学生请假", { timeout: 20000 });
await s1.waitForTimeout(400);
await s1.screenshot({ path: "docs/assets/shot-hall.png" });

await s1.click("a:has-text('学生请假')");
await s1.waitForSelector("#reason", { state: "visible", timeout: 20000 });
await s1.fill("#reason", "参加省级程序设计竞赛集训");
await s1.fill("#startDate", "2026-12-08");
await s1.fill("#endDate", "2026-12-10");
await s1.fill("#contact", "13800001111");
await s1.click("label:has-text('病假') input");
await s1.click("button:has-text('提交请假')");
await s1.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("学生已提交");

// 2. 审批人视角
const s2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await s2.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await s2.fill("#email", "teacher@demo.edu");
await s2.fill("#password", "Teacher@123");
await s2.click("button[type=submit]");
await s2.waitForURL("**/console", { timeout: 30000 });

await s2.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await s2.waitForSelector("article h3", { timeout: 20000 });
await s2.waitForTimeout(400);
console.log("待办数量:", await s2.locator("article h3").count());

// 3. 详情页
await s2.locator("a:has-text('查看详情')").first().click();
await s2.waitForSelector("text=流转记录", { timeout: 20000 });
await s2.waitForTimeout(400);
await s2.screenshot({ path: "docs/assets/shot-workflow.png" });
console.log("已截详情页:", s2.url());

await browser.close();
