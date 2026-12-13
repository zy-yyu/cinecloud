import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3177";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
const count = (text.match(/共 (\d+) 条/) ?? [])[1];
console.log("1) 显示总数：", count);
const cards = await page.locator("main a[href^='/console/workflow/']").count();
console.log("2) 首屏条目：", cards, "（不超过 20）");
console.log("3) 分页出现：", /下一页|上一页|第 \d+ \/ \d+ 页/.test(text));

await browser.close();
