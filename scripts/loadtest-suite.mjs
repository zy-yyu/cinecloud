import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://101.37.32.204";
let cookie = "";
try {
  cookie = readFileSync("scripts/.cookie.tmp", "utf8").trim();
} catch {
  console.log("未找到 cookie，认证场景将跳过");
}

async function run(path, concurrency, seconds, useAuth) {
  const url = base + path;
  const latencies = [];
  const statuses = new Map();
  let errors = 0;
  const deadline = Date.now() + seconds * 1000;

  async function worker() {
    while (Date.now() < deadline) {
      const start = performance.now();
      try {
        const res = await fetch(url, {
          headers: useAuth && cookie ? { cookie } : {},
          redirect: "manual",
        });
        await res.arrayBuffer();
        latencies.push(performance.now() - start);
        statuses.set(res.status, (statuses.get(res.status) ?? 0) + 1);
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

  return {
    path,
    concurrency,
    requests: total,
    rps: Number((total / elapsed).toFixed(1)),
    errors,
    status: [...statuses.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}×${n}`).join(" "),
    p50: Number(pct(0.5).toFixed(0)),
    p95: Number(pct(0.95).toFixed(0)),
    p99: Number(pct(0.99).toFixed(0)),
  };
}

const plan = [
  ["/api/health", 10, 10, false],
  ["/", 10, 15, false],
  ["/login", 10, 15, false],
  ["/console", 10, 15, true],
  ["/console", 30, 15, true],
];

const results = [];
for (const [path, conc, secs, auth] of plan) {
  if (auth && !cookie) continue;
  process.stdout.write(`测试 ${path} 并发 ${conc}... `);
  const r = await run(path, conc, secs, auth);
  console.log(`${r.rps} req/s, p95 ${r.p95}ms`);
  results.push(r);
}

console.log("\n| 接口 | 并发 | 请求数 | QPS | p50 | p95 | p99 | 状态 |");
console.log("|---|---|---|---|---|---|---|---|");
for (const r of results) {
  console.log(`| ${r.path} | ${r.concurrency} | ${r.requests} | ${r.rps} | ${r.p50}ms | ${r.p95}ms | ${r.p99}ms | ${r.status} |`);
}
