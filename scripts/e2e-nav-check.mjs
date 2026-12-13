import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3174";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });
await page.waitForTimeout(800);

console.log("当前地址：", page.url());
const links = await page.locator('a[href^="/console"]').evaluateAll((nodes) =>
  nodes.map((node) => node.getAttribute("href")),
);
console.log("侧边/页面里的控制台链接：", [...new Set(links)].join(" "));
console.log("有租户管理链接：", links.includes("/console/platform/tenants"));

await browser.close();
