// 无障碍基础检查：图片 alt、按钮可访问名称、输入框标签、语言与标题结构
// 用法：node scripts/a11y.mjs [baseUrl]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const pages = [
  "/",
  "/audience",
  "/audience/login",
  "/audience/orders",
  "/audience/member",
  "/merchant/login",
  "/admin/login",
  "/staff/login",
];

const browser = await chromium.launch({ channel: "msedge" });
let problems = 0;

for (const path of pages) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(400);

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
    console.log(`  ✓ ${path}`);
  } else {
    problems += result.length;
    console.log(`  ✗ ${path}`);
    for (const issue of result.slice(0, 5)) console.log(`      - ${issue}`);
  }
  await page.close();
}

await browser.close();
console.log(problems === 0 ? "\n无障碍基础检查通过" : `\n发现 ${problems} 个问题`);
process.exit(problems === 0 ? 0 : 1);
