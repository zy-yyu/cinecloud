import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3120";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function userList(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });

  await page.goto(base + "/console/system/users", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(1000);
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const rows = await page.locator("tbody tr").count();
  return { text, rows };
}

const admin = await userList("admin@demo.edu", "Admin@123");
console.log("管理员看到用户：" + admin.rows + " 个");

const dept = await userList("other@demo.edu", "Student@123");
console.log("部门管理员看到用户：" + dept.rows + " 个");
console.log("是否看到其他部门的学生：" + (dept.text.includes("student@demo.edu") ? "是（越权！）" : "否（正确）"));

await browser.close();
