import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3154";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const res = await page.goto(base + "/console/hall/paper-submit", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
console.log("1) 事项页状态：", res.status());

const body = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("2) 显示类型提示：", body.includes("仅支持：PDF"));

const input = page.locator('input[type="file"]').first();
const accept = await input.getAttribute("accept");
console.log("3) input accept 属性：", accept);

await browser.close();
