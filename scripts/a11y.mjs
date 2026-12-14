// 无障碍基础检查：图片 alt、按钮可访问名称、输入框标签、语言与标题结构
// 用法：node scripts/a11y.mjs [baseUrl]
// 覆盖登录前入口/观众端页面与登录后的运营端、后台分析页（登录态注入方式与 shots.mjs 一致）。
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const pages = [
  { path: "/", role: null },
  { path: "/audience", role: null },
  { path: "/audience/login", role: null },
  { path: "/audience/orders", role: null },
  { path: "/audience/member", role: null },
  { path: "/merchant/login", role: null },
  { path: "/admin/login", role: null },
  { path: "/staff/login", role: null },
  { path: "/merchant", role: "merchant" },
  { path: "/admin/analytics", role: "admin" },
];

const accounts = {
  merchant: { account: "merchant", password: "Merchant@123", userType: 2 },
  admin: { account: "admin", password: "Admin@123", userType: 9 },
};

async function login(role) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(accounts[role]),
  });
  const body = await res.json();
  if (body.code !== 0) throw new Error(`${role} 登录失败：${body.message}`);
  return body.data;
}

const sessions = { merchant: await login("merchant"), admin: await login("admin") };
const browser = await chromium.launch({ channel: "msedge" });
let problems = 0;

for (const item of pages) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (item.role) {
    const data = sessions[item.role];
    await context.addInitScript((session) => {
      window.localStorage.setItem("cinecloud.token", session.token);
      window.localStorage.setItem("cinecloud.user", JSON.stringify(session.user));
    }, {
      token: data.token,
      user: { userId: data.userId, userName: data.userName, userType: data.userType, cinemaId: data.cinemaId, roleName: data.roleName },
    });
  }
  const page = await context.newPage();
  await page.goto(BASE + item.path, { waitUntil: "load" });
  await page.waitForTimeout(600);

  const result = await page.evaluate(() => {
    const issues = [];
    const textOf = (el) => (el.getAttribute("aria-label") || el.innerText || el.value || "").trim();

    if (!document.documentElement.lang) issues.push("html 缺少 lang");
    const h1 = document.querySelectorAll("h1");
    if (h1.length === 0) issues.push("页面没有 h1");

    for (const img of document.querySelectorAll("img")) {
      if (!img.getAttribute("alt")) issues.push(`图片缺少 alt: ${img.getAttribute("src")?.slice(0, 40)}`);
    }
    for (const button of document.querySelectorAll("button")) {
      if (!textOf(button)) issues.push("按钮没有可访问名称");
    }
    for (const input of document.querySelectorAll("input,select,textarea")) {
      if (input.type === "hidden") continue;
      const labelled = input.labels?.length > 0 || input.getAttribute("aria-label") || input.getAttribute("placeholder");
      if (!labelled) issues.push(`表单控件没有标签: ${input.tagName}`);
    }
    return [...new Set(issues)];
  });

  if (result.length === 0) {
    console.log(`  ✓ ${item.path}`);
  } else {
    problems += result.length;
    console.log(`  ✗ ${item.path}`);
    for (const issue of result.slice(0, 5)) console.log(`      - ${issue}`);
  }
  await context.close();
}

await browser.close();
console.log(problems === 0 ? "\n无障碍基础检查通过" : `\n发现 ${problems} 个问题`);
process.exit(problems === 0 ? 0 : 1);
