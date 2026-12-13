import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=事项管理", { timeout: 20000 });
const cards = await page.locator("a.group h2").allInnerTexts();
console.log("1) 系统管理入口：" + cards.join(" / "));

await page.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=用户管理", { timeout: 20000 });
console.log("2) 用户列表账号数：" + (await page.locator("tbody tr").count()));

await page.goto(base + "/console/system/roles", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=角色权限", { timeout: 20000 });
const roleNames = await page.locator("tbody tr td:first-child div:first-child").allInnerTexts();
console.log("3) 角色：" + roleNames.join(" / "));

await page.goto(base + "/console/system/service-items", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=事项管理", { timeout: 20000 });
console.log("4) 事项数：" + (await page.locator("tbody tr").count()));

await browser.close();
