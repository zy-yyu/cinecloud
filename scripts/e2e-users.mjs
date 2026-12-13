import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3104";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const admin = await login("admin@demo.edu", "Admin@123");
await admin.goto(base + "/console/system/users", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("text=用户管理", { timeout: 20000 });
const before = await admin.locator("tbody tr").count();
console.log("1) 用户列表可访问，当前 " + before + " 个账号");

await admin.goto(base + "/console/system/users/new", { waitUntil: "domcontentloaded" });
await admin.fill("#name", "测试老师");
await admin.fill("#email", "e2e.teacher@demo.edu");
await admin.fill("#password", "Test@1234");
await admin.locator("input[type=checkbox]").first().check();
await admin.click("button:has-text('创建账号')");
await admin.waitForURL("**/console/system/users", { timeout: 20000 });
await admin.waitForSelector("text=测试老师", { timeout: 20000 });
const after = await admin.locator("tbody tr").count();
console.log("2) 新建账号成功，账号数 " + before + " → " + after);

const newUser = await login("e2e.teacher@demo.edu", "Test@1234");
await newUser.waitForSelector("text=工作台", { timeout: 20000 });
const menus = await newUser.locator("nav a").allInnerTexts();
console.log("3) 新账号登录成功，可见菜单：" + menus.join(" / "));

await admin.reload({ waitUntil: "domcontentloaded" });
await admin.locator("tr:has-text('测试老师') button:has-text('停用')").click();
await admin.waitForTimeout(1500);
console.log("4) 已停用该账号");

const page2 = await browser.newPage();
await page2.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page2.fill("#email", "e2e.teacher@demo.edu");
await page2.fill("#password", "Test@1234");
await page2.click("button:has-text('登录')");
await page2.waitForTimeout(2500);
const loginUrl = page2.url();
const errorText = await page2.locator("body").innerText();
console.log("5) 停用后再登录：" + (loginUrl.includes("/login") ? "被拒绝（仍在登录页）" : "异常：进入了 " + loginUrl));
console.log("   提示：" + (errorText.includes("停用") || errorText.includes("不正确") ? "显示了错误提示" : "未见提示"));

await admin.goto(base + "/console/system/roles", { waitUntil: "domcontentloaded" });
await admin.waitForSelector("text=角色权限", { timeout: 20000 });
const roles = await admin.locator("tbody tr").count();
console.log("6) 角色列表可访问，共 " + roles + " 个角色");

await browser.close();
