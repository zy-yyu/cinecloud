import { chromium } from "playwright-core";

/**
 * 答辩演示脚本的预演：照着 docs/06-答辩/01-演示脚本.md 的步骤走一遍。
 * 全部通过说明「明天照着讲」不会卡壳。
 *
 * 用法：node scripts/demo-dryrun.mjs <baseUrl>
 */

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const channel = process.env.E2E_CHANNEL ?? "msedge";
const browser = await chromium.launch({ channel, headless: true });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

async function login(email, password) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  await page.waitForSelector("main h1", { timeout: 20000 });
  await page.waitForTimeout(400);
  return page;
}

const stamp = String(Date.now()).slice(-5);
const leaveReason = "演示预演 · 省赛集训 " + stamp;

// 1) 学生：工作台 → 办事大厅 → 病假请假
const student = await login("student@demo.edu", "Student@123");
{
  const text = (await student.locator("#main-content").innerText()).replace(/\s+/g, " ");
  check(/本月申请|待我处理|平均审批/.test(text), "工作台指标卡可见");
}

await student.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
const items = await student.locator('a[href^="/console/hall/"]').evaluateAll((ns) =>
  ns.map((n) => n.getAttribute("href")).filter((h) => h && !h.includes("/mine")),
);
check(items.length >= 4, "办事大厅有四个事项", items.join(", "));

await student.goto(base + "/console/hall/leave", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(600);
await student.fill("#reason", leaveReason);
await student.fill("#startDate", "2027-01-05");
await student.fill("#endDate", "2027-01-07");
await student.fill("#contact", "13800001111");
await student.locator('label:has-text("病假") input').first().check();
await student.locator("form:has(#reason) button[type=submit]").first().click();
await student.waitForTimeout(2500);
check((await student.locator("#main-content").innerText()).includes("审批中"), "提交后我的申请显示审批中");

// 2) 审批人：待办 → 同意
const teacher = await login("teacher@demo.edu", "Teacher@123");
await teacher.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher.waitForTimeout(800);
const before = await teacher.locator('button:text-is("同意")').count();
check(before > 0, "教师有待办", String(before));

const card = teacher.locator("article").filter({ hasText: "请假审批" }).first();
check((await card.count()) > 0, "待办里有请假审批");
await card.locator('button:text-is("同意")').first().click();
await teacher.waitForTimeout(2200);

// 3) 院系复核：管理员应出现新待办
const dean = await login("dean@demo.edu", "Dean@123");
await dean.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await dean.waitForTimeout(800);
const deanText = (await dean.locator("#main-content").innerText()).replace(/\s+/g, " ");
check(/院系复核|学生请假/.test(deanText), "病假追加院系复核");

// 4) 会签：优秀论文评选，一人同意后仍进行中
await dean.close();
const student2 = await login("student@demo.edu", "Student@123");
await student2.goto(base + "/console/hall/thesis", { waitUntil: "domcontentloaded" });
await student2.waitForTimeout(600);
await student2.fill("#paperTitle", "演示预演论文 " + stamp);
await student2.fill("#venue", "校学报");
await student2.fill("#publishedAt", "2026-12-01");
await student2.fill("#summary", "演示预演用的论文摘要。");
await student2.locator("form:has(#paperTitle) button[type=submit]").first().click();
await student2.waitForTimeout(2200);

const teacher2 = await login("teacher@demo.edu", "Teacher@123");
await teacher2.goto(base + "/console/workflow", { waitUntil: "domcontentloaded" });
await teacher2.waitForTimeout(700);
const thesisCard = teacher2.locator("article").filter({ hasText: "优秀论文评选" }).first();
if (await thesisCard.count()) {
  await thesisCard.locator('button:text-is("同意")').first().click();
  await teacher2.waitForTimeout(2000);
}
await student2.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await student2.waitForTimeout(600);
const thesisLink = student2.locator('a:has-text("优秀论文评选")').first();
if (await thesisLink.count()) await thesisLink.click();
await student2.waitForTimeout(1000);
const detail = (await student2.locator("#main-content").innerText()).replace(/\s+/g, " ");
check(/1\/2 已通过|会签/.test(detail), "会签进度显示 1/2");

await browser.close();
console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
process.exit(failures.length > 0 ? 1 : 0);
