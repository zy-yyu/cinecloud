import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3173";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "dean@demo.edu");
await page.fill("#password", "Dean@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const workflow = await page.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
console.log("1) 流程管理可访问：", workflow.status() === 200);

const system = await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
console.log("2) 系统管理是否被拦（tenant_admin 通常无系统权限）：", system.status() === 200 ? "可访问" : "被拦");

const nav = await page.locator("aside").innerText().catch(() => "");
console.log("3) 侧边菜单：", nav.replace(/\s+/g, " ").slice(0, 120));

await browser.close();
