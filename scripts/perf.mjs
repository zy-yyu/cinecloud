// 首屏性能基线：导航耗时、请求数、传输体积（需要本机 Chrome/Edge 与服务已启动）
// 用法：node scripts/perf.mjs [baseUrl]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const pages = ["/", "/audience", "/merchant/login"];
const BUDGET = { load: 3000, transfer: 1_800_000 };

const browser = await chromium.launch({ channel: "msedge" });
let failed = 0;

for (const path of pages) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load" });
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const transfer = resources.reduce((sum, item) => sum + (item.transferSize || 0), 0);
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
    `  ${ok && sizeOk ? "✓" : "✗"} ${path.padEnd(16)} TTFB ${String(metrics.ttfb).padStart(4)}ms · DOM ${String(metrics.domReady).padStart(4)}ms · load ${String(metrics.load).padStart(4)}ms · ${metrics.requests} 请求 · ${(metrics.transfer / 1024).toFixed(0)}KB`,
  );
}

await browser.close();
console.log(failed === 0 ? "\n首屏性能在预算内" : `\n${failed} 个页面超出预算（load ≤ ${BUDGET.load}ms，传输 ≤ ${BUDGET.transfer / 1024}KB）`);
process.exit(failed === 0 ? 0 : 1);
