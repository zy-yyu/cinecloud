// 上传接口压测：真实走 multipart → 磁盘写入 → 数据库插入
const base = process.argv[2] ?? "http://127.0.0.1:3115";
const cookieFile = "scripts/.cookie.tmp";
const concurrency = Number(process.argv[3] ?? 5);
const seconds = Number(process.argv[4] ?? 20);

import { readFileSync } from "node:fs";
const cookie = readFileSync(cookieFile, "utf8").trim();

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function uploadOnce(index) {
  const body = new FormData();
  body.append("file", new Blob([png], { type: "image/png" }), `load-${index}.png`);
  const start = performance.now();
  const res = await fetch(base + "/api/upload", {
    method: "POST",
    headers: { cookie },
    body,
  });
  const json = await res.json();
  return { ok: res.ok && Boolean(json.id), ms: performance.now() - start, status: res.status };
}

const latencies = [];
const statuses = new Map();
let errors = 0;
let seq = 0;
const deadline = Date.now() + seconds * 1000;

async function worker() {
  while (Date.now() < deadline) {
    try {
      const r = await uploadOnce(seq++);
      latencies.push(r.ms);
      statuses.set(r.status, (statuses.get(r.status) ?? 0) + 1);
      if (!r.ok) errors += 1;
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
  endpoint: "/api/upload",
  concurrency,
  durationSec: Number(elapsed.toFixed(1)),
  requests: total,
  rps: Number((total / elapsed).toFixed(1)),
  errors,
  statuses: Object.fromEntries([...statuses.entries()].sort()),
  latencyMs: {
    p50: Number(pct(0.5).toFixed(0)),
    p95: Number(pct(0.95).toFixed(0)),
    p99: Number(pct(0.99).toFixed(0)),
    max: Number((latencies[latencies.length - 1] ?? 0).toFixed(0)),
  },
}, null, 2));
