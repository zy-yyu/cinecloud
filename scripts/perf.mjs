// 首屏性能基线：导航耗时、请求数、传输体积（需要本机 Chrome/Edge 与服务已启动）
// 用法：node scripts/perf.mjs [baseUrl]
// 覆盖登录前入口页与登录后的重页面（运营看板、排片、后台分析），登录态注入方式与 shots.mjs 一致。
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const BUDGET = { load: 3000, transfer: 1_800_000 };

const pages = [
  { path: "/", role: null },
  { path: "/audience", role: null },
  { path: "/merchant", role: "merchant" },
  { path: "/merchant/schedule", role: "merchant" },
  { path: "/admin/analytics", role: "admin" },
];

const accounts = {
  merchant: { account: "merchant", password: "Merchant@123", userType: 2 },
  admin: { account: "admin", password: "Admin@123", userType: 9 },
};

async function login(role) {
  const user = accounts[role];
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  const body = await res.json();
  if (body.code !== 0) throw new Error(`${role} 登录失败：${body.message}`);
  return body.data;
}

const sessions = { merchant: await login("merchant"), admin: await login("admin") };
const browser = await chromium.launch({ channel: "msedge" });
let failed = 0;

for (const item of pages) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (item.role) {
    const data = sessions[item.role];
    await context.addInitScript((session) => {
      window.localStorage.setItem("cinecloud.token", session.token);
      window.localStorage.setItem("cinecloud.user", JSON.stringify(session.user));
    }, {
      token: data.token,
      user: { userId: data.userId, userName: data.userName, userType: data.userType, cinemaId: data.cinemaId, roleName: data.roleName },
    });
  }
  const page = await context.newPage();
  await page.goto(BASE + item.path, { waitUntil: "load" });
  await page.waitForTimeout(600);
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const transfer = resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0);
    return {
      ttfb: Math.round(nav.responseStart),
      domReady: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      requests: resources.length,
      transfer,
    };
  });
  await context.close();

  const ok = metrics.load <= BUDGET.load;
  const sizeOk = metrics.transfer <= BUDGET.transfer;
  if (!ok || !sizeOk) failed += 1;
  console.log(
    `  ${ok && sizeOk ? "✓" : "✗"} ${item.path.padEnd(20)} TTFB ${String(metrics.ttfb).padStart(4)}ms · DOM ${String(metrics.domReady).padStart(4)}ms · load ${String(metrics.load).padStart(4)}ms · ${metrics.requests} 请求 · ${(metrics.transfer / 1024).toFixed(0)}KB`,
  );
}

await browser.close();
console.log(failed === 0 ? "\n首屏性能在预算内" : `\n${failed} 个页面超出预算（load ≤ ${BUDGET.load}ms，传输 ≤ ${BUDGET.transfer / 1024}KB）`);
process.exit(failed === 0 ? 0 : 1);
