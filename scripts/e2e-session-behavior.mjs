import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3180";
const browser = await chromium.launch({ channel, headless: true });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

async function loginAs(email, password) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

async function menuOf(page) {
  await page.waitForSelector('aside a[href^="/console"]', { timeout: 15000 });
  const links = await page.locator('aside a[href^="/console"]').evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("href")),
  );
  return [...new Set(links)];
}

// 1) 四个演示账号的菜单应当各不相同
const expectations = [
  ["student@demo.edu", "Student@123", ["/console", "/console/hall", "/console/assistant"], ["/console/system"]],
  ["teacher@demo.edu", "Teacher@123", ["/console/workflow"], ["/console/system"]],
  ["dean@demo.edu", "Dean@123", ["/console/workflow", "/console/system"], []],
  ["admin@demo.edu", "Admin@123", ["/console/system", "/console/platform/tenants"], []],
];

for (const [email, password, mustHave, mustNot] of expectations) {
  const page = await loginAs(email, password);
  const menu = await menuOf(page);
  const has = mustHave.every((item) => menu.includes(item));
  const hasnt = mustNot.every((item) => !menu.includes(item));
  check(has && hasnt, `${email} 菜单符合权限`, `${menu.length} 项`);
  await page.context().close();
}

// 2) 退出登录后会话失效
{
  const page = await loginAs("student@demo.edu", "Student@123");
  await page.click('button:has-text("退出登录")');
  await page.waitForTimeout(1500);
  await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
  check(page.url().includes("/login"), "退出后会话失效", new URL(page.url()).pathname);
  await page.context().close();
}

// 3) 账号安全页可以下线其他设备
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const first = await context.newPage();
  await first.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await first.fill("#email", "teacher@demo.edu");
  await first.fill("#password", "Teacher@123");
  await first.click("button:has-text('登录')");
  await first.waitForURL("**/console", { timeout: 30000 });

  // 同一浏览器新开一个上下文模拟另一台设备
  const second = await browser.newContext();
  const other = await second.newPage();
  await other.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await other.fill("#email", "teacher@demo.edu");
  await other.fill("#password", "Teacher@123");
  await other.click("button:has-text('登录')");
  await other.waitForURL("**/console", { timeout: 30000 });

  await first.goto(base + "/console/settings/security", { waitUntil: "domcontentloaded" });
  await first.waitForTimeout(800);
  const buttons = await first.locator("button").allInnerTexts();
  console.log("   账号安全页按钮：", buttons.join(" / ").slice(0, 120));

  const revokeAll = first.locator('button:has-text("退出其他所有设备")').first();
  if ((await revokeAll.count()) > 0) {
    await revokeAll.click();
    await first.waitForTimeout(1800);
    console.log("   已点击「全部下线」");
  } else {
    console.log("   没找到「全部下线」按钮");
  }

  // 先看接口：如果会话真的失效，接口应返回 401
  const api = await other.request.get(base + "/api/export/users");

  // 再看页面：应当回到登录页，并且能重新登录（早期版本这里会卡在跳转死循环）
  await other.goto(base + "/console?t=" + Date.now(), { waitUntil: "domcontentloaded" });
  await other.waitForTimeout(3000);
  const onLogin = other.url().includes("/login");
  check(api.status() === 401 && onLogin, "下线其他设备后对方被踢出并回到登录页", `接口 ${api.status()}，页面 ${new URL(other.url()).pathname}`);

  if (onLogin) {
    await other.fill("#email", "teacher@demo.edu");
    await other.fill("#password", "Teacher@123");
    await other.click("button:has-text('登录')");
    await other.waitForTimeout(2500);
    check(other.url().includes("/console"), "被踢出后能重新登录", new URL(other.url()).pathname);
  }

  await context.close();
  await second.close();
}

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
