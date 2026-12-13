import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3152";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/notifications", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);

const head = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("1) 页面显示总数与未读：", /共 \d+ 条/.test(head));
console.log("2) 分页出现：", /第 \d+ \/ \d+ 页/.test(head));

const beforeItems = await page.locator("main li").count();
console.log("3) 首页条数（应为 20）：", beforeItems);

// 筛选未读
await page.click('a:has-text("未读")');
await page.waitForTimeout(800);
const unreadText = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("4) 未读筛选生效：", unreadText.includes("未读") && unreadText.includes("共"));

// 标记单条已读：限定在列表项内，避免匹配到「全部标记已读」
const markBtn = page.locator('li button:has-text("标记已读")').first();
const hadMark = (await markBtn.count()) > 0;
if (hadMark) {
  await markBtn.click();
  await page.waitForTimeout(1200);
}
const afterText = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("5) 单条标记已读：", hadMark ? "执行成功" : "无未读项可标记");
console.log("6) 未读数变化：", (unreadText.match(/(\d+) 条未读/) ?? [])[1], "→", (afterText.match(/(\d+) 条未读/) ?? [])[1] ?? "0");

// 类型筛选
await page.goto(base + "/console/notifications?type=INSTANCE_FINISHED", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
// 只看列表项里的类型徽标，筛选按钮上的文字不算
const badges = await page.locator("main li span").allInnerTexts();
const kinds = [...new Set(badges.filter((text) => ["待办", "办结", "驳回"].includes(text.trim())))];
console.log("7) 类型筛选后的列表类型：", kinds.join("、") || "（空）", "→ 只有办结：", kinds.length === 1 && kinds[0] === "办结");

await browser.close();
