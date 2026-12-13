// 轻量压测：不依赖外部工具，用 Node 内置 fetch（keep-alive）
// 用法：node scripts/loadtest.mjs <url> [并发] [秒数] [cookie]
const url = process.argv[2];
const concurrency = Number(process.argv[3] ?? 10);
const durationSec = Number(process.argv[4] ?? 15);
const cookie = process.argv[5] ?? "";

if (!url) {
  console.error("用法: node scripts/loadtest.mjs <url> [并发] [秒数] [cookie]");
  process.exit(1);
}

const latencies = [];
const statusCounts = new Map();
let errors = 0;
const deadline = Date.now() + durationSec * 1000;

async function worker() {
  while (Date.now() < deadline) {
    const start = performance.now();
    try {
      const res = await fetch(url, {
        headers: cookie ? { cookie } : {},
        redirect: "manual",
      });
      await res.arrayBuffer();
      latencies.push(performance.now() - start);
      statusCounts.set(res.status, (statusCounts.get(res.status) ?? 0) + 1);
    } catch {
      errors += 1;
    }
  }
}

const startedAt = Date.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsed = (Date.now() - startedAt) / 1000;

latencies.sort((a, b) => a - b);
const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] ?? 0;
const total = latencies.length + errors;

console.log(JSON.stringify({
  url,
  concurrency,
  durationSec: Number(elapsed.toFixed(1)),
  requests: total,
  rps: Number((total / elapsed).toFixed(1)),
  errors,
  statuses: Object.fromEntries([...statusCounts.entries()].sort()),
  latencyMs: {
    p50: Number(pct(0.5).toFixed(1)),
    p95: Number(pct(0.95).toFixed(1)),
    p99: Number(pct(0.99).toFixed(1)),
    max: Number((latencies[latencies.length - 1] ?? 0).toFixed(1)),
  },
}, null, 2));
