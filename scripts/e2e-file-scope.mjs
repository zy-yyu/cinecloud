import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:3120";
const browser = await chromium.launch({ channel: "msedge", headless: true });

async function login(email, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button:has-text('登录')");
  await page.waitForURL("**/console", { timeout: 30000 });
  return page;
}

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

// 1. 学生（计算机科学系，SELF）上传一个附件
const student = await login("student@demo.edu", "Student@123");
const upload = await student.request.post(base + "/api/upload", {
  multipart: { file: { name: "越权测试.png", mimeType: "image/png", buffer: png } },
});
const uploaded = await upload.json();
console.log("1) 学生上传附件：" + (uploaded.id ? "成功 " + uploaded.id.slice(0, 8) : "失败"));

const fileUrl = base + "/api/files/" + uploaded.id;

// 2. 同部门审批人（本部门及下级）应当可以访问
const teacher = await login("teacher@demo.edu", "Teacher@123");
const tRes = await teacher.request.get(fileUrl);
console.log("2) 同部门审批人访问：" + tRes.status() + (tRes.status() === 200 ? "（可访问，符合预期）" : "（异常）"));

// 3. 跨部门 SELF 用户应当被拒绝
const other = await login("other@demo.edu", "Student@123");
const oRes = await other.request.get(fileUrl);
console.log("3) 跨部门用户访问：" + oRes.status() + (oRes.status() === 404 ? "（被拒绝，符合预期）" : "（越权！）"));

// 4. 全范围管理员应当可以访问
const admin = await login("admin@demo.edu", "Admin@123");
const aRes = await admin.request.get(fileUrl);
console.log("4) 管理员访问：" + aRes.status() + (aRes.status() === 200 ? "（可访问，符合预期）" : "（异常）"));

await browser.close();
