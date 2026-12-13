import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3164";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall/leave-cond", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);

const otherField = page.locator("#otherReason");
console.log("1) 初始（未选假别）其他说明可见：", await otherField.isVisible());

await page.selectOption("select#kind", "leave");
await page.waitForTimeout(400);
console.log("2) 选「事假」后隐藏：", (await otherField.count()) === 0 || !(await otherField.isVisible()));

await page.selectOption("select#kind", "other");
await page.waitForTimeout(400);
console.log("3) 选「其他」后出现：", await otherField.isVisible());

// 隐藏时不校验：选事假后只填事由即可提交
await page.selectOption("select#kind", "leave");
await page.waitForTimeout(300);
await page.fill("#reason", "条件联动验证");
await page.click("button:has-text('提交')");
await page.waitForTimeout(2500);
const after = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("4) 隐藏字段不阻塞提交：", after.includes("我的申请") || after.includes("审批中"));

await browser.close();
