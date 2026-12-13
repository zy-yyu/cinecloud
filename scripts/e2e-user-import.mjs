import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3129";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
console.log("1) 用户列表有「批量导入」入口：" + ((await page.locator("a:has-text('批量导入')").count()) > 0 ? "是" : "否"));

await page.goto(base + "/console/system/users/import", { waitUntil: "domcontentloaded" });
await page.waitForSelector("textarea", { timeout: 20000 });

const suffix = String(Date.now()).slice(-5);
const emailA = "imp-a-" + suffix + "@demo.edu";
const emailB = "imp-b-" + suffix + "@demo.edu";

await page.fill("textarea", [
  "# 测试导入",
  "导入甲," + emailA + ",student",
  "导入乙," + emailB + ",teacher;student,cs",
  "重复邮箱,student@demo.edu,student",
  "坏角色,imp-c-" + suffix + "@demo.edu,nosuchrole",
  "格式错,not-an-email,student",
].join("\n"));

await page.click("button:has-text('开始导入')");
await page.waitForSelector("text=导入结果", { timeout: 25000 });
await page.waitForTimeout(900);

const raw = await page.locator("main").innerText();
const flat = raw.replace(/\s+/g, " ");
console.log("2) 统计：" + ((flat.match(/成功 \d+ 个 · 跳过 \d+ 个 · 失败 \d+ 个/) ?? ["（无）"])[0]));
console.log("3) 初始密码提示出现：" + (flat.includes("只显示这一次") ? "是" : "否"));
console.log("4) 已存在邮箱被跳过：" + (flat.includes("该邮箱已存在") ? "是" : "否"));
console.log("5) 不存在的角色被拦：" + (flat.includes("角色不存在") ? "是" : "否"));
console.log("6) 邮箱格式错被拦：" + (flat.includes("邮箱格式不正确") ? "是" : "否"));

const line = raw.split("\n").find((row) => row.includes(emailA) && row.includes("—"));
const password = line ? line.split("—")[1].trim() : "";

if (password) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const login = await ctx.newPage();
  await login.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await login.fill("#email", emailA);
  await login.fill("#password", password);
  await login.click("button:has-text('登录')");
  await login.waitForTimeout(3500);
  console.log("7) 新账号用生成的密码登录：" + (login.url().includes("/console") ? "成功" : "失败"));
} else {
  console.log("7) 没解析出初始密码，跳过登录验证");
}

await browser.close();
