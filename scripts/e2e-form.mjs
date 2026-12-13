import { chromium } from "playwright-core";

const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/form/certificate", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#studentNo", { state: "visible", timeout: 20000 });

console.log("1) 初始 address 可见:", (await page.locator("#address").count()) > 0);
await page.click("#needMail");
await page.waitForSelector("#address", { state: "visible", timeout: 5000 });
console.log("2) 勾选邮寄后 address 可见: true");

await page.click("button:has-text('提交申请')");
await page.waitForTimeout(700);
console.log("3) 空提交错误:", (await page.locator("p.text-red-500").allInnerTexts()).join(" / "));

await page.fill("#studentNo", "2023010101");
await page.fill("#name", "李同学");
await page.selectOption("#purpose", "intern");
await page.fill("#address", "江西省南昌市红谷滩区学府大道 1 号");
await page.fill("#remark", "加急办理");
await page.click("button:has-text('提交申请')");
await page.waitForSelector("text=校验通过", { timeout: 15000 });
console.log("4) 服务端返回:", (await page.locator("pre").innerText()).replace(/\s+/g, " "));
await page.screenshot({ path: "_shots/form-submitted.png", fullPage: true });

await page.goto(base + "/console/form/leave", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#reason", { state: "visible", timeout: 20000 });
await page.fill("#reason", "参加竞赛集训");
await page.fill("#contact", "12345");
await page.click("button:has-text('提交请假')");
await page.waitForTimeout(700);
console.log("5) 手机号校验:", (await page.locator("p.text-red-500").allInnerTexts()).join(" / "));

await browser.close();
