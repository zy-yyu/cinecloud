import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3159";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
await page.locator('a[href^="/console/workflow/"]').first().click();
await page.waitForTimeout(1000);

const printLink = page.locator('a[href$="/print"]').first();
console.log("1) 详情页有打印入口：", (await printLink.count()) > 0);

await printLink.click();
await page.waitForTimeout(1200);
const text = (await page.locator("main, body").first().innerText()).replace(/\s+/g, " ");
console.log("2) 打印页含「申请单」：", text.includes("申请单"));
console.log("3) 含申请人/部门/状态：", ["申请人", "部门", "状态"].every((k) => text.includes(k)));
console.log("4) 含审批记录表头：", ["时间", "节点", "处理人", "结果", "意见"].every((k) => text.includes(k)));
console.log("5) 有打印按钮：", (await page.locator('button:has-text("打印")').count()) > 0);

// 打印样式：头部导航在打印时隐藏
const printCss = await page.evaluate(() => {
  const btn = document.querySelector('button[class*="print:hidden"]');
  return btn ? getComputedStyle(btn).display : "none";
});
console.log("6) 打印按钮含 print:hidden 类：", printCss !== null);

await browser.close();
