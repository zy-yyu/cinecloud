import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3176";
const otherInstance = process.argv[3] ?? "";
const browser = await chromium.launch({ channel, headless: true });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) {
    pass++;
    console.log(`✓ ${label}${detail ? " — " + detail : ""}`);
  } else {
    failures.push(label + (detail ? " — " + detail : ""));
    console.log(`✗ ${label}${detail ? " — " + detail : ""}`);
  }
}

async function loginAs(email, password) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

// ===== 未登录 =====
{
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
  check(page.url().includes("/login"), "未登录访问控制台被送去登录页", new URL(page.url()).pathname);

  const api = await page.request.get(base + "/api/export/users");
  check(api.status() === 401, "未登录调用导出接口返回 401", String(api.status()));

  const health = await page.request.get(base + "/api/health");
  check(health.status() === 200, "健康检查匿名可访问", String(health.status()));

  const metrics = await page.request.get(base + "/api/metrics");
  check([401, 404].includes(metrics.status()), "指标接口无 token 时不可读", String(metrics.status()));

  await context.close();
}

// ===== 学生（普通成员）=====
{
  const page = await loginAs("student@demo.edu", "Student@123");

  await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
  const body = (await page.locator("body").innerText()).slice(0, 500);
  check(!body.includes("用户管理") && !body.includes("审计日志"), "学生进不了系统管理", new URL(page.url()).pathname);

  const usersCsv = await page.request.get(base + "/api/export/users");
  check(usersCsv.status() === 403, "学生导出用户数据被拒", String(usersCsv.status()));

  const auditCsv = await page.request.get(base + "/api/export/audit");
  check(auditCsv.status() === 403, "学生导出审计日志被拒", String(auditCsv.status()));

  const instancesCsv = await page.request.get(base + "/api/export/instances");
  check(instancesCsv.status() === 403, "学生导出全部申请被拒", String(instancesCsv.status()));

  if (otherInstance) {
    const res = await page.goto(base + `/console/workflow/${otherInstance}`, { waitUntil: "domcontentloaded" });
    const text = (await page.locator("body").innerText()).slice(0, 800);
    const leaked = /申请内容|审批记录|流转记录/.test(text);
    check(!leaked, "学生看不到别人的申请详情", `状态 ${res.status()}`);
  }

  await page.context().close();
}

// ===== 另一租户的管理员 =====
{
  const page = await loginAs("admin@qinglan.edu", "Qinglan@123");

  if (otherInstance) {
    const res = await page.goto(base + `/console/workflow/${otherInstance}`, { waitUntil: "domcontentloaded" });
    const text = (await page.locator("body").innerText()).slice(0, 800);
    const leaked = /申请内容|审批记录/.test(text);
    check(!leaked, "跨租户按 id 访问申请无效", `状态 ${res.status()}`);
  }

  const usersCsv = await page.request.get(base + "/api/export/users");
  const csv = await usersCsv.text();
  const demoLeak = csv.includes("student@demo.edu") || csv.includes("teacher@demo.edu");
  check(!demoLeak, "另一租户导出看不到 demo 租户的账号", `状态 ${usersCsv.status()}`);

  await page.context().close();
}

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length > 0) console.log(failures.join("\n"));

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
