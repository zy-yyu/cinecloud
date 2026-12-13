// 大文件上传压测：10MB 以内，验证大小上限与吞吐
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3124";
const cookie = readFileSync(process.argv[3] ?? "scripts/.cookie.tmp", "utf8").trim();

const dir = "F:/Project/_upload_test";
mkdirSync(dir, { recursive: true });

// 生成接近上限的文件（10MB 上限，取 9.5MB 以留余量）
const big = Buffer.alloc(9.5 * 1024 * 1024, 0x41);
const bigPath = dir + "/large.bin";
writeFileSync(bigPath, big);

// 超过上限的文件，应当被拒绝
const tooBigPath = dir + "/toobig.bin";
writeFileSync(tooBigPath, Buffer.alloc(11 * 1024 * 1024, 0x42));

async function upload(path, name, mime) {
  const body = new FormData();
  body.append("file", new Blob([readFileSync(path)], { type: mime }), name);
  const start = performance.now();
  const res = await fetch(base + "/api/upload", { method: "POST", headers: { cookie }, body });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ms: Math.round(performance.now() - start), size: statSync(path).size, error: json.error };
}

console.log("单次 9.5MB 上传：");
const first = await upload(bigPath, "large.png", "image/png");
console.log("  状态 " + first.status + "，耗时 " + first.ms + "ms" + (first.error ? "（" + first.error + "）" : ""));

console.log("连续 3 次 9.5MB 上传：");
const times = [];
for (let i = 0; i < 3; i++) {
  const r = await upload(bigPath, "large-" + i + ".png", "image/png");
  times.push(r.ms);
  console.log("  第 " + (i + 1) + " 次：" + r.status + "，" + r.ms + "ms");
}

console.log("超过上限（11MB）应被拒绝：");
const over = await upload(tooBigPath, "toobig.png", "image/png");
console.log("  状态 " + over.status + "，耗时 " + over.ms + "ms" + (over.error ? " — " + over.error : ""));

console.log("\n并发 5 个大文件（各 9.5MB）：");
const concurrentStart = performance.now();
const concurrent = await Promise.all(
  Array.from({ length: 5 }, (_, i) => upload(bigPath, "parallel-" + i + ".png", "image/png")),
);
const concurrentMs = Math.round(performance.now() - concurrentStart);
const okCount = concurrent.filter((r) => r.status === 200).length;
console.log("  成功 " + okCount + "/5，总耗时 " + concurrentMs + "ms，单请求平均 " +
  Math.round(concurrent.reduce((sum, r) => sum + r.ms, 0) / concurrent.length) + "ms");
console.log("  吞吐：" + (5 / (concurrentMs / 1000)).toFixed(1) + " 个/秒（约 " +
  ((5 * 9.5) / (concurrentMs / 1000)).toFixed(0) + " MB/s）");

console.log("\n汇总结论：");
console.log("  单次大文件：" + first.ms + "ms");
console.log("  平均：" + Math.round(times.reduce((a, b) => a + b, 0) / times.length) + "ms");
