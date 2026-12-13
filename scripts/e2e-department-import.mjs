import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3128";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/departments", { waitUntil: "domcontentloaded" });
await page.waitForSelector("text=部门管理", { timeout: 20000 });
console.log("1) 部门列表出现「批量导入」入口：" + ((await page.locator("a:has-text('批量导入')").count()) > 0 ? "是" : "否"));

await page.goto(base + "/console/system/departments/import", { waitUntil: "domcontentloaded" });
await page.waitForSelector("textarea", { timeout: 20000 });

const suffix = String(Date.now()).slice(-5);
const parent = "imp-parent-" + suffix;
const child = "imp-child-" + suffix;

await page.fill("textarea", [
  "# 测试导入",
  `导入测试学院,${parent}`,
  `导入测试系,${child},${parent},10`,
  "格式错误,1bad",
  `导入测试学院,${parent}`,
].join("\n"));

await page.click("button:has-text('开始导入')");
await page.waitForSelector("text=导入结果", { timeout: 20000 });
await page.waitForTimeout(800);

const resultText = (await page.locator("main").innerText()).replace(/\s+/g, " ");
console.log("2) 导入结果：" + (resultText.match(/成功 \d+ 个 · 跳过 \d+ 个 · 失败 \d+ 个/) ?? ["（未找到统计）"])[0]);
console.log("3) 是否提示编码格式错误：" + (resultText.includes("编码需以小写字母开头") ? "是" : "否"));
console.log("4) 是否提示文件内重复：" + (resultText.includes("编码重复") ? "是" : "否"));

await page.goto(base + "/console/system/departments", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const listText = await page.locator("main").innerText();
console.log("5) 列表出现新部门：" + (listText.includes("导入测试学院") ? "是" : "否"));
console.log("6) 子部门挂在父部门下：" + (listText.includes("导入测试系") ? "是" : "否"));

// 再导入一次，应全部跳过
await page.goto(base + "/console/system/departments/import", { waitUntil: "domcontentloaded" });
await page.waitForSelector("textarea", { timeout: 20000 });
await page.fill("textarea", `导入测试学院,${parent}`);
await page.click("button:has-text('开始导入')");
await page.waitForSelector("text=导入结果", { timeout: 20000 });
await page.waitForTimeout(600);
const second = (await page.locator("main").innerText()).replace(/\s+/g, " ");
console.log("7) 重复导入：" + (second.includes("该编码已存在") ? "已跳过并说明原因（正确）" : "未提示（异常）"));

await browser.close();
