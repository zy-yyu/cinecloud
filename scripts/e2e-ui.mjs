import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://127.0.0.1:3108";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=用户管理", { timeout: 20000 });
console.log("1) 用户页标题与账号数：" + (await page.locator("h1").innerText()) + " / " + (await page.locator("p").first().innerText()));

await page.goto(base + "/console/system/users?q=zzz-no-such", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=没有符合条件的账号", { timeout: 20000 });
console.log("2) 空状态：" + (await page.locator("text=没有符合条件的账号").count() > 0 ? "正常显示" : "缺失"));

await page.goto(base + "/console/system/service-items", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=事项管理", { timeout: 20000 });
console.log("3) 事项管理页可访问");

const resp = await page.goto(base + "/console/not-a-real-page", { waitUntil: "domcontentloaded" });
console.log("4) 访问不存在页面状态码：" + resp?.status());
const body = await page.locator("body").innerText();
console.log("   页面提示：" + (body.includes("这个页面不存在") ? "404 页面正常" : body.slice(0, 40)));

await browser.close();
