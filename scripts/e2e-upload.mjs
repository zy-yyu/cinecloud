import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3105";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const results = await page.evaluate(async () => {
  const out = {};

  async function upload(name, type, content) {
    const body = new FormData();
    body.append("file", new Blob([content], { type }), name);
    const res = await fetch("/api/upload", { method: "POST", body });
    return { status: res.status, json: await res.json().catch(() => null) };
  }

  const ok = await upload("证明.txt", "text/plain", "这是测试内容");
  out.okStatus = ok.status;
  out.id = ok.json?.id ?? null;
  out.name = ok.json?.name ?? null;
  out.url = ok.json?.url ?? null;

  if (out.url) {
    const fileRes = await fetch(out.url);
    out.fileStatus = fileRes.status;
    out.fileType = fileRes.headers.get("content-type");
    out.fileText = await fileRes.text();
  }

  const bad = await upload("evil.exe", "application/x-msdownload", "MZ");
  out.badStatus = bad.status;
  out.badError = bad.json?.error ?? null;

  const big = await upload("big.pdf", "application/pdf", "x".repeat(11 * 1024 * 1024));
  out.bigStatus = big.status;

  return out;
});

console.log("1) 正常上传：" + results.okStatus + "，id=" + String(results.id).slice(0, 10) + "…，文件名=" + results.name);
console.log("2) 下载附件：" + results.fileStatus + "，类型=" + results.fileType + "，内容=" + results.fileText);
console.log("3) 上传 exe：" + results.badStatus + "（" + results.badError + "）");
console.log("4) 上传 11MB 文件：" + results.bigStatus);

await browser.close();
