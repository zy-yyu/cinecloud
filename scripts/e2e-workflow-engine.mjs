import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";
import pg from "pg";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3228";

async function connectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
  return env.match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim().replace(/^"|"$/g, "");
}

const db = new pg.Client({ connectionString: await connectionString() });
await db.connect();
const browser = await chromium.launch({ channel, headless: true });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label + (detail ? " — " + detail : "")); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const instanceStatus = async (id) =>
  (await db.query("SELECT status FROM workflow_instances WHERE id = $1", [id])).rows[0]?.status ?? "MISSING";

const latestInstance = async (key, value) =>
  (await db.query(
    `SELECT id FROM workflow_instances WHERE form_data->>$1 = $2 ORDER BY started_at DESC LIMIT 1`,
    [key, value],
  )).rows[0]?.id;

async function decide(page, id, action) {
  await page.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  const button = page.locator(`button:text-is("${action}")`).first();
  if ((await button.count()) === 0) return false;
  await button.click();
  await page.waitForTimeout(2200);
  return true;
}

async function submitLeave(page, { reason, type }) {
  await page.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  await page.fill("#reason", reason);
  await page.fill("#startDate", "2026-12-20");
  await page.fill("#endDate", "2026-12-21");
  await page.fill("#contact", "13800001111");
  await page.locator(`input[type=radio][value="${type}"]`).first().check();
  await page.locator("form:has(#reason) button[type=submit]").first().click();
  await page.waitForTimeout(2200);
}

// ---------- 1) 条件分支：病假走两级 ----------
{
  const student = await login("student@demo.edu", "Student@123");
  const reason = "病假分支 " + Date.now();
  await submitLeave(student, { reason, type: "sick" });
  await student.close();

  const id = await latestInstance("reason", reason);
  check(Boolean(id), "病假申请已创建", id ?? "未找到");

  const teacher = await login("teacher@demo.edu", "Teacher@123");
  check(await decide(teacher, id, "同意"), "辅导员同意");
  await teacher.close();

  const state = await instanceStatus(id);
  const tasks = (await db.query(
    "SELECT count(*)::int AS n FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING'",
    [id],
  )).rows[0].n;
  check(state === "RUNNING" && tasks === 1, "病假追加院系复核（仍在进行中，1 条待办）", `${state}/${tasks}`);

  const dean = await login("dean@demo.edu", "Dean@123");
  check(await decide(dean, id, "同意"), "院系复核同意");
  await dean.close();
  check((await instanceStatus(id)) === "APPROVED", "病假两级通过后办结", await instanceStatus(id));
}

// ---------- 2) 条件分支：事假一级结束 ----------
{
  const student = await login("student@demo.edu", "Student@123");
  const reason = "事假分支 " + Date.now();
  await submitLeave(student, { reason, type: "personal" });
  await student.close();

  const id = await latestInstance("reason", reason);
  const teacher = await login("teacher@demo.edu", "Teacher@123");
  check(await decide(teacher, id, "同意"), "辅导员同意（事假）");
  await teacher.close();
  check((await instanceStatus(id)) === "APPROVED", "事假一级即办结", await instanceStatus(id));
}

// ---------- 3) 撤回 ----------
{
  const student = await login("student@demo.edu", "Student@123");
  const reason = "撤回测试 " + Date.now();
  await submitLeave(student, { reason, type: "personal" });
  const id = await latestInstance("reason", reason);

  student.on("dialog", (dialog) => dialog.accept());
  await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
  await student.waitForTimeout(700);
  // 列表里显示的是事项名与时间，不含表单内容；用实例 id 定位到对应那一行
  const link = student.locator(`a[href="/console/workflow/${id}"]`).first();
  const row = student.locator("div").filter({ has: link }).last();
  const cancel = row.locator('button:has-text("撤回")');
  check((await cancel.count()) > 0, "我的申请里有撤回按钮");
  await cancel.first().click();
  await student.waitForTimeout(2500);
  await student.close();

  check((await instanceStatus(id)) === "CANCELED", "撤回后状态为已撤销", await instanceStatus(id));
  const pending = (await db.query(
    "SELECT count(*)::int AS n FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING'",
    [id],
  )).rows[0].n;
  check(pending === 0, "撤回后没有遗留待办", String(pending));
}

// ---------- 4) 转办 ----------
{
  const student = await login("student@demo.edu", "Student@123");
  const reason = "转办测试 " + Date.now();
  await submitLeave(student, { reason, type: "personal" });
  await student.close();

  const id = await latestInstance("reason", reason);
  const teacher = await login("teacher@demo.edu", "Teacher@123");
  await teacher.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await teacher.waitForTimeout(700);
  const transfer = teacher.locator('button:text-is("转办")').first();
  check((await transfer.count()) > 0, "待办里有转办按钮");
  await transfer.click();
  await teacher.waitForTimeout(600);
  const select = teacher.locator("select").last();
  const options = await select.locator("option").allInnerTexts();
  check(options.length > 1, "转办可选接收人", String(options.length));
  await select.selectOption({ index: 1 });
  await teacher.locator('button:has-text("确认转办")').first().click();
  await teacher.waitForTimeout(2500);
  await teacher.close();

  const assignee = (await db.query(
    "SELECT assignee_id FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING' LIMIT 1",
    [id],
  )).rows[0]?.assignee_id;
  const teacherId = (await db.query("SELECT id FROM users WHERE email='teacher@demo.edu'")).rows[0]?.id;
  check(Boolean(assignee) && assignee !== teacherId, "转办后待办已换人");
  check((await instanceStatus(id)) === "RUNNING", "转办不改变流程状态", await instanceStatus(id));
}

await db.end();
console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
