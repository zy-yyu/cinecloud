import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3142";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

// 1) 指标端点默认关闭
const closed = await page.request.get(base + "/api/metrics");
console.log("1) 未配置 token 时指标端点：", closed.status(), closed.status() === 404 ? "（关闭，正确）" : "（异常）");

// 2) 健康检查带请求 ID
const health = await page.request.get(base + "/api/health");
const body = await health.json();
const headerId = health.headers()["x-request-id"];
console.log("2) 健康检查返回 requestId：", Boolean(body.requestId), "响应头也有：", Boolean(headerId));

// 3) 同一个请求头与响应体一致
console.log("3) 请求 ID 一致：", body.requestId === headerId);

// 4) 可访问性：跳转链接与 aria-current
await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 页面是流式渲染的，先等元素出现再断言
await page.waitForSelector('a[href="#main-content"]', { timeout: 15000 });
console.log("4) 跳过导航链接存在：", true);

await page.waitForSelector('nav a[aria-current="page"]', { timeout: 15000 });
const current = page.locator('nav a[aria-current="page"]');
console.log("5) 当前菜单有 aria-current：", (await current.count()) > 0, await current.first().innerText());

const main = page.locator("main#main-content");
console.log("6) main 有 id 供跳转定位：", (await main.count()) > 0);

// 7) 键盘 Tab 第一个可聚焦元素就是跳转链接
await page.keyboard.press("Tab");
const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
console.log("7) 首个 Tab 焦点：", focused.includes("跳到主要内容") ? "跳到主要内容（正确）" : focused.slice(0, 20));

await browser.close();
