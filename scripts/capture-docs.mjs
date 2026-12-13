// 生成文档截图：docs/assets 下的四端主图（1x 缩放，控制体积）
// 用法：node scripts/capture-docs.mjs [baseUrl]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const OUT = "docs/assets";
mkdirSync(OUT, { recursive: true });

const login = async (account, password, userType) => {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, password, userType }),
  });
  const body = await res.json();
  return {
    token: body.data.token,
    user: { userId: body.data.userId, userName: body.data.userName, userType: body.data.userType, cinemaId: body.data.cinemaId, roleName: body.data.roleName },
  };
};

const merchant = await login("merchant", "Merchant@123", 2);
const admin = await login("admin", "Admin@123", 9);

const browser = await chromium.launch({ channel: "msedge" });
async function shot(name, path, { width = 1280, height = 800, session } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  if (session) {
    await context.addInitScript((data) => {
      window.localStorage.setItem("cinecloud.token", data.token);
      window.localStorage.setItem("cinecloud.user", JSON.stringify(data.user));
    }, session);
  }
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await context.close();
  console.log("saved", name);
}

await shot("entry", "/", { width: 1280, height: 760 });
await shot("audience", "/audience", { width: 390, height: 800 });
await shot("merchant", "/merchant", { session: merchant });
await shot("admin", "/admin/analytics", { session: admin });

await browser.close();
console.log("done");
