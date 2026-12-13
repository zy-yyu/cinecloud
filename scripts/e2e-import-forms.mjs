import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3226";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let pass = 0;
const failures = [];
function check(ok, label, detail = "") {
  if (ok) { pass++; console.log("✓ " + label + (detail ? " — " + detail : "")); }
  else { failures.push(label + (detail ? " — " + detail : "")); console.log("✗ " + label + (detail ? " — " + detail : "")); }
}

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 部门导入：一条新建、一条编码重复（跳过）
await page.goto(base + "/console/system/departments/import", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const deptText = "# 名称,编码\n夜间测试学院,night-test\n信息工程学院,school"; // school 编码若不存在则新建
await page.fill("textarea", deptText);
await page.click('button:has-text("开始导入")');
await page.waitForTimeout(2000);
const deptResult = (await page.locator("main").innerText()).replace(/\s+/g, " ");
check(/成功 \d+ 个/.test(deptResult), "部门导入返回统计", (deptResult.match(/成功 \d+ 个[^。]{0,20}/) ?? [])[0] ?? "");
check(deptResult.includes("夜间测试学院") || deptResult.includes("已跳过"), "部门导入展示结果明细");

// 2) 用户导入：一条正常、一条角色不存在（失败）
await page.goto(base + "/console/system/users/import", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const stamp = Date.now();
const userText = [
  "# 姓名,邮箱,角色编码",
  `夜间测试,${"night" + stamp}@demo.edu,student`,
  `错角色,${"bad" + stamp}@demo.edu,no-such-role`,
].join("\n");
await page.fill("textarea", userText);
await page.click('button:has-text("开始导入")');
await page.waitForTimeout(2500);
const userResult = (await page.locator("main").innerText()).replace(/\s+/g, " ");
check(/成功 1 个/.test(userResult), "用户导入成功 1 个", (userResult.match(/成功[^。]{0,24}/) ?? [])[0] ?? "");
check(/未通过/.test(userResult) && /角色不存在/.test(userResult), "失败行显示原因");
check(/初始密码只显示这一次/.test(userResult), "生成密码有一次性提示");

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));
await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
