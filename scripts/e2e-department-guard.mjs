import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3112";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "admin@demo.edu");
await page.fill("#password", "Admin@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

await page.goto(base + "/console/system/departments", { waitUntil: "domcontentloaded" });
await page.waitForSelector("tbody tr", { timeout: 20000 });

let alertText = "";
page.on("dialog", async (dialog) => {
  if (dialog.type() === "confirm") {
    await dialog.accept();
  } else {
    alertText = dialog.message();
    await dialog.accept();
  }
});

// 计算机科学系有 2 个成员 + 1 个子部门，应当删不掉
await page.locator('tr:has-text("计算机科学系") button:has-text("删除")').click();
await page.waitForTimeout(2000);

console.log("1) 删除含成员部门的提示：" + (alertText || "（没有弹出提示）"));

const stillThere = await page.locator('tr:has-text("计算机科学系")').count();
console.log("2) 该部门是否仍存在：" + (stillThere > 0 ? "是（未被删除，正确）" : "否（被删除了，有问题）"));

await browser.close();
