import { chromium } from "playwright-core";

/**
 * 知识库闭环：管理员录入制度 → 助手能引用作答 → 删除后不再出现。
 * 这是「AI 不编造」的前提：知识由租户自己维护，而不是写死在代码里。
 */

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const channel = process.env.E2E_CHANNEL ?? "msedge";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

const stamp = String(Date.now()).slice(-6);
const title = "端到端测试须知 " + stamp;
const body =
  "端到端测试事项需要提前三小时预约，并由实验室主任审批。" +
  "预约成功后凭工牌到前台领取钥匙，用完当天归还。";

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
check((await page.locator("#main-content").innerText()).includes("知识库"), "系统管理有知识库入口");

await page.goto(base + "/console/system/knowledge", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
await page.fill('input[name="title"]', title);
await page.fill('input[name="category"]', "测试");
await page.fill('textarea[name="content"]', body);
await page.click('button:has-text("入库")');
await page.waitForTimeout(2200);

const afterSave = (await page.locator("#main-content").innerText()).replace(/\s+/g, " ");
check(afterSave.includes("已入库"), "入库成功并提示切片数");
check(afterSave.includes(title), "列表出现新文档");

await page.goto(base + "/console/assistant", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const box = page.locator('input[aria-label="提问"]').first();
await box.fill("端到端测试事项要提前多久预约？");
await box.press("Enter");
await page.waitForTimeout(4500);
const answer = (await page.locator("#main-content").innerText()).replace(/\s+/g, " ");
check(/三小时|3 小时/.test(answer), "助手按文档回答");
check(answer.includes(title), "回答里标出了依据文档");

await page.goto(base + "/console/system/knowledge", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
const row = page.locator("div").filter({ hasText: title }).locator('button:has-text("删除")').first();
if (await row.count()) {
  await row.click();
  await page.waitForTimeout(2000);
}
// 只看「已入库文档」区块：页面上方还会显示「已删除《标题》」的提示，正文里必然含标题
const docsSection = page.locator("section").filter({ hasText: "已入库文档" });
const afterDelete = (await docsSection.innerText()).replace(/\s+/g, " ");

check(!afterDelete.includes(title), "删除后列表不再出现");
console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
