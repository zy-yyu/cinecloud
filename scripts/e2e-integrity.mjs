import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3173";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

const res = await page.goto(base + "/console/system/integrity", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");

console.log("1) 页面状态：", res.status());
const expected = ["进行中但没有待办", "流程已结束但待办", "在职但没有角色", "事项引用了不存在", "待办挂在已停用的账号上"];
const missing = expected.filter((k) => !text.includes(k));
console.log("2) 检查项齐全：", missing.length === 0 ? "5 项都在" : "缺少 " + missing.join("、"));
console.log("3) 有结论行：", /全部检查项通过|发现 \d+ 类异常/.test(text));
console.log("4) 结论：", (text.match(/(全部检查项通过[^。]*|发现 \d+ 类异常[^。]*)/) ?? [])[0] ?? "");
process.exit(missing.length === 0 ? 0 : 1);

await browser.close();
