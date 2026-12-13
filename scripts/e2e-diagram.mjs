import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3165";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1200 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const links = page.locator('a[href^="/console/system/workflows/"]');
const total = await links.count();
const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
const target = hrefs.find((href) => href && !href.includes("/new") && !href.includes("/import"));
console.log("1) 流程链接数：", total, "，选中的编辑页：", target);

await page.goto(base + target, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);

const section = (await page.locator("main").first().innerText()).includes("流程结构");
console.log("2) 出现「流程结构」区：", section);

const svg = page.locator('svg[aria-label="流程图"]');
await svg.waitFor({ state: "visible", timeout: 15000 });
const rects = await svg.locator("rect").count();
const paths = await svg.locator("path").count();
console.log("3) SVG 节点数：", rects, "，连线路径数：", paths);

await svg.screenshot({ path: "F:\\Project\\cinecloud\\docs\\assets\\diagram-sample.png" });
console.log("4) 截图已保存");

await browser.close();
