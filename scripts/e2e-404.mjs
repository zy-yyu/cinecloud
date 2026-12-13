import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3191";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label + (detail ? " — " + detail : "")); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 完全未知的路径：真正的 404 状态 + 整页版式
{
  const res = await page.goto(base + "/console/this-does-not-exist", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  check(res.status() === 404, "未知控制台路径返回 404", String(res.status()));
  check(text.includes("这个页面不存在"), "未知路径显示 404 文案");
  check(text.includes("进入控制台"), "404 页提供回控制台入口");
}

// 2) 路由存在但对象不存在（页面里调用 notFound）：留在框架内
for (const [path, label] of [
  ["/console/system/users/nonexistent-id", "用户详情"],
  ["/console/hall/nonexistent-code", "办事事项"],
]) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => ({
    asides: document.querySelectorAll("aside").length,
    text: (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " "),
  }));
  check(info.asides > 0, label + " 404 保留侧边栏");
  check(info.text.includes("找不到这个页面"), label + " 显示控制台版 404 文案");
}

// 3) 业务页面自己的「不存在」提示（不带 404 文案，但给了出口）
{
  await page.goto(base + "/console/workflow/nonexistent-id", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  check(/不存在|已被移除/.test(text), "流程详情给出「不存在」说明", text.slice(0, 30));
}

// 4) 公开页面 404
{
  const res = await page.goto(base + "/definitely-not-here", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => ({
    asides: document.querySelectorAll("aside").length,
    text: (document.body.innerText ?? "").replace(/\s+/g, " ").slice(0, 30),
  }));
  check(res.status() === 404, "公开 404 返回 404", String(res.status()));
  check(info.asides === 0, "公开 404 不带控制台框架");
}

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
