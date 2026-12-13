import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3175";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const before = await page.request.get(base + "/api/export/users");
console.log("1) 导出用户：", before.status());
const auditCsv = await page.request.get(base + "/api/export/audit?days=7");
console.log("2) 导出审计：", auditCsv.status());

await page.goto(base + "/console/system/audit", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("3) 审计页出现「导出数据」：", text.includes("导出数据"));

await browser.close();
