import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3151";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const res = await page.goto(base + "/console/hall/mentor-assign", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
console.log("1) 事项页状态：", res.status());

const options = await page.locator("select option").allInnerTexts();
console.log("2) 下拉里有候选人：", options.length > 1, "示例：", options.slice(1, 3).join(" / "));

await page.fill("#topic", "基于多模态的校园问答系统");
await page.selectOption("select", { index: 1 });
await page.click("button:has-text('提交')");
await page.waitForTimeout(2500);

const after = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("3) 提交结果：", after.includes("我的申请") || after.includes("审批中") ? "进入我的申请" : after.slice(0, 60));

await page.goto(base + "/console/hall/mine", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
await page.locator('a[href^="/console/workflow/"]').first().click();
await page.waitForTimeout(1200);
const detail = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
const pickedName = options[1]?.split("（")[0] ?? "";
console.log("4) 详情页显示姓名而非 id：", pickedName ? detail.includes(pickedName) : false, "（" + pickedName + "）");

await browser.close();
