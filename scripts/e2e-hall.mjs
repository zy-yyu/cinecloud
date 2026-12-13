import { chromium } from "playwright-core";

const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=学生请假", { timeout: 20000 });
console.log("1) 事项目录:", (await page.locator("a.group h3").allInnerTexts()).join(" | "));
await page.screenshot({ path: "_shots/hall.png", fullPage: true });

await page.click("a:has-text('学生请假')");
await page.waitForSelector("#reason", { state: "visible", timeout: 20000 });
await page.fill("#reason", "参加省级程序设计竞赛集训");
await page.fill("#startDate", "2026-12-08");
await page.fill("#endDate", "2026-12-10");
await page.fill("#contact", "13800002222");
await page.click("label:has-text('病假') input");
await page.click("button:has-text('提交请假')");

await page.waitForURL("**/console/hall/mine", { timeout: 20000 });
await page.waitForSelector("text=我的申请", { timeout: 20000 });
const rows = await page.locator("main a").allInnerTexts();
console.log("2) 我的申请:", rows.map((r) => r.replace(/\s+/g, " ")).slice(0, 3).join(" || "));

await page.locator("main a").first().click();
await page.waitForSelector("text=流转记录", { timeout: 20000 });
console.log("3) 详情页按钮（发起人视角应无审批按钮）同意按钮数:", await page.locator("button:has-text('同意')").count());
console.log("4) 返回链接:", await page.locator("main a").first().innerText());
await page.screenshot({ path: "_shots/hall-mine-detail.png", fullPage: true });

await browser.close();
