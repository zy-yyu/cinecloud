import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3176";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/workflow/all", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const rows1 = await page.locator("table tbody tr").count();
const text1 = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 第一页行数：", rows1, "（应为 20 或更少）");
console.log("2) 出现分页：", /下一页|上一页/.test(text1));

const next = page.locator('a:has-text("下一页")');
if ((await next.count()) > 0) {
  await next.click();
  await page.waitForTimeout(800);
  const rows2 = await page.locator("table tbody tr").count();
  const text2 = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
  console.log("3) 第二页行数：", rows2);
  console.log("4) 地址带 page 参数：", page.url().includes("page=2"));
  console.log("5) 第二页出现「上一页」：", text2.includes("上一页"));
}

await browser.close();
