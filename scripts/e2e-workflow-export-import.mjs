import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3129";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);

const exportLinks = await page.locator('a:has-text("导出")').count();
console.log("1) 流程列表有「导出」链接：" + (exportLinks > 0 ? "是（" + exportLinks + " 条）" : "否"));

const href = await page.locator('a:has-text("导出")').first().getAttribute("href");
const response = await page.request.get(base + href);
const payload = await response.json();
console.log("2) 导出接口状态 " + response.status() + "，字段：" + Object.keys(payload).join(","));
console.log("3) 导出内容含节点数：" + (payload.schema?.nodes?.length ?? 0) + "，连线数：" + (payload.schema?.edges?.length ?? 0));

// 用导出内容做导入
await page.goto(base + "/console/system/workflows/import", { waitUntil: "domcontentloaded" });
await page.waitForSelector("textarea", { timeout: 20000 });
await page.fill("textarea", JSON.stringify(payload));
await page.click("button:has-text('开始导入')");
await page.waitForSelector("text=导入结果", { timeout: 25000 });
await page.waitForTimeout(900);

const body = (await page.locator("main").innerText()).replace(/\s+/g, " ");
console.log("4) 导入结果：" + (body.includes("已创建草稿") ? body.match(/已创建草稿：[^（]*（[^）]*）/)?.[0] ?? "已创建草稿" : "失败"));
console.log("5) 编码冲突自动改名：" + (body.includes("已自动改为") ? "是" : "否"));

await page.goto(base + "/console/system/workflows", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const list = await page.locator("main").innerText();
console.log("6) 列表中能查到导入的副本：" + (list.includes("copy") ? "是" : "否"));

await browser.close();
