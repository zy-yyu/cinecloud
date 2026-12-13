import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3155";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await page.waitForSelector('input[name="ids"]', { timeout: 20000 });

const boxes = page.locator('input[name="ids"]');
const total = await boxes.count();
console.log("1) 每行有选择框，数量：", total);

// 全选
await page.locator('input[aria-label="全选本页"]').check();
const checked = await page.locator('input[name="ids"]:checked').count();
console.log("2) 全选生效，已选：", checked);

// 取消全选，改选前两个
await page.locator('input[aria-label="全选本页"]').uncheck();
await boxes.nth(0).check();
await boxes.nth(1).check();
console.log("3) 手动选两个：", await page.locator('input[name="ids"]:checked').count());

await page.selectOption('select[name="status"]', "DISABLED");
await page.click('button:has-text("批量执行")');
await page.waitForTimeout(2500);

const after = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("4) 停用后列表出现「停用」：", after.includes("停用"));

await browser.close();
