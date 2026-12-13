import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3172";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/assistant", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);

// 输入框没有显式 type 属性，用占位符定位最稳
const input = page.getByPlaceholder("例如：办在读证明要多久？");
await input.fill("我的申请到哪了");
await page.keyboard.press("Enter");
await page.waitForTimeout(2500);

const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 回答涉及我的申请：", text.includes("你最近的申请") || text.includes("还没有提交过申请"));
console.log("2) 出现状态词：", /审批中|已通过|已驳回|已撤销/.test(text));
const snippet = (text.match(/(你最近的申请[^。]{0,80})/) ?? [])[1] ?? "";
console.log("3) 片段：", snippet || text.slice(0, 120));

// 普通政策问题仍走知识库
await input.fill("在读证明怎么开");
await page.click('button:has-text("提问")');
await page.waitForTimeout(2500);
// 新问答插在列表最前面，所以要取第一个而不是最后一个
console.log("0) 第二轮的问题：", (await page.locator("main article").first().innerText()).split("\n")[0]);
// 只看最后一条回答（每条问答渲染成一个 article），页面上还留着上一轮的进度回答
const lastArticle = (await page.locator("main article").first().innerText()).replace(/\s+/g, " ");
console.log("4) 政策问题不返回进度列表：", !lastArticle.includes("你最近的申请"));
console.log("5) 政策问题走了知识库：", lastArticle.includes("在读证明") || lastArticle.includes("依据"));

await browser.close();
