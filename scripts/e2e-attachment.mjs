import { chromium } from "playwright-core";

const channel = process.env.E2E_CHANNEL ?? "msedge";

const base = process.argv[2] ?? "http://127.0.0.1:3177";
const browser = await chromium.launch({ channel, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.fill("#email", "teacher@demo.edu");
await page.fill("#password", "Teacher@123");
await page.click("button:has-text('登录')");
await page.waitForURL("**/console", { timeout: 30000 });

// 1MB 以内的小 PNG
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const upload = await page.request.post(base + "/api/upload", {
  multipart: { file: { name: "boundary-test.png", mimeType: "image/png", buffer: png } },
});
const uploaded = await upload.json();
console.log("1) 上传成功：", upload.status(), Boolean(uploaded.id));

const download = await page.request.get(base + "/api/files/" + uploaded.id);
console.log("2) 下载成功：", download.status(), "类型：", download.headers()["content-type"]);
console.log("3) 带 nosniff：", download.headers()["x-content-type-options"] === "nosniff");
console.log("4) 带沙箱 CSP：", (download.headers()["content-security-policy"] ?? "").includes("sandbox"));

// 别人（学生）不能拿这个附件
const ctx = await browser.newContext();
const student = await ctx.newPage();
await student.goto(base + "/login", { waitUntil: "domcontentloaded" });
await student.fill("#email", "student@demo.edu");
await student.fill("#password", "Student@123");
await student.click("button:has-text('登录')");
await student.waitForURL("**/console", { timeout: 30000 });
const denied = await student.request.get(base + "/api/files/" + uploaded.id);
console.log("5) 学生读教师附件：", denied.status(), "（期望 404）");

console.log("FILE_ID=" + uploaded.id);
await browser.close();
