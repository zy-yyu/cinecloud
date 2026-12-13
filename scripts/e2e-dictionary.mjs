import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3157";
const browser = await chromium.launch({ channel, headless: true });

async function loginAs(email, password) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

// 1) 管理员建字典
const admin = await loginAs("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/system/dictionaries", { waitUntil: "domcontentloaded" });
await admin.waitForTimeout(700);

const existing = (await admin.locator("main").first().innerText()).includes("leave-type");
if (!existing) {
  await admin.fill('input[name="code"]', "leave-type");
  await admin.fill('input[name="name"]', "请假类型");
  await admin.fill('input[name="description"]', "请假申请的假别");
  await admin.click('button:has-text("创建字典")');
  await admin.waitForURL("**/console/system/dictionaries/**", { timeout: 20000 });
}
console.log("1) 进入字典编辑页：", admin.url().includes("/console/system/dictionaries/"));

const textarea = admin.locator('textarea[name="items"]');
await textarea.fill("事假|personal\n病假|sick\n年假");
await admin.click('button:has-text("保存选项")');
await admin.waitForTimeout(2000);
const savedText = (await admin.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("2) 保存成功提示：", savedText.includes("已保存"), "，选项数：", (savedText.match(/共 (\d+) 个选项/) ?? [])[1]);

// 2) 学生用字典选项填表
const student = await loginAs("student@demo.edu", "Student@123");
const res = await student.goto(base + "/console/hall/leave-dict", { waitUntil: "domcontentloaded" });
await student.waitForTimeout(700);
console.log("3) 事项页状态：", res.status());

const options = await student.locator("select option").allInnerTexts();
console.log("4) 下拉选项来自字典：", options.join(" / "));

await student.selectOption("select", "sick");
await student.fill("#reason", "字典选项验证");
await student.click("button:has-text('提交')");
await student.waitForTimeout(2500);
const after = (await student.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("5) 提交结果：", after.includes("我的申请") || after.includes("审批中") ? "进入我的申请" : after.slice(0, 60));

await browser.close();
