import { chromium, devices } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3185";
const channel = process.env.E2E_CHANNEL ?? "msedge";
const browser = await chromium.launch({ channel, headless: true });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const pages = [
  ["/console", "工作台"],
  ["/console/hall", "办事大厅"],
  ["/console/hall/mine", "我的申请"],
  ["/console/workflow", "待办"],
  ["/console/workflow/all", "全部申请"],
  ["/console/form", "表单管理"],
  ["/console/analytics", "效率分析"],
  ["/console/notifications", "消息中心"],
  ["/console/search?q=请假", "搜索"],
  ["/console/settings/security", "账号安全"],
  ["/console/settings/notifications", "通知设置"],
  ["/console/system", "系统管理"],
  ["/console/system/users", "用户管理"],
  ["/console/system/dictionaries", "数据字典"],
  ["/console/system/health", "运行状态"],
  ["/console/system/integrity", "数据自检"],
  ["/console/assistant", "智能助手"],
];

let pass = 0;
const problems = [];

for (const [path, label] of pages) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);

  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      overflow: doc.scrollWidth - doc.clientWidth,
      // 找出溢出的具体元素，便于定位
      offenders: Array.from(document.querySelectorAll("*"))
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > window.innerWidth + 2 && rect.height > 0;
        })
        .slice(0, 3)
        .map((el) => el.tagName.toLowerCase() + "." + String(el.className).split(" ").slice(0, 2).join(".")),
    };
  });

  if (metrics.overflow > 2) {
    problems.push(`${label} ${path} 横向溢出 ${metrics.overflow}px；可疑元素：${metrics.offenders.join(", ")}`);
    console.log(`✗ ${label} 溢出 ${metrics.overflow}px`);
  } else {
    pass++;
    console.log(`✓ ${label}`);
  }
}

// 顶栏导航按钮在手机上是否可点
await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
const burger = page.locator('button[aria-label="打开导航菜单"]');
await burger.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
const burgerVisible = await burger.isVisible().catch(() => false);
console.log("\n手机端导航按钮可见：", burgerVisible);

// 表单页在手机上是否可用（输入框能否聚焦并输入）
await page.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
const hallLinks = await page.locator('a[href^="/console/hall/"]').evaluateAll((nodes) =>
  nodes.map((node) => node.getAttribute("href")).filter((href) => href && !href.includes("/mine")),
);
if (hallLinks[0]) {
  await page.goto(base + hallLinks[0], { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const input = page.locator("input[type='text'], input:not([type])").first();
  const canType = (await input.count()) > 0;
  if (canType) {
    await input.fill("手机输入测试");
    console.log("手机端表单可输入：", (await input.inputValue()) === "手机输入测试");
  } else {
    console.log("手机端表单可输入： （该页没有文本输入框）");
  }
}

console.log(`\n结果：${pass} 通过 / ${problems.length} 有问题`);
if (problems.length) console.log(problems.join("\n"));

await browser.close();
