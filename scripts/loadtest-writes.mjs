import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3115";
const rounds = Number(process.argv[3] ?? 5);
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
const t0 = performance.now();
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });
const loginMs = performance.now() - t0;

const submitTimes = [];
for (let i = 0; i < rounds; i++) {
  await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#reason", { timeout: 20000 });
  await page.fill("#reason", "写路径压测提交" + i);
  await page.fill("#startDate", "2026-12-30");
  await page.fill("#endDate", "2026-12-31");
  await page.fill("#contact", "13600003333");
  await page.locator("label:has-text('事假') input").first().check();
  const start = performance.now();
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST", { timeout: 30000 }),
    page.click("button:has-text('提交')"),
  ]);
  await page.waitForURL("**/console/hall/mine", { timeout: 30000 });
  submitTimes.push(performance.now() - start);
  if (!resp.ok()) console.log("提交返回非 200：" + resp.status());
}

const avg = (arr) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

// 审批耗时：换教师账号处理第一条待办
const teacher = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await teacher.goto(base + "/login", { waitUntil: "domcontentloaded" });
await teacher.fill("#email", "teacher@demo.edu");
await teacher.fill("#password", "Teacher@123");
await teacher.click("button:has-text('登录')");
await teacher.waitForURL("**/console", { timeout: 30000 });
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(1000);

const approveTimes = [];
for (let i = 0; i < Math.min(3, rounds); i++) {
  const btn = teacher.locator("button:has-text('同意')").first();
  if ((await btn.count()) === 0) break;
  const start = performance.now();
  teacher.once("dialog", (d) => d.accept());
  await Promise.all([
    teacher.waitForResponse((r) => r.request().method() === "POST", { timeout: 30000 }),
    btn.click(),
  ]);
  approveTimes.push(performance.now() - start);
  await teacher.waitForTimeout(600);
}

console.log(JSON.stringify({
  loginMs: Math.round(loginMs),
  submit: { rounds, avgMs: avg(submitTimes), min: Math.round(Math.min(...submitTimes)), max: Math.round(Math.max(...submitTimes)) },
  approve: approveTimes.length ? { rounds: approveTimes.length, avgMs: avg(approveTimes) } : "未测到",
}, null, 2));

await browser.close();
