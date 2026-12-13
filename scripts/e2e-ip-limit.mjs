import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3136";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

let limitedAt = 0;
const max = Number(process.env.LOGIN_IP_MAX_ATTEMPTS ?? "20");

for (let i = 1; i <= max + 3; i += 1) {
  await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", "nobody" + i + "@demo.edu");
  await page.fill("#password", "wrong-password-123");
  await page.click("button:has-text('登录')");
  await page.waitForTimeout(600);

  const text = await page.locator("main").innerText();
  if (text.includes("尝试过于频繁")) {
    limitedAt = i;
    break;
  }
}

console.log(`阈值 ${max}：第 ${limitedAt || "—"} 次触发 IP 限流`);

// 限流期间正确密码也应被拒
await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button:has-text('登录')");
await page.waitForTimeout(1500);
const blocked = await page.locator("main").innerText();
console.log("限流期间正确密码也被挡：", blocked.includes("尝试过于频繁") ? "是（符合预期）" : "否");

await browser.close();
