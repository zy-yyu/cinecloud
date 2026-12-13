import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3219";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label + (detail ? " — " + detail : "")); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 80)));

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 不存在的资源：404 状态 + 控制台框架 + 404 文案
for (const path of [
  "/console/system/users/nonexistent-id",
  "/console/hall/nonexistent-code",
  "/console/workflow/nonexistent-id",
  "/console/form/nonexistent-code/edit",
  "/console/system/roles/nonexistent-id",
]) {
  const res = await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(350);
  const info = await page.evaluate(() => ({
    asides: document.querySelectorAll("aside").length,
    text: (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " "),
  }));
  check(res.status() === 404, path + " 返回 404", String(res.status()));
  check(info.asides > 0, path + " 保留侧边栏");
  check(/找不到这个页面|不存在/.test(info.text), path + " 有说明文案");
}

// 2) 所有静态子路由不能被误判（存在性检查最容易在这里出事）
const staticRoutes = [
  "/console/hall/mine",
  "/console/form/new",
  "/console/form/import",
  "/console/workflow/all",
  "/console/system/users/new",
  "/console/system/users/import",
  "/console/system/departments/new",
  "/console/system/departments/import",
  "/console/system/service-items/new",
  "/console/system/workflows/new",
  "/console/system/workflows/import",
];
for (const path of staticRoutes) {
  const res = await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  check(res.status() === 200, "静态路由不被误判 " + path, String(res.status()));
}

// 3) 真实资源照常
await page.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const href = await page
  .locator('a[href^="/console/system/users/"]')
  .evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("href")).find((h) => h && !/\/(new|import)$/.test(h)),
  );
if (href) {
  const res = await page.goto(base + href, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  check(res.status() === 200, "真实用户详情 200", href + " → " + res.status());
} else {
  check(false, "找不到可测试的用户详情链接");
}

{
  const res = await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(350);
  check(res.status() === 200, "真实事项 200", String(res.status()));
}

check(errors.length === 0, "没有前端 JS 报错", errors.slice(0, 2).join("; "));

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
