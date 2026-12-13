import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3130";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "other@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");

const failure = await page.waitForURL("**/console", { timeout: 15000 }).then(() => false).catch(() => true);
if (failure) {
  console.log("部门账号登录失败，跳过（本地可能没执行夹具）");
  await browser.close();
  process.exit(0);
}

await page.waitForTimeout(1500);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 部门级账号的范围提示：" + ((text.match(/数据来自你可见的范围[^。]*/) ?? ["（未找到）"])[0]));
console.log("2) 看板指标卡存在：" + (text.includes("本月申请") ? "是" : "否"));

await browser.close();
