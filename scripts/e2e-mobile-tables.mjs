import { chromium, devices } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3162";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

async function checkTable(path, label) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const result = await page.evaluate(() => {
    const table = document.querySelector("table");
    if (!table) return { found: false };
    const wrapper = table.parentElement;
    const style = getComputedStyle(wrapper);
    return {
      found: true,
      scrollable: style.overflowX === "auto" || style.overflowX === "scroll",
      tableWidth: table.scrollWidth,
      wrapperWidth: wrapper.clientWidth,
    };
  });
  console.log(label, JSON.stringify(result));
}

await checkTable("/console/system/users", "1) 用户表：");
await checkTable("/console/analytics", "2) 效率分析表：");
await checkTable("/console/system/dictionaries", "3) 字典表：");

// 页面不应出现横向整页滚动
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
console.log("4) 整页横向溢出像素：", overflow);

await browser.close();
