import { chromium } from "playwright-core";

/**
 * 可视化设计器的端到端验证：新建表单 → 加字段 → 预览 → 保存 → 再改一次。
 *
 * 这是答辩「现场配置」环节走的路，必须保证不点空。
 */

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const channel = process.env.E2E_CHANNEL ?? "msedge";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

const code = "demo-form-" + String(Date.now()).slice(-6);

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });
check(true, "管理员登录");

await page.goto(base + "/console/form/new", { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-testid=add-field-text]", { state: "visible", timeout: 20000 });

await page.getByLabel("表单名称").fill("设计器验证表单");
await page.getByLabel("表单编码").fill(code);
await page.click("[data-testid=add-field-text]");
await page.click("[data-testid=add-field-select]");

await page.click("[data-testid=field-item-0]");
await page.getByLabel("标签").fill("参赛者姓名");
await page.getByLabel("必填").check();

await page.click("[data-testid=field-item-1]");
await page.getByLabel("标签").fill("赛道");
await page.getByLabel("选项（每行一个，格式：显示名|值）").fill("软件应用|app\n人工智能|ai");

const preview = await page.locator("form h2").first().innerText().catch(() => "");
check(preview.includes("设计器验证表单"), "右侧预览实时更新", preview);
check((await page.locator("#text_1").count()) > 0, "预览出现文本框");
check((await page.locator("#select_2").count()) > 0, "预览出现下拉框");

await page.click("button:has-text('保存表单')");
await page.waitForURL("**/console/form/" + code, { timeout: 20000 });
check(true, "保存后跳转到详情页");

await page.waitForSelector("text=编辑设计", { timeout: 20000 });
check(true, "详情页有「编辑设计」入口");

await page.goto(base + "/console/form/" + code + "/edit", { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-testid=field-item-0]", { state: "visible", timeout: 20000 });
await page.click("[data-testid=field-item-0]");
await page.getByLabel("标签").fill("参赛者姓名（全名）");
await page.click("button:has-text('保存表单')");
await page.waitForURL("**/console/form/" + code, { timeout: 20000 });
check(true, "二次保存成功");

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
