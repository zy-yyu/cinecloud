// 端到端冒烟测试：覆盖登录、办事大厅、提交流程、审批、404。
// 本地：E2E_CHANNEL=msedge node scripts/e2e-smoke.mjs
// CI：  E2E_CHANNEL=chrome node scripts/e2e-smoke.mjs
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const channel = process.env.E2E_CHANNEL ?? "msedge";

let step = 0;
const results = [];

function pass(name, detail = "") {
  step += 1;
  results.push({ step, name, detail, ok: true });
  console.log(`${step}) ✓ ${name}${detail ? " — " + detail : ""}`);
}

function fail(name, detail = "") {
  step += 1;
  results.push({ step, name, detail, ok: false });
  console.log(`${step}) ✗ ${name}${detail ? " — " + detail : ""}`);
}

const browser = await chromium.launch({ channel, headless: true });

async function newPage() {
  return browser.newPage({ viewport: { width: 1440, height: 1000 } });
}

async function login(page, email, password) {
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
}

try {
  const page = await newPage();

  // 1. 官网
  const home = await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
  const title = await page.title();
  if (home?.ok()) pass("官网可访问", "状态 " + home.status());
  else fail("官网可访问", "状态 " + home?.status());
  const siteKeyword = process.env.E2E_SITE_KEYWORD ?? "智影云";
if (title.includes(siteKeyword)) pass("标题包含站点名", title.slice(0, 40));
  else fail("标题包含站点名", title);

  // 2. 404
  const missing = await page.goto(base + "/this-page-does-not-exist", { waitUntil: "domcontentloaded" });
  if (missing?.status() === 404) pass("不存在页面返回 404");
  else fail("不存在页面返回 404", String(missing?.status()));

  // 3. 管理员登录并访问控制台
  await login(page, "admin@demo.edu", "Admin@123");
  pass("管理员登录成功");

  await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
  const hasDept = (await page.locator("text=部门管理").count()) > 0;
  const hasForm = (await page.locator("text=表单管理").count()) > 0;
  if (hasDept && hasForm) pass("系统管理模块完整");
  else fail("系统管理模块完整", `部门=${hasDept} 表单=${hasForm}`);

  // 4. 学生提交申请
  const student = await newPage();
  await login(student, "student@demo.edu", "Student@123");
  await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
  await student.waitForSelector("#reason", { timeout: 20000 });
  const mark = "冒烟测试申请" + String(Date.now()).slice(-4);
  await student.fill("#reason", mark);
  await student.fill("#startDate", "2026-12-28");
  await student.fill("#endDate", "2026-12-29");
  await student.fill("#contact", "13500001111");
  await student.locator("label:has-text('事假') input").first().check();
  await student.click("button:has-text('提交')");
  await student.waitForURL("**/console/hall/mine", { timeout: 30000 });
  pass("学生提交申请");

  // 列表是流式渲染的：只等标题会出现「标题已到、列表还没到」的假失败，直接等断言目标
  await student.waitForSelector("text=我的申请", { timeout: 20000 });
  const hasPending = await student
    .waitForSelector("text=审批中", { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  if (hasPending) pass("我的申请显示审批中");
  else fail("我的申请显示审批中", (await student.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 140));

  // 6. 教师审批
  const teacher = await newPage();
  await login(teacher, "teacher@demo.edu", "Teacher@123");
  await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
  await teacher.waitForTimeout(1200);
  const pendingBefore = await teacher.locator("article").count();
  // 用精确文本匹配：审批常用语里也含「同意」二字，子串匹配会点到常用语上
  const approveBtn = teacher.locator('button:text-is("同意")').first();
  if ((await approveBtn.count()) > 0) {
    teacher.once("dialog", (d) => d.accept());
    await approveBtn.click();
    await teacher.waitForTimeout(2000);
    const pendingAfter = await teacher.locator("article").count();
    if (pendingAfter < pendingBefore) pass("教师审批后待办减少", `${pendingBefore} → ${pendingAfter}`);
    else fail("教师审批后待办减少", `${pendingBefore} → ${pendingAfter}`);
  } else {
    fail("教师有可审批的待办");
  }

  // 7. 已登录用户访问不存在的控制台页面
  const notFound = await page.goto(base + "/console/nope", { waitUntil: "domcontentloaded" });
  if (notFound?.status() === 404) pass("控制台内 404 正常");
  else fail("控制台内 404 正常", String(notFound?.status()));
} catch (error) {
  fail("执行中断", error.message.slice(0, 120));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n结果：${results.length - failed} 通过 / ${failed} 失败`);
process.exit(failed === 0 ? 0 : 1);
