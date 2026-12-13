import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3146";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1) 导出
const res = await page.request.get(base + "/api/export/config");
const bundle = await res.json();
console.log("1) 导出状态:", res.status());
console.log("2) 内容统计: 部门", bundle.departments?.length, "角色", bundle.roles?.length,
  "表单", bundle.forms?.length, "流程", bundle.workflows?.length, "事项", bundle.serviceItems?.length);

// 2) 改编码后导入（避免全部被跳过）
const prefix = "imp" + String(Date.now()).slice(-3);
const rename = (code) => prefix + "-" + code;
const modified = {
  ...bundle,
  departments: bundle.departments.map((d) => ({ ...d, code: rename(d.code), parentCode: d.parentCode ? rename(d.parentCode) : null })),
  roles: bundle.roles.map((r) => ({ ...r, code: rename(r.code) })),
  forms: bundle.forms.map((f) => ({ ...f, code: rename(f.code) })),
  workflows: bundle.workflows.map((w) => ({ ...w, code: rename(w.code) })),
  serviceItems: bundle.serviceItems.map((s) => ({
    ...s, code: rename(s.code), formCode: rename(s.formCode), workflowCode: rename(s.workflowCode),
  })),
};

await page.goto(base + "/console/system/import-config", { waitUntil: "domcontentloaded" });
await page.waitForSelector("textarea", { timeout: 20000 });
await page.fill("textarea", JSON.stringify(modified));
await page.click("button:has-text('开始导入')");
await page.waitForSelector("text=导入结果", { timeout: 25000 });
await page.waitForTimeout(1000);

const body = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("3) 导入结果:", body.slice(body.indexOf("导入结果"), body.indexOf("导入结果") + 120));

// 3) 再导入一次，应该全部跳过
await page.fill("textarea", JSON.stringify(modified));
await page.click("button:has-text('开始导入')");
await page.waitForTimeout(2500);
const again = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
console.log("4) 重复导入:", (again.match(/跳过 \d+ 个已存在的对象/) ?? ["（未找到）"])[0]);

console.log("PREFIX=" + prefix);
await browser.close();
