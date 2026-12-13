import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";
import pg from "pg";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:3228";

// 连接串：CI 用环境变量，本地回落到 .env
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

async function statusOf(id) {
  const { rows } = await db.query("SELECT status FROM workflow_instances WHERE id = $1", [id]);
  return rows[0]?.status ?? "MISSING";
}

async function decide(page, id, action) {
  await page.goto(base + "/console/workflow/" + id, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const button = page.locator(`button:text-is("${action}")`).first();
  if ((await button.count()) === 0) return false;
  await button.click();
  await page.waitForTimeout(2500);
  return true;
}

// ---- 会签：两位专家都同意才通过 ----
const stamp = Date.now();
const student = await login("student@demo.edu", "Student@123");
await student.goto(base + "/console/hall/thesis", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
await student.fill("#paperTitle", "会签测试 " + stamp);
await student.fill("#venue", "测试期刊");
await student.fill("#publishedAt", "2026-11-01");
await student.fill("#summary", "会签自动化测试。");
await student.locator("form:has(#paperTitle) button[type=submit]").first().click();
await student.waitForTimeout(2500);
await student.close();

const { rows: thesisRows } = await db.query(
  "SELECT id FROM workflow_instances WHERE form_data->>'paperTitle' = $1 ORDER BY started_at DESC LIMIT 1",
  ["会签测试 " + stamp],
);
const thesisId = thesisRows[0]?.id;
check(Boolean(thesisId), "会签申请已创建", thesisId ?? "未找到");
check((await statusOf(thesisId)) === "RUNNING", "会签初始状态为进行中", await statusOf(thesisId));

const teacher = await login("teacher@demo.edu", "Teacher@123");
check(await decide(teacher, thesisId, "同意"), "专家一同意");
await teacher.close();
check((await statusOf(thesisId)) === "RUNNING", "一人同意后仍在进行中（会签等待）", await statusOf(thesisId));

const dean = await login("dean@demo.edu", "Dean@123");
check(await decide(dean, thesisId, "同意"), "专家二同意");
await dean.close();
check((await statusOf(thesisId)) === "APPROVED", "两人都同意后通过", await statusOf(thesisId));

// ---- 或签：任一人同意即通过 ----
const stamp2 = Date.now();
const student2 = await login("student@demo.edu", "Student@123");
await student2.goto(base + "/console/hall/room", { waitUntil: "domcontentloaded" });
await student2.waitForTimeout(600);
await student2.fill("#room", "教三 201");
await student2.fill("#useDate", "2026-12-20");
await student2.fill("#purpose", "或签测试 " + stamp2);
await student2.locator("form:has(#room) button[type=submit]").first().click();
await student2.waitForTimeout(2500);
await student2.close();

const { rows: roomRows } = await db.query(
  "SELECT id FROM workflow_instances WHERE form_data->>'purpose' = $1 ORDER BY started_at DESC LIMIT 1",
  ["或签测试 " + stamp2],
);
const roomId = roomRows[0]?.id;
check(Boolean(roomId), "或签申请已创建", roomId ?? "未找到");

const teacher2 = await login("teacher@demo.edu", "Teacher@123");
check(await decide(teacher2, roomId, "同意"), "后勤处一人同意");
await teacher2.close();
check((await statusOf(roomId)) === "APPROVED", "或签一人同意即通过", await statusOf(roomId));

const { rows: cancelled } = await db.query(
  "SELECT count(*)::int AS n FROM workflow_tasks WHERE instance_id = $1 AND status = 'PENDING'",
  [roomId],
);
check(cancelled[0].n === 0, "或签通过后没有遗留待办", String(cancelled[0].n));

await db.end();
console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
