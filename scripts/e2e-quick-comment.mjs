import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3168";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(900);

const quick = page.locator('button:has-text("材料齐全，同意")').first();
console.log("1) 出现常用语按钮：", (await quick.count()) > 0);

if ((await quick.count()) > 0) {
  await quick.click();
  await page.waitForTimeout(300);
  const value = await page.locator("textarea").first().inputValue();
  console.log("2) 点击后填入意见框：", value);
}

await browser.close();
