import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3130";
const browser = await chromium.launch({ channel, headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  page.on("pageerror", (error) => console.log("[pageerror]", error.message.slice(0, 120)));
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const mainOf = (page) => page.locator("main").first();

const admin = await login("admin@demo.edu", "Admin@123");
await admin.waitForTimeout(1500);
const dash = (await mainOf(admin).innerText()).replace(/\s+/g, " ");
console.log("1) 看板四张指标卡：" + ["本月申请", "待我处理", "平均审批时长", "近 14 天申请"].every((k) => dash.includes(k)));
console.log("2) 趋势图与排行：" + (dash.includes("申请趋势") && dash.includes("流程使用 Top 5") ? "有" : "缺"));
console.log("3) 状态分布：" + (dash.includes("状态分布") ? "有" : "缺"));
console.log("4) 数据范围提示：" + ((dash.match(/数据来自你可见的范围[^。]*/) ?? ["（未找到）"])[0]));

const dean = await login("dean@demo.edu", "Dean@123");
await dean.waitForTimeout(1500);
const deanText = (await mainOf(dean).innerText()).replace(/\s+/g, " ");
console.log("5) 部门账号的范围提示：" + ((deanText.match(/数据来自你可见的范围[^。]*/) ?? ["（未找到）"])[0]));

await admin.goto(base + "/console/form", { waitUntil: "domcontentloaded" });
await admin.waitForTimeout(700);
const exportLinks = await admin.locator('a:has-text("导出")').count();
console.log("6) 表单卡片导出链接：" + exportLinks + " 个");

const href = await admin.locator('a:has-text("导出")').first().getAttribute("href");
const res = await admin.request.get(base + href);
const payload = await res.json();
console.log("7) 导出接口 " + res.status() + "，字段：" + Object.keys(payload).join(",") + "，字段数 " + (payload.schema?.fields?.length ?? 0));

await admin.goto(base + "/console/form/import", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("textarea", { timeout: 20000 });
await admin.fill("textarea", JSON.stringify(payload));
await admin.click("button:has-text('开始导入')");
await admin.waitForSelector("text=导入结果", { timeout: 25000 });
await admin.waitForTimeout(800);
const body = (await mainOf(admin).innerText()).replace(/\s+/g, " ");
console.log("8) 导入结果：" + ((body.match(/已创建草稿：[^（]*（[^）]*）/) ?? ["（失败）"])[0]));
console.log("9) 冲突自动改名：" + (body.includes("已自动改为") ? "是" : "否"));

await browser.close();
