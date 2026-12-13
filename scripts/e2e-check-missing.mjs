import { chromium } from "playwright-core";

const base = "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1. 用户截图里那条已失效的链接
const dead = await page.goto(base + "/console/workflow/cmxdj3cr400040lrqgmnej6fc", { waitUntil: "domcontentloaded" });
const deadText = await page.locator("body").innerText();
console.log("已删除实例 → 状态码 " + dead.status());
console.log("提示内容：" + (deadText.includes("这条申请已被移除") ? "「这条申请已被移除」✓" : deadText.replace(/\s+/g, " ").slice(0, 60)));

// 2. 仍然有效的演示申请
const alive = await page.goto(base + "/console/workflow/cmxahdw4600040lrqw6ctkokr", { waitUntil: "domcontentloaded" });
const aliveText = await page.locator("body").innerText();
console.log("有效实例 → 状态码 " + alive.status());
console.log("内容： " + (aliveText.includes("参加省级程序设计竞赛集训") ? "正常渲染申请内容 ✓" : aliveText.replace(/\s+/g, " ").slice(0, 60)));

await browser.close();
