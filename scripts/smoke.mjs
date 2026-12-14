// 接口冒烟：四端登录 + 购票主链路 + 核验 + 退票试算 + 运营与后台接口
// 用法：node scripts/smoke.mjs [baseUrl]
const BASE = process.argv[2] ?? "http://127.0.0.1:3210";

let passed = 0;
let failed = 0;

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${name}${detail ? " — " + detail : ""}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}${detail ? " — " + detail : ""}`);
  }
}

async function call(path, { method = "GET", token, body, query } = {}) {
  const url = new URL(path, BASE);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { "X-Token": token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, ...(json ?? {}) };
}

async function login(account, password, userType) {
  const res = await call("/api/auth/login", { method: "POST", body: { account, password, userType } });
  if (res.code !== 0) throw new Error(`登录失败 ${account}: ${res.message}`);
  return res.data;
}

const now = new Date();
const dateOf = (offset) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const today = dateOf(0);

console.log("== 观众端 ==");
const audience = await login("audience", "Audience@123", 1);
check("观众登录", Boolean(audience.token));

const cinemas = await call("/api/cinemas");
check("影城列表", cinemas.code === 0 && cinemas.data.length > 0, `${cinemas.data?.length ?? 0} 家`);
const cinemaId = cinemas.data[0].cinemaId;

const films = await call("/api/films", { query: { cinemaId } });
check("影讯列表", films.code === 0 && films.data.length > 0, `${films.data?.length ?? 0} 部`);

let filmId = null;
let screenings = null;
let live = null;
// 跨零点时「正在放映」的场次属于前一天，两天都查一遍
const yesterday = dateOf(-1);
const dates = [today, yesterday];
for (const film of films.data) {
  for (const date of dates) {
    const result = await call("/api/screenings", { query: { filmId: film.filmId, date } });
    if (result.code !== 0 || result.data.length === 0) continue;
    if (date === today) {
      filmId ??= film.filmId;
      screenings ??= result;
    }
    // 核验要求票在有效窗口内：优先挑已经开始但未散场的场次
    const candidate = result.data.find((item) => {
      const start = new Date(item.startTime).getTime();
      const end = new Date(item.endTime).getTime();
      return start - 15 * 60_000 <= Date.now() && Date.now() <= end + 10 * 60_000;
    });
    if (candidate) {
      live = { filmId: film.filmId, screening: candidate };
      break;
    }
  }
  if (live) break;
}

if (live) {
  filmId = live.filmId;
  screenings = { data: [live.screening] };
}
check("当日场次", Boolean(screenings), `${screenings?.data?.length ?? 0} 场`);

const screening = screenings.data[0];
const seatMap = await call(`/api/screenings/${screening.screeningId}/seats`);
const free = seatMap.data.seats.filter((seat) => seat.saleStatus === 0);
check("座位图", seatMap.code === 0 && free.length > 2, `余座 ${free.length}`);

const seatIds = free.slice(0, 2).map((seat) => seat.id);
const lock = await call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds } });
check("锁座", lock.code === 0, lock.data?.seatNos?.join("、") ?? lock.message);

const relock = await call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds } });
check("重复锁座被拒（409）", relock.code === 409, relock.message);

const quote = await call("/api/orders/quote", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds, usePoints: false } });
check("价格试算", quote.code === 0, `应付 ¥${quote.data?.payableAmount}`);

const order = await call("/api/orders", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds, usePoints: false } });
check("下单", order.code === 0, order.data?.orderNo ?? order.message);

const pay = await call(`/api/orders/${order.data.orderNo}/pay`, { method: "POST", token: audience.token, body: { payChannel: "WECHAT" } });
check("支付出票", pay.code === 0 && pay.data.orderStatus === 2);

const tickets = await call(`/api/tickets/by-order/${order.data.orderNo}`, { token: audience.token });
check("电子票", tickets.code === 0 && tickets.data.length === 2, `${tickets.data?.length ?? 0} 张`);

const qrContent = tickets.data[0].qrContent;
const verify = await call("/api/gate/verify", { method: "POST", body: { qrContent, deviceSn: "GATE-HD-01" } });
check("闸机核验通过", verify.code === 0 && verify.data.pass === true, verify.message);

const repeat = await call("/api/gate/verify", { method: "POST", body: { qrContent, deviceSn: "GATE-HD-01" } });
check("重复核验被拒", repeat.code === 400, repeat.message);

const tampered = await call("/api/gate/verify", { method: "POST", body: { qrContent: qrContent.split("|")[0] + "|deadbeef", deviceSn: "GATE-HD-01" } });
check("篡改校验串被拒", tampered.code === 400, tampered.message);

const refundPreview = await call("/api/after-sale/refund/preview", { token: audience.token, query: { orderNo: order.data.orderNo } });
check("退票试算", refundPreview.code === 0, refundPreview.data?.reason ?? refundPreview.message);

const member = await call("/api/member/profile", { token: audience.token });
check("会员档案", member.code === 0, `积分 ${member.data?.member?.points}`);

const products = await call("/api/concession/products", { query: { cinemaId } });
const concession = await call("/api/concession/orders", { method: "POST", token: audience.token, body: { cinemaId, items: [{ productId: products.data[0].productId, quantity: 1 }] } });
check("卖品下单", concession.code === 0, `取货码 ${concession.data?.pickupCode}`);

console.log("== 运营端 ==");
const merchant = await login("merchant", "Merchant@123", 2);
const dashboard = await call("/api/merchant/dashboard", { token: merchant.token, query: { cinemaId: merchant.cinemaId } });
check("销控看板", dashboard.code === 0, `今日 ${dashboard.data?.todayScreenings} 场`);
const schedule = await call("/api/merchant/schedule", { token: merchant.token, query: { cinemaId: merchant.cinemaId, date: today } });
check("排片时间轴", schedule.code === 0, `${schedule.data?.length ?? 0} 场`);
const aftersale = await call("/api/merchant/aftersale", { token: merchant.token, query: { cinemaId: merchant.cinemaId } });
check("退改签监控", aftersale.code === 0, `退票 ${aftersale.data?.refundCount} 笔`);

console.log("== 平台后台 ==");
const admin = await login("admin", "Admin@123", 9);
const overview = await call("/api/admin/overview", { token: admin.token });
check("平台概览", overview.code === 0, `影城 ${overview.data?.cinemaCount} 家`);
const analytics = await call("/api/admin/analytics", { token: admin.token, query: { days: 7 } });
check("票房分析", analytics.code === 0, `${analytics.data?.daily?.length ?? 0} 天`);
const settle = await call("/api/admin/settlements/generate", { method: "POST", token: admin.token, body: { cinemaId: merchant.cinemaId, periodStart: "2026-01-01", periodEnd: "2026-12-31" } });
check("结算生成", settle.code === 0, `净额 ¥${settle.data?.netAmount}`);
const params = await call("/api/admin/system/params", { token: admin.token });
check("业务参数", params.code === 0, `${params.data?.length ?? 0} 条`);

console.log("== 员工端 ==");
const staff = await login("staff", "Staff@123", 3);
const me = await call("/api/staff/me", { token: staff.token });
check("员工档案", me.code === 0, me.data?.name);
const workbench = await call("/api/staff/workbench", { token: staff.token, query: { empId: me.data.empId } });
check("员工工作台", workbench.code === 0, `待处理 ${workbench.data?.pending}`);
const payroll = await call("/api/staff/payroll", { token: staff.token, query: { empId: me.data.empId } });
check("薪资明细", payroll.code === 0, `${payroll.data?.length ?? 0} 个月`);

console.log(`\n结果：${passed} 通过 / ${failed} 失败`);
process.exit(failed === 0 ? 0 : 1);
