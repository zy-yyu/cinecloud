import { chromium, devices } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3156";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const burger = page.locator('button[aria-label="打开导航菜单"]');
await burger.waitFor({ state: "visible", timeout: 15000 });
console.log("1) 小屏出现汉堡按钮：", await burger.isVisible());

await burger.click();
await page.waitForTimeout(400);
const drawer = page.locator('nav[aria-label="主导航"]');
console.log("2) 抽屉打开：", await drawer.isVisible());
const items = await drawer.locator("a").allInnerTexts();
console.log("3) 抽屉里的菜单：", items.join(" / "));

await drawer.locator('a:has-text("办事大厅")').click();
await page.waitForURL("**/console/hall", { timeout: 20000 });
await page.waitForTimeout(500);
console.log("4) 跳转成功：", page.url().includes("/console/hall"));
console.log("5) 跳转后抽屉自动关闭：", !(await drawer.isVisible()));

// 桌面端不应出现汉堡
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(300);
console.log("6) 桌面端隐藏汉堡：", !(await burger.isVisible()));

await browser.close();
