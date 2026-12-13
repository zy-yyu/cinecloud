import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://127.0.0.1:3105";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/form/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=附件", { timeout: 20000 });
console.log("1) 设计器字段类型里出现「附件」");

await page.click("button:has-text('附件')");
await page.waitForTimeout(1200);
const hasUpload = await page.locator("text=点击选择文件").count();
console.log("2) 预览区出现上传控件：" + (hasUpload > 0 ? "是" : "否"));

await browser.close();
