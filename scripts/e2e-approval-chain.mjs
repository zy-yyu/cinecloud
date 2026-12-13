import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3170";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/hall", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const hrefs = await page.locator('a[href^="/console/hall/"]').evaluateAll((nodes) =>
  nodes.map((node) => node.getAttribute("href")),
);
// 「我的申请」也在 /console/hall/ 下，要排掉
const items = hrefs.filter((href) => href && !href.includes("/mine"));
console.log("1) 办事事项数：", items.length, "示例：", items[0]);

await page.goto(base + items[0], { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("2) 出现审批流程预览：", text.includes("审批流程（提交后依次经过）"));
console.log("3) 含「你提交」与「办结」：", text.includes("你提交") && text.includes("办结"));
const snippet = (text.match(/审批流程（提交后依次经过）(.{0,120})/) ?? [])[1] ?? "";
console.log("4) 预览片段：", snippet);

await browser.close();
