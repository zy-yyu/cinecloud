import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3172";
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const routes = [
  ["/console", "工作台"],
  ["/console/hall", "办事大厅"],
  ["/console/hall/mine", "我的申请"],
  ["/console/workflow", "流程管理"],
  ["/console/workflow/all", "全部申请"],
  ["/console/form", "表单管理"],
  ["/console/analytics", "效率分析"],
  ["/console/notifications", "消息中心"],
  ["/console/assistant", "智能助手"],
  ["/console/search?q=请假", "搜索"],
  ["/console/settings/security", "账号安全"],
  ["/console/settings/notifications", "通知设置"],
  ["/console/system", "系统管理"],
  ["/console/system/users", "用户管理"],
  ["/console/system/roles", "角色权限"],
  ["/console/system/departments", "部门管理"],
  ["/console/system/workflows", "流程设计"],
  ["/console/system/service-items", "事项目录"],
  ["/console/system/dictionaries", "数据字典"],
  ["/console/system/knowledge", "知识库"],
  ["/console/system/import-config", "配置搬迁"],
  ["/console/system/audit", "审计日志"],
  ["/console/system/integrity", "数据自检"],
  ["/console/platform/tenants", "租户管理"],
  ["/console/system/health", "运行状态"],
];

let pass = 0;
const failures = [];

for (const [path, label] of routes) {
  errors.length = 0;
  const response = await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(350);
  const body = (await page.locator("body").innerText()).slice(0, 4000);
  const broken =
    !response ||
    response.status() >= 400 ||
    /Application error|Internal Server Error|Unhandled Runtime Error/.test(body);

  if (broken) {
    failures.push(`${label} (${path}) 状态 ${response?.status()}`);
    console.log(`✗ ${label}`);
  } else {
    pass++;
    console.log(`✓ ${label}${errors.length > 0 ? `  ⚠ JS 报错 ${errors.length} 条` : ""}`);
    if (errors.length > 0) console.log(`   ↳ ${path}: ${[...new Set(errors)].join(" | ")}`);
  }
}

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
