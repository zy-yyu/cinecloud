import { chromium } from "playwright-core";

/**
 * 多租户：平台管理员在界面上开一个新租户，用它的管理员账号登录。
 * 这是「换一个学校只要开个租户」的完整链路。
 */

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const channel = process.env.E2E_CHANNEL ?? "msedge";
const browser = await chromium.launch({ channel, headless: true });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });
await page.waitForSelector("#main-content", { timeout: 20000 });

// 侧边栏用链接判断：登录页与官网也各有一个 <aside>，直接取 aside 会命中多个元素
const tenantLink = page.getByRole("link", { name: "租户管理" }).first();
check(await tenantLink.isVisible().catch(() => false), "侧边栏有租户管理");

await page.goto(base + "/console/platform/tenants", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#main-content", { timeout: 20000 });
await page.waitForTimeout(600);
const listText = (await page.locator("#main-content").innerText()).replace(/\s+/g, " ");
check(listText.includes("demo") && listText.includes("新建租户"), "列出已有租户与新建入口");

const suffix = String(Date.now()).slice(-6);
const code = "e2e" + suffix;
await page.fill('input[name="code"]', code);
await page.fill('input[name="name"]', "端到端测试学院");
await page.fill('input[name="adminEmail"]', `admin@${code}.edu`);
await page.fill('input[name="adminName"]', "测试管理员");
await page.click('button:has-text("创建租户")');
await page.waitForTimeout(2500);

const afterCreate = (await page.locator("#main-content").innerText()).replace(/\s+/g, " ");
const pwd = (afterCreate.match(/初始密码：\s*(\S+)/) ?? [])[1] ?? "";
check(Boolean(pwd), "创建成功并一次性显示初始密码");
check(afterCreate.includes(code), "列表出现新租户");

const ctx = await browser.newContext();
const fresh = await ctx.newPage();
await fresh.goto(base + "/login", { waitUntil: "domcontentloaded" });
await fresh.fill("#email", `admin@${code}.edu`);
await fresh.fill("#password", pwd);
await fresh.click("button:has-text('登录')");
await fresh.waitForTimeout(2500);
check(fresh.url().includes("/console"), "新租户管理员能登录");

const dash = (await fresh.locator("#main-content").innerText().catch(() => "")).replace(/\s+/g, " ");
check(dash.includes("端到端测试学院") || dash.includes(code), "新租户管理员看到的是自己的租户", dash.slice(0, 30));

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
