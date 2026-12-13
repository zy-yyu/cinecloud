import { chromium } from "playwright-core";

/**
 * 页面响应时间基准：登录后逐个页面请求，统计 p50 / p95。
 * 用法：node scripts/bench-pages.mjs http://127.0.0.1:3200 10
 */
const base = process.argv[2] ?? "http://127.0.0.1:3200";
const rounds = Number(process.argv[3] ?? "10");
const label = process.argv[4] ?? "";

const PAGES = [
  ["工作台", "/console"],
  ["用户列表", "/console/system/users"],
  ["用户列表第5页", "/console/system/users?page=5"],
  ["审计日志", "/console/system/audit"],
  ["流程管理", "/console/workflow"],
  ["办事大厅", "/console/hall"],
  ["流程列表", "/console/system/workflows"],
  ["表单管理", "/console/form"],
];

const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext();
const page = await context.newPage();

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

function pct(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[index];
}

const rows = [];

for (const [name, path] of PAGES) {
  // 预热一次，避免首次编译/连接干扰
  await page.request.get(base + path);

  const times = [];
  for (let i = 0; i < rounds; i += 1) {
    const start = performance.now();
    const res = await page.request.get(base + path);
    times.push(performance.now() - start);
    if (res.status() !== 200) console.log("  非 200:", path, res.status());
  }

  rows.push({
    name,
    p50: Math.round(pct(times, 50)),
    p95: Math.round(pct(times, 95)),
    max: Math.round(Math.max(...times)),
  });
}

console.log(`\n=== 页面响应（毫秒）${label ? " · " + label : ""} · 每页 ${rounds} 次 ===`);
console.log("页面".padEnd(16) + "p50".padStart(8) + "p95".padStart(8) + "max".padStart(8));
for (const row of rows) {
  console.log(row.name.padEnd(16) + String(row.p50).padStart(8) + String(row.p95).padStart(8) + String(row.max).padStart(8));
}

console.log("\nJSON:", JSON.stringify(rows));

await browser.close();
