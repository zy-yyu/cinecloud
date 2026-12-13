import { chromium } from "playwright-core";

const base = "http://127.0.0.1:3116";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

async function attempt(password) {
  await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await page.fill("#email", "student@demo.edu");
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForTimeout(1200);
  const text = await page.locator("main").innerText();
  const errorMatch = text.match(/(账号或密码不正确|尝试次数过多[^\n]*)/);
  return errorMatch ? errorMatch[0] : (page.url().includes("/console") ? "登录成功" : "未知状态");
}

for (let i = 1; i <= 3; i++) {
  console.log(`第 ${i} 次错误密码 → ` + (await attempt("WrongPass" + i)));
}

console.log("第 4 次错误密码（应锁定） → " + (await attempt("WrongPass4")));
console.log("锁定期间用正确密码（应仍被拒） → " + (await attempt("Student@123")));

await browser.close();
