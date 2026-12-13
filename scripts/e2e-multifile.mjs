import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";

// 造两个真实的小 PNG，供上传
const dir = "F:/Project/_upload_test";
mkdirSync(dir, { recursive: true });
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
writeFileSync(dir + "/证明1.png", png);
writeFileSync(dir + "/证明2.png", png);

const base = process.argv[2] ?? "http://127.0.0.1:3114";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#reason", { timeout: 20000 });

const hasFileField = await page.locator("text=证明材料").count();
console.log("1) 表单出现「证明材料」多附件字段：" + (hasFileField > 0 ? "是" : "否"));

await page.setInputFiles('input[type="file"]', [dir + "/证明1.png", dir + "/证明2.png"]);
await page.waitForTimeout(2500);
const uploaded = await page.locator("text=/附件 \\d/").count();
console.log("2) 上传后列表中的附件条目数：" + uploaded);

await page.fill("#reason", "多附件提交验证");
await page.fill("#startDate", "2026-12-28");
await page.fill("#endDate", "2026-12-29");
await page.fill("#contact", "13700002222");
await page.locator("label:has-text('病假') input").first().check();
await page.click("button:has-text('提交')");
await page.waitForURL("**/console/hall/mine", { timeout: 30000 });
console.log("3) 提交成功");

// 打开详情，确认附件以链接形式展示
await page.locator('a[href^="/console/workflow/"]').first().click();
await page.waitForTimeout(1500);
const beforeReload = await page.locator('a[href^="/api/files/"]').count();
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const afterReload = await page.locator('a[href^="/api/files/"]').count();
console.log("4a) 客户端跳转后链接数：" + beforeReload + "，强刷新后：" + afterReload);
const detailText = await page.locator("main").innerText();
const linkInfo = await page.locator('a[href^="/api/files/"]').evaluateAll((els) =>
  els.map((e) => `${e.textContent?.trim()}@${e.getAttribute("href")?.slice(-6)}`),
);
console.log("4) 详情页附件链接数：" + linkInfo.length);
console.log("   具体：" + linkInfo.join(" | "));
console.log("5) 详情页包含「附件 1」：" + (detailText.includes("附件 1") ? "是" : "否"));

await browser.close();
