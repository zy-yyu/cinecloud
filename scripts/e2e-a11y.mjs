import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3191";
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

const pages = [
  ["/console", "工作台"],
  ["/console/hall", "办事大厅"],
  ["/console/workflow", "待办"],
  ["/console/system/users", "用户管理"],
  ["/console/notifications", "消息中心"],
  ["/console/settings/security", "账号安全"],
];

for (const [path, label] of pages) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);

  const report = await page.evaluate(() => {
    const interactive = Array.from(
      document.querySelectorAll("button, a[href], input, select, textarea, [role='button']"),
    );

    const noName = [];
    for (const el of interactive) {
      const text = (el.textContent ?? "").trim();
      const aria = el.getAttribute("aria-label") ?? "";
      const labelledBy = el.getAttribute("aria-labelledby") ?? "";
      const title = el.getAttribute("title") ?? "";
      const placeholder = el.getAttribute("placeholder") ?? "";
      const isHidden = el.getAttribute("type") === "hidden";
      if (isHidden) continue;
      // 表单控件可以用 <label> 包裹（隐式关联），el.labels 会把它们算进来
      const labels = "labels" in el ? (el.labels?.length ?? 0) : 0;
      if (!text && !aria && !labelledBy && !title && !placeholder && labels === 0) {
        noName.push(el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : ""));
      }
    }

    const imgsWithoutAlt = Array.from(document.querySelectorAll("img:not([alt])")).length;

    // 标题层级：有 h1 且不跳级（粗略检查）
    const headings = Array.from(document.querySelectorAll("h1, h2, h3")).map((el) => Number(el.tagName[1]));
    let skips = 0;
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] - headings[i - 1] > 1) skips++;
    }

    return {
      interactive: interactive.length,
      noName: noName.slice(0, 5),
      noNameCount: noName.length,
      imgsWithoutAlt,
      h1: document.querySelectorAll("h1").length,
      skips,
    };
  });

  check(report.noNameCount === 0, label + "：交互元素都有可访问名称", report.noNameCount ? report.noName.join(", ") : `${report.interactive} 个元素`);
  check(report.imgsWithoutAlt === 0, label + "：图片都有 alt", String(report.imgsWithoutAlt));
  check(report.h1 === 1, label + "：恰好一个 h1", String(report.h1));
}

// 键盘焦点：Tab 一下应该能看到焦点环
await page.goto(base + "/console", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
await page.keyboard.press("Tab");
const focus = await page.evaluate(() => {
  const el = document.activeElement;
  if (!el) return { tag: "", outline: "" };
  const style = getComputedStyle(el);
  return {
    tag: el.tagName.toLowerCase(),
    text: (el.textContent ?? "").trim().slice(0, 20),
    outline: style.outlineStyle + " " + style.outlineWidth,
    ring: style.boxShadow !== "none",
  };
});
check(focus.outline !== "none none" || focus.ring, "Tab 后焦点可见", `${focus.tag}「${focus.text}」outline=${focus.outline}`);

console.log(`\n结果：${pass} 通过 / ${failures.length} 失败`);
if (failures.length) console.log(failures.join("\n"));

await browser.close();
process.exit(failures.length > 0 ? 1 : 0);
