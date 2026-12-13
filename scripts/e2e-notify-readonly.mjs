import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://101.37.32.204";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const bell = page.locator("header a[aria-label]").first();
try {
  await bell.waitFor({ state: "visible", timeout: 15000 });
  console.log("1) 顶栏铃铛：存在（" + (await bell.getAttribute("aria-label")) + "）");
} catch {
  console.log("1) 顶栏铃铛：15 秒内未出现");
}

await page.goto(base + "/console/notifications", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=消息", { timeout: 20000 });
const body = await page.locator("main").innerText();
console.log("2) 消息页可访问：" + body.split("\n").slice(0, 3).join(" / ").slice(0, 80));

await browser.close();
