import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3120";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function auditPage(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });

  await page.goto(base + "/console/system/audit", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(1200);

  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const entries = await page.locator("text=查看详情").count();
  return { text, entries };
}

const admin = await auditPage("admin@demo.edu", "Admin@123");
console.log("管理员（全部范围）：" + admin.entries + " 条");

const dept = await auditPage("other@demo.edu", "Student@123");
console.log("部门管理员（仅本部门）：" + dept.entries + " 条");

const deptSeesAdmin = dept.text.includes("平台管理员（admin@demo.edu）");
const deptSeesSelf = dept.text.includes("他部门用户（other@demo.edu）");
console.log("部门管理员是否看到管理员的记录：" + (deptSeesAdmin ? "是（越权！）" : "否（正确）"));
console.log("部门管理员是否看到自己的记录：" + (deptSeesSelf ? "是（正确）" : "否"));

if (!deptSeesAdmin && deptSeesSelf && dept.entries < admin.entries) {
  console.log("→ 按部门过滤生效");
} else {
  console.log("→ 结果不符合预期，需要检查");
}

await browser.close();
