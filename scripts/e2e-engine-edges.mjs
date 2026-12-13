import { chromium } from "playwright-core";
import pg from "pg";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3228";
const channel = process.env.E2E_CHANNEL ?? "msedge";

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

const statusOf = async (id) =>
  (await db.query("SELECT status FROM workflow_instances WHERE id = $1", [id])).rows[0]?.status;

async function submitThesis(page, title) {
  await page.goto(base + "/console/hall/thesis", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await page.fill("#paperTitle", title);
  await page.fill("#venue", "边界测试");
  await page.fill("#publishedAt", "2026-11-01");
  await page.fill("#summary", "边界行为测试。");
  await page.locator("form:has(#paperTitle) button[type=submit]").first().click();
  await page.waitForTimeout(2200);
  return (await db.query(
    "SELECT id FROM workflow_instances WHERE form_data->>'paperTitle' = $1 ORDER BY started_at DESC LIMIT 1",
    [title],
  )).rows[0]?.id;
}

// 1) 会签中一人驳回 → 流程驳回，另一人待办作废
{
  const title = "会签驳回 " + Date.now();
  const student = await login("student@demo.edu", "Student@123");
  const id = await submitThesis(student, title);
  await student.close();

  const teacher = await login("teacher@demo.edu", "Teacher@123");
  await teacher.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await teacher.waitForTimeout(600);
  await teacher.locator('button:text-is("驳回")').first().click();
  await teacher.waitForTimeout(2200);
  await teacher.close();

  check((await statusOf(id)) === "REJECTED", "会签中一人驳回即驳回", await statusOf(id));
  const pending = (await db.query(
    "SELECT count(*)::int AS n FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING'",
    [id],
  )).rows[0].n;
  check(pending === 0, "驳回后另一人的待办作废", String(pending));
}

// 2) 转办后原处理人不能再处理
{
  const title = "转办权限 " + Date.now();
  const student = await login("student@demo.edu", "Student@123");
  const id = await submitThesis(student, title);
  await student.close();

  const teacher = await login("teacher@demo.edu", "Teacher@123");
  await teacher.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await teacher.waitForTimeout(600);
  await teacher.locator('button:text-is("转办")').first().click();
  await teacher.waitForTimeout(500);
  await teacher.locator("select").last().selectOption({ index: 1 });
  await teacher.locator('button:has-text("确认转办")').first().click();
  await teacher.waitForTimeout(2200);

  // 转办后重新打开同一页面
  await teacher.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await teacher.waitForTimeout(800);
  const canApprove = await teacher.locator('button:text-is("同意")').count();
  check(canApprove === 0, "转办后原处理人看不到同意按钮", String(canApprove));
  check((await statusOf(id)) === "RUNNING", "转办后流程仍在进行中", await statusOf(id));
  await teacher.close();
}

// 3) 撤回后待办消失（复用引擎测试的逻辑，这里只验证详情页）
{
  const title = "撤回后待办 " + Date.now();
  const student = await login("student@demo.edu", "Student@123");
  const id = await submitThesis(student, title);
  student.on("dialog", (d) => d.accept());
  await student.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
  await student.waitForTimeout(600);
  const link = student.locator(`a[href="/console/workflow/${id}"]`).first();
  const row = student.locator("div").filter({ has: link }).last();
  await row.locator('button:has-text("撤回")').first().click();
  await student.waitForTimeout(2200);
  await student.close();

  check((await statusOf(id)) === "CANCELED", "撤回生效", await statusOf(id));
  const pending = (await db.query(
    "SELECT count(*)::int AS n FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING'",
    [id],
  )).rows[0].n;
  check(pending === 0, "撤回后无遗留待办", String(pending));
}

await db.end();
console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
