// 截图：入口页、四端首页与关键页面（本地运行 npm start 后执行）
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";
const OUT = "_shots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "msedge" });

async function login(account, password, userType) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, password, userType }),
  });
  const body = await res.json();
  return body.data;
}

async function shoot(name, path, { width = 1440, height = 900, session } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  if (session) {
    await context.addInitScript((data) => {
      window.localStorage.setItem("cinecloud.token", data.token);
      window.localStorage.setItem("cinecloud.user", JSON.stringify(data.user));
    }, session);
  }
  const page = await context.newPage();
  page.on("console", (msg) => { if (msg.type() === "error") console.log("  [console]", msg.text().slice(0, 160)); });
  page.on("pageerror", (err) => console.log("  [pageerror]", String(err).slice(0, 160)));
  await page.goto(`${BASE}${path}`, { waitUntil: "load", timeout: 20000 });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  await context.close();
  console.log("saved", name);
}

const audience = await login("audience", "Audience@123", 1);
const merchant = await login("merchant", "Merchant@123", 2);
const admin = await login("admin", "Admin@123", 9);
const staff = await login("staff", "Staff@123", 3);

const toSession = (data) => ({
  token: data.token,
  user: { userId: data.userId, userName: data.userName, userType: data.userType, cinemaId: data.cinemaId, roleName: data.roleName, phone: data.phone },
});

await shoot("01-entry", "/", { width: 1440, height: 960 });
await shoot("02-audience-home", "/audience", { width: 390, height: 844 });
await shoot("02b-audience-login", "/audience/login", { width: 390, height: 844 });
await shoot("02c-audience-forgot", "/audience/forgot", { width: 390, height: 844 });
await shoot("03-audience-films", "/audience/films/1", { width: 390, height: 844 });

const films = await (await fetch(`${BASE}/api/films?cinemaId=${(await (await fetch(`${BASE}/api/cinemas`)).json()).data[0].cinemaId}`)).json();
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
let seatScreening = null;
for (const film of films.data) {
  const list = await (await fetch(`${BASE}/api/screenings?filmId=${film.filmId}&date=${today}`)).json();
  if (list.data?.length) { seatScreening = list.data[0]; break; }
}
if (seatScreening) await shoot("04-audience-seats", `/audience/screenings/${seatScreening.screeningId}`, { width: 390, height: 844, session: toSession(audience) });
if (seatScreening) {
  const map = await (await fetch(`${BASE}/api/screenings/${seatScreening.screeningId}/seats`)).json();
  const free = map.data.seats.filter((seat) => seat.saleStatus === 0).slice(0, 2);
  const lockRes = await fetch(`${BASE}/api/seats/lock`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Token": audience.token },
    body: JSON.stringify({ screeningId: seatScreening.screeningId, seatIds: free.map((seat) => seat.id) }),
  });
  const lock = await lockRes.json();
  if (lock.code === 0) {
    const exp = new Date(lock.data.expireAt).getTime();
    await shoot("05b-audience-checkout", `/audience/checkout?screeningId=${seatScreening.screeningId}&ids=${free.map((seat) => seat.id).join(",")}&exp=${exp}`, { width: 390, height: 844, session: toSession(audience) });
  }
}
await shoot("05-audience-orders", "/audience/orders", { width: 390, height: 844, session: toSession(audience) });
await shoot("05c-audience-snacks", "/audience/snacks", { width: 390, height: 844, session: toSession(audience) });
await shoot("06-audience-member", "/audience/member", { width: 390, height: 844, session: toSession(audience) });
await shoot("06b-audience-messages", "/audience/messages", { width: 390, height: 844, session: toSession(audience) });
await shoot("06c-audience-coupons", "/audience/coupons", { width: 390, height: 844, session: toSession(audience) });
await shoot("07-merchant-dashboard", "/merchant", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("08-merchant-schedule", "/merchant/schedule", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09-merchant-aftersale", "/merchant/aftersale", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09b-merchant-films", "/merchant/films", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09f-merchant-concession-orders", "/merchant/concession-orders", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09e-merchant-orders", "/merchant/orders", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09c-merchant-concession", "/merchant/concession", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("09d-merchant-work-orders", "/merchant/work-orders", { width: 1440, height: 900, session: toSession(merchant) });
await shoot("10-admin-home", "/admin", { width: 1440, height: 900, session: toSession(admin) });
await shoot("11-admin-analytics", "/admin/analytics", { width: 1440, height: 900, session: toSession(admin) });
await shoot("12-admin-settlements", "/admin/settlements", { width: 1440, height: 900, session: toSession(admin) });
await shoot("13-admin-cinemas", "/admin/cinemas", { width: 1440, height: 900, session: toSession(admin) });
await shoot("16-admin-system", "/admin/system", { width: 1440, height: 900, session: toSession(admin) });
await shoot("14-staff-home", "/staff", { width: 390, height: 844, session: toSession(staff) });
await shoot("15-staff-payroll", "/staff/payroll", { width: 390, height: 844, session: toSession(staff) });

await browser.close();
console.log("done");
