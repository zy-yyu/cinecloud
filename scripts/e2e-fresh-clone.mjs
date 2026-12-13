import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3190";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const health = await page.request.get(base + "/api/health");
console.log("1) 健康检查：", health.status(), JSON.stringify(await health.json()));

await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
const title = await page.title();
console.log("2) 首页标题：", title);

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });
await page.waitForTimeout(1000);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("3) 能登录并看到工作台：", text.includes("欢迎回来"));

await page.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const items = await page.locator('a[href^="/console/hall/"]').count();
console.log("4) 办事大厅有事项：", items > 1);

await page.goto(base + "/console/system/integrity", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(900);
const integrity = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("5) 数据自检结论：", (integrity.match(/(全部检查项通过[^。]*|发现 \d+ 类异常[^。]*)/) ?? [])[0] ?? "");

await browser.close();
