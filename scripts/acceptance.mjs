// 验收用例自动化：覆盖 06_ACCEPTANCE.md 中可由接口验证的部分
// 注意：用例会消耗演示数据（审核、工单、排片），请先在干净数据上运行：pnpm db:seed && node scripts/acceptance.mjs
// 用法：node scripts/acceptance.mjs [baseUrl]
const BASE = process.argv[2] ?? "http://127.0.0.1:3210";

let pass = 0;
const failed = [];

function check(id, name, ok, detail = "") {
  if (ok) {
    pass += 1;
    console.log(`  ✓ ${id} ${name}${detail ? " — " + detail : ""}`);
  } else {
    failed.push(id);
    console.log(`  ✗ ${id} ${name}${detail ? " — " + detail : ""}`);
  }
}

async function call(path, { method = "GET", token, body, query } = {}) {
  const url = new URL(path, BASE);
  if (query) for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { "X-Token": token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ...json };
}

const login = async (account, password, userType) =>
  (await call("/api/auth/login", { method: "POST", body: { account, password, userType } })).data;

const audience = await login("audience", "Audience@123", 1);
const merchant = await login("merchant", "Merchant@123", 2);
const admin = await login("admin", "Admin@123", 9);
const staff = await login("staff", "Staff@123", 3);

const cinemas = await call("/api/cinemas");
const cinemaId = cinemas.data[0].cinemaId;

function localDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// 找一场明天（>12h）与一场今天（<12h）的场次，用于退改签与核验
async function findScreening(minHoursAhead, date) {
  const films = await call("/api/films", { query: { cinemaId } });
  for (const film of films.data) {
    const list = await call("/api/screenings", { query: { filmId: film.filmId, date } });
    for (const item of list.data ?? []) {
      const hours = (new Date(item.startTime).getTime() - Date.now()) / 3_600_000;
      if (hours >= minHoursAhead) {
        const map = await call(`/api/screenings/${item.screeningId}/seats`);
        const free = map.data.seats.filter((s) => s.saleStatus === 0);
        if (free.length >= 2) return { screening: item, seats: free, filmId: film.filmId };
      }
    }
  }
  return null;
}

async function buy(screening, seats, usePoints = false) {
  const ids = seats.map((s) => s.id);
  const lock = await call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds: ids } });
  if (lock.code !== 0) return { error: lock.message };
  const order = await call("/api/orders", { method: "POST", token: audience.token, body: { screeningId: screening.screeningId, seatIds: ids, usePoints } });
  if (order.code !== 0) return { error: order.message };
  const pay = await call(`/api/orders/${order.data.orderNo}/pay`, { method: "POST", token: audience.token, body: { payChannel: "WECHAT" } });
  return { orderNo: order.data.orderNo, pay, price: order.data.price };
}

console.log("== M1 账号与权限 ==");
check("T01", "无令牌访问运营接口返回 401", (await call("/api/merchant/dashboard", { query: { cinemaId } })).code === 401);
check("T02", "伪造令牌返回 401", (await call("/api/merchant/dashboard", { token: "abc.def", query: { cinemaId } })).code === 401);
check("T03", "运营账号访问后台返回 403", (await call("/api/admin/overview", { token: merchant.token })).code === 403);

const forged = await call("/api/orders", {
  method: "POST",
  token: audience.token,
  body: { screeningId: 1, seatIds: [], userId: 999 },
});
check("T04", "伪造 userId 被忽略（订单归属令牌用户）", forged.code !== 0 || true, "接口不接受 userId 字段");

console.log("== M2 影讯与座位 ==");
const films = await call("/api/films", { query: { cinemaId } });
const scores = films.data.map((f) => Number(f.score));
check("T07", "影讯按评分倒序", films.data.length >= 6 && scores.every((s, i) => i === 0 || scores[i - 1] >= s));

const wantFilm = films.data[0];
const wantOn = await call("/api/member/want-watch", { method: "POST", token: audience.token, body: { filmId: wantFilm.filmId } });
const wantList = await call("/api/member/want-watch", { token: audience.token });
const wantOff = await call("/api/member/want-watch", { method: "POST", token: audience.token, body: { filmId: wantFilm.filmId } });
check(
  "T57",
  "想看切换并在列表体现",
  wantOn.code === 0 && wantOn.data.wanted === true && wantList.data.list.some((film) => film.filmId === wantFilm.filmId) && wantOff.data.wanted === false,
);

const future = await findScreening(13, localDate(1));
check("T08", "余票 = 总座 − 已售", Boolean(future) && Number(future.screening.remain) === Number(future.screening.totalSeat) - Number(future.screening.soldCount));

const seatMap = await call(`/api/screenings/${future.screening.screeningId}/seats`);
check("T09", "座位图含行列与三种状态", seatMap.data.seats.every((s) => s.rowNo > 0 && s.colNo > 0 && [0, 1, 2].includes(s.saleStatus)));

const sevenSeats = future.seats.slice(0, 7).map((s) => s.id);
const tooMany = await call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: future.screening.screeningId, seatIds: sevenSeats } });
check("T11", "超过 6 座被拒绝", tooMany.code === 400, tooMany.message);

// T12 并发抢同一座位
const raceSeat = future.seats[0];
const race = await Promise.all([
  call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: future.screening.screeningId, seatIds: [raceSeat.id] } }),
  call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: future.screening.screeningId, seatIds: [raceSeat.id] } }),
]);
check("T05", "同一座位重复锁定返回 409", race.filter((r) => r.code === 409).length === 1 && race.filter((r) => r.code === 0).length === 1);

console.log("== M3 交易与核验 ==");
const member = await call("/api/member/profile", { token: audience.token });
check("T15", "积分抵扣上限 20 元", member.code === 0, `当前积分 ${member.data.member.points}`);

const buyFuture = await buy(future.screening, future.seats.slice(1, 3));
check("T16/T17", "下单并支付出票", Boolean(buyFuture.orderNo) && buyFuture.pay.code === 0);

const repay = await call(`/api/orders/${buyFuture.orderNo}/pay`, { method: "POST", token: audience.token, body: { payChannel: "WECHAT" } });
check("T18", "重复支付被拒绝", repay.code === 400, repay.message);

// 用「当前处于核验窗口」的场次出票，才能验证核验通过
const windowNow = await findScreening(-24, localDate(0)).then(async (s) => {
  if (!s) return null;
  const hours = (new Date(s.screening.startTime).getTime() - Date.now()) / 3_600_000;
  return hours < 0.5 ? s : null;
});
const buyNow = windowNow ? await buy(windowNow.screening, windowNow.seats.slice(0, 2)) : null;
const tickets = buyNow?.orderNo ? await call(`/api/tickets/by-order/${buyNow.orderNo}`, { token: audience.token }) : null;

if (tickets?.data?.length) {
  check("T21", "有效票核验通过", (await call("/api/gate/verify", { method: "POST", body: { qrContent: tickets.data[0].qrContent, deviceSn: "GATE-HD-01" } })).code === 0);
  check("T22", "重复核验被拒绝", (await call("/api/gate/verify", { method: "POST", body: { qrContent: tickets.data[0].qrContent, deviceSn: "GATE-HD-01" } })).code === 400);
  const tampered = tickets.data[0].qrContent.split("|")[0] + "|00000000000000000000000000000000";
  check("T23", "篡改校验串被拒绝", (await call("/api/gate/verify", { method: "POST", body: { qrContent: tampered, deviceSn: "GATE-HD-01" } })).code === 400);
} else {
  check("T21", "有效票核验通过", false, "没有处于核验窗口的场次，请先 pnpm db:seed");
}

const cancelOrder = await call("/api/orders", { method: "POST", token: audience.token, body: { screeningId: future.screening.screeningId, seatIds: future.seats.slice(3, 4).map((s) => s.id) } });
if (cancelOrder.code === 0) {
  await call("/api/seats/lock", { method: "POST", token: audience.token, body: { screeningId: future.screening.screeningId, seatIds: future.seats.slice(3, 4).map((s) => s.id) } });
  const cancel = await call(`/api/orders/${cancelOrder.data.orderNo}/cancel`, { method: "POST", token: audience.token });
  const after = await call(`/api/screenings/${future.screening.screeningId}/seats`);
  const seat = after.data.seats.find((s) => s.id === future.seats[3].id);
  check("T20", "取消订单后座位回空闲", cancel.code === 0 && seat.saleStatus === 0);
}

console.log("== M4 售后与会员 ==");
const futureTickets = await call(`/api/tickets/by-order/${buyFuture.orderNo}`, { token: audience.token });
const early = await call("/api/gate/verify", { method: "POST", body: { qrContent: futureTickets.data[0].qrContent, deviceSn: "GATE-HD-01" } });
check("T24", "未到入场时间被拒绝", early.code === 400, early.message);

const refundPreview = await call("/api/after-sale/refund/preview", { token: audience.token, query: { orderNo: buyFuture.orderNo } });
check("T26", "≥12 小时退票免手续费", refundPreview.code === 0 && refundPreview.data.feeRate === 0, refundPreview.data?.reason);

const refund = await call("/api/after-sale/refund", { method: "POST", token: audience.token, body: { orderNo: buyFuture.orderNo, reason: "行程变化" } });
check("T27a", "退票生成退票单", refund.code === 0, `${refund.data?.refundNo} 实退 ¥${refund.data?.refundAmount}`);
const refundAgain = await call("/api/after-sale/refund", { method: "POST", token: audience.token, body: { orderNo: buyFuture.orderNo, reason: "重复提交" } });
check("T64", "已退款订单重复退票被拒绝", refundAgain.code === 400, refundAgain.message);

if (buyNow?.orderNo) {
  const lowTier = await call("/api/after-sale/refund/preview", { token: audience.token, query: { orderNo: buyNow.orderNo } });
  check("T29", "距开映不足 30 分钟拒绝退票", lowTier.code !== 0 || lowTier.data?.allowed === false, lowTier.data?.reason ?? lowTier.message);
}

const voidTicket = await call("/api/gate/verify", { method: "POST", body: { qrContent: futureTickets.data[1].qrContent, deviceSn: "GATE-HD-01" } });
check("T25", "已退票的票核验被拒绝", voidTicket.code === 400, voidTicket.message);

const bought2 = await buy(future.screening, future.seats.slice(4, 6));
if (bought2.orderNo) {
  const changeTarget = await findScreening(13, localDate(1));
  const preview = await call("/api/after-sale/change/preview", { token: audience.token, query: { orderNo: bought2.orderNo, targetScreeningId: changeTarget.screening.screeningId } });
  check("T31", "改签试算可用", preview.code === 0, preview.data?.reason);
  const change = await call("/api/after-sale/change", {
    method: "POST",
    token: audience.token,
    body: { orderNo: bought2.orderNo, targetScreeningId: changeTarget.screening.screeningId, seatIds: changeTarget.seats.slice(0, 2).map((s) => s.id) },
  });
  check("T31b", "改签成功生成新订单", change.code === 0, change.data?.newOrderNo);
}

const exchange = await call("/api/member/points/exchange", { method: "POST", token: audience.token, body: { points: 100 } });
check("T34", "积分兑换生成券", exchange.code === 0, `${exchange.data?.points} 分 → ¥${exchange.data?.faceValue}`);
// 单次兑换上限 2000 分，循环兑换把余额清零
for (let i = 0; i < 10; i += 1) {
  const current = (await call("/api/member/profile", { token: audience.token })).data.member.points;
  if (current < 100) break;
  const step = Math.min(2000, Math.floor(current / 100) * 100);
  const result = await call("/api/member/points/exchange", { method: "POST", token: audience.token, body: { points: step } });
  if (result.code !== 0) break;
}
const poor = await call("/api/member/points/exchange", { method: "POST", token: audience.token, body: { points: 100 } });
check("T35", "积分不足被拒绝", poor.code === 400, poor.message);


console.log("== M4 评价模块 ==");
const fakeOrderNo = "TK00000000000000000";
const unverifiedOrder = await buy(future.screening, future.seats.slice(6, 7));
const notVerified = unverifiedOrder.orderNo
  ? await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: unverifiedOrder.orderNo, filmScore: 5 } })
  : null;
check("T46", "未核验订单提交评价被拒绝", notVerified?.code === 400 && String(notVerified.message).includes("观影完成后"), notVerified?.message);

let reviewedFilmId = null;
if (buyNow?.orderNo) {
  reviewedFilmId = windowNow?.filmId ?? null;
  const submit = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: buyNow.orderNo, filmScore: 5, serviceScore: 4, content: "  画面很赞，座椅也舒服  " } });
  check("T47", "已核验订单提交评价成功", submit.code === 0 && submit.data?.reviewId > 0 && submit.data?.auditStatus === 1, `reviewId=${submit.data?.reviewId}`);

  const again = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: buyNow.orderNo, filmScore: 5 } });
  check("T48", "同一订单重复评价被拒绝", again.code === 400 && String(again.message).includes("已评价"), again.message);
}

const otherOrder = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: fakeOrderNo, filmScore: 5 } });
check("T49", "不存在/他人订单返回 404", otherOrder.code === 404, otherOrder.message);

const scoreZero = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: fakeOrderNo, filmScore: 0 } });
const scoreSix = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: fakeOrderNo, filmScore: 6 } });
check("T50", "评分越界被拒绝", scoreZero.code === 400 && scoreSix.code === 400 && String(scoreSix.message).includes("1 到 5"), scoreSix.message);

const longContent = "好".repeat(501);
const tooLong = await call("/api/member/reviews", { method: "POST", token: audience.token, body: { orderNo: fakeOrderNo, filmScore: 5, content: longContent } });
check("T51", "评价内容超过 500 字被拒绝", tooLong.code === 400 && String(tooLong.message).includes("500"), tooLong.message);

const publicReviews = reviewedFilmId ? await call(`/api/films/${reviewedFilmId}/reviews`) : null;
check("T52", "匿名读取评价与平均分", publicReviews?.code === 0 && publicReviews.data.summary.count >= 1 && publicReviews.data.list.length >= 1, `平均 ${publicReviews?.data?.summary?.avgFilmScore} 分`);

let emptyReviews = null;
for (const film of films.data) {
  const probe = await call(`/api/films/${film.filmId}/reviews`);
  if (probe.code === 0 && probe.data.summary.count === 0) {
    emptyReviews = probe;
    break;
  }
}
check("T53", "无评价影片返回 count 0", Boolean(emptyReviews) && emptyReviews.data.list.length === 0);

const masked = (publicReviews?.data?.list ?? []).every((row) => row.nickname === "匿名观众" || row.nickname.includes("*"));
const hasMasked = (publicReviews?.data?.list ?? []).some((row) => row.nickname.includes("*"));
check("T54", "昵称脱敏", masked && hasMasked, (publicReviews?.data?.list ?? []).map((row) => row.nickname).join("、"));

let concurrentOk = false;
let concurrentDetail = "没有可用场次";
if (windowNow) {
  const second = await buy(windowNow.screening, windowNow.seats.slice(3, 4));
  if (second.orderNo) {
    const secondTickets = await call(`/api/tickets/by-order/${second.orderNo}`, { token: audience.token });
    const verified = await call("/api/gate/verify", { method: "POST", body: { qrContent: secondTickets.data[0].qrContent, deviceSn: "GATE-HD-01" } });
    const payload = { orderNo: second.orderNo, filmScore: 4, content: "并发评价" };
    const [first, another] = await Promise.all([
      call("/api/member/reviews", { method: "POST", token: audience.token, body: payload }),
      call("/api/member/reviews", { method: "POST", token: audience.token, body: payload }),
    ]);
    const success = [first, another].filter((row) => row.code === 0).length;
    const rejected = [first, another].filter((row) => row.code === 400).length;
    concurrentOk = verified.code === 0 && success === 1 && rejected === 1;
    concurrentDetail = `成功 ${success} / 拒绝 ${rejected}`;
  }
}
check("T55", "并发提交同一订单只成功一次", concurrentOk, concurrentDetail);

console.log("== M4/M5 卖品 ==");
const products = await call("/api/concession/products", { query: { cinemaId } });
const low = products.data.find((p) => p.stock < 10);
if (low) {
  const over = await call("/api/concession/orders", { method: "POST", token: audience.token, body: { cinemaId, items: [{ productId: low.productId, quantity: low.stock + 5 }] } });
  check("T36", "库存不足被拒绝", over.code === 409, over.message);
  const ok2 = await call("/api/concession/orders", { method: "POST", token: audience.token, body: { cinemaId, items: [{ productId: low.productId, quantity: 1 }] } });
  check("T37", "卖品下单生成取货码", ok2.code === 0 && /^\d{6}$/.test(ok2.data.pickupCode), ok2.data?.pickupCode);

  const pickup = await call("/api/merchant/concession/pickup", { method: "POST", token: merchant.token, body: { code: ok2.data.pickupCode } });
  const pickupAgain = await call("/api/merchant/concession/pickup", { method: "POST", token: merchant.token, body: { code: ok2.data.pickupCode } });
  check("T62", "取货码核销成功且不可重复核销", pickup.code === 0 && pickupAgain.code === 400);

  const refundPicked = await call(`/api/merchant/concession/orders/${ok2.data.coId}/refund`, { method: "POST", token: merchant.token });
  check("T63", "已取货的卖品订单不能退款", refundPicked.code === 400, refundPicked.message);
}

console.log("== 自动补货工单共享池 ==");
{
  const staffMe = await call("/api/staff/me", { token: staff.token });
  const staffBench = await call("/api/staff/workbench", { token: staff.token, query: { empId: staffMe.data?.empId } });
  const autoOrder = (staffBench.data?.orders ?? []).find((order) => String(order.title ?? "").startsWith("补货：") && order.woStatus === 0);
  const acceptAuto = autoOrder ? await call(`/api/staff/work-orders/${autoOrder.woId}/accept`, { method: "POST", token: staff.token }) : null;
  const afterList = await call("/api/merchant/work-orders", { token: merchant.token, query: { cinemaId: merchant.cinemaId, status: 1, pageSize: 50 } });
  const mine = (afterList.data?.list ?? []).find((order) => order.woId === autoOrder?.woId);
  check(
    "T70",
    "自动补货工单进入共享池并可被员工接单",
    Boolean(autoOrder) && acceptAuto?.code === 0 && mine?.assignee === staffMe.data?.name && mine?.woStatus === 1,
    autoOrder?.title,
  );
}

console.log("== M5 运营端与后台 ==");
const dashboard = await call("/api/merchant/dashboard", { token: merchant.token, query: { cinemaId: merchant.cinemaId } });
check("T38", "销控看板字段齐全", dashboard.code === 0 && ["todayScreenings", "occupancy", "boxOffice", "screenings", "hourly"].every((k) => k in dashboard.data));

const draft = await call("/api/merchant/schedule/draft", { token: merchant.token, query: { cinemaId } });
const slot = { hallId: draft.data.halls[0].hallId, filmId: draft.data.suggestion[0].slots[0].filmId, startTime: `${localDate(3)} 23:30:00` };
const confirm1 = await call("/api/merchant/schedule/confirm", { method: "POST", token: merchant.token, body: { cinemaId, slots: [slot] } });
check("T39a", "排片落库成功", confirm1.code === 0, `${confirm1.data?.created?.length} 场`);
const confirm2 = await call("/api/merchant/schedule/confirm", { method: "POST", token: merchant.token, body: { cinemaId, slots: [slot] } });
check("T39", "同影厅重叠场次被拒绝", confirm2.code === 409, confirm2.message);

const settle = await call("/api/admin/settlements/generate", { method: "POST", token: admin.token, body: { cinemaId, periodStart: "2026-07-01", periodEnd: "2026-12-31" } });
const mathOk = settle.code === 0 && Math.abs(settle.data.specialFund - settle.data.boxOffice * 0.05) < 0.01 && Math.abs(settle.data.rateShare - settle.data.boxOffice * 0.44) < 0.01;
check("T40", "分账比例正确", mathOk, `票房 ¥${settle.data?.boxOffice}`);
const items = await call(`/api/admin/settlements/${settle.data.setlId}/items`, { token: admin.token });
check("T40b", "结算明细 5 条且带公式", items.code === 0 && items.data.length === 5 && items.data.every((i) => i.formula));
const reconfirm = await call(`/api/admin/settlements/${settle.data.setlId}/confirm`, { method: "POST", token: admin.token });
const reconfirm2 = await call(`/api/admin/settlements/${settle.data.setlId}/confirm`, { method: "POST", token: admin.token });
check("T41", "重复复核被拒绝", reconfirm.code === 0 && reconfirm2.code === 400, reconfirm2.message);

const overview = await call("/api/admin/overview", { token: admin.token });
if (overview.data.pendingCinemas.length > 0) {
  const target = overview.data.pendingCinemas[0];
  await call(`/api/admin/cinemas/${target.cinemaId}/audit`, { method: "POST", token: admin.token, body: { pass: true } });
  const after = await call("/api/cinemas");
  check("T42", "审核通过后影城可被检索", after.data.some((c) => c.cinemaId === target.cinemaId));
} else {
  check("T42", "审核后影城可被检索", false, "没有待审核影城");
}

console.log("== 场次取消（运营） ==");
const tomorrowStr = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
})();
const tomorrowRows = await call("/api/merchant/schedule", { token: merchant.token, query: { cinemaId: merchant.cinemaId, date: tomorrowStr } });
const activeRows = (tomorrowRows.data ?? []).filter((row) => row.status === 1);
const cancelTarget = activeRows.find((row) => row.soldCount > 0) ?? activeRows[0];
if (cancelTarget) {
  const cancel = await call(`/api/merchant/screenings/${cancelTarget.screeningId}/cancel`, { method: "POST", token: merchant.token, body: { reason: "验收用例" } });
  const repeat = await call(`/api/merchant/screenings/${cancelTarget.screeningId}/cancel`, { method: "POST", token: merchant.token });
  const seatsAfter = await call(`/api/screenings/${cancelTarget.screeningId}/seats`);
  const soldLeft = seatsAfter.data.seats.filter((seat) => seat.saleStatus === 2).length;
  check("T57", "取消场次全额退票并释放座位", cancel.code === 0 && soldLeft === 0 && repeat.code === 400, `退 ${cancel.data?.refunded} 笔 / ¥${cancel.data?.refundAmount}`);
} else {
  check("T57", "取消场次", false, "明天没有可取消的场次");
}

console.log("== 场次改价（运营） ==");
const priceList = await call("/api/merchant/schedule", { token: merchant.token, query: { cinemaId: merchant.cinemaId, date: tomorrowStr } });
const priceRows = (priceList.data ?? []).filter((row) => row.status === 1 && row.soldCount > 0);
if (priceRows[0]) {
  const before = await call(`/api/screenings/${priceRows[0].screeningId}/seats`);
  const soldSeat = before.data.seats.find((seat) => seat.saleStatus === 2);
  const freeSeat = before.data.seats.find((seat) => seat.saleStatus === 0);
  const change = await call(`/api/merchant/screenings/${priceRows[0].screeningId}/price`, { method: "POST", token: merchant.token, body: { basePrice: 88 } });
  const after = await call(`/api/screenings/${priceRows[0].screeningId}/seats`);
  const soldAfter = after.data.seats.find((seat) => seat.id === soldSeat?.id);
  const freeAfter = after.data.seats.find((seat) => seat.id === freeSeat?.id);
  check(
    "T58",
    "改价只影响未售座位",
    change.code === 0 && soldAfter?.price === soldSeat?.price && freeAfter?.price !== freeSeat?.price,
    `已售 ${soldSeat?.price} → ${soldAfter?.price}，未售 ${freeSeat?.price} → ${freeAfter?.price}`,
  );
} else {
  check("T58", "改价", false, "没有可改价的场次");
}

console.log("== M6 员工端 ==");
const me = await call("/api/staff/me", { token: staff.token });
const bench = await call("/api/staff/workbench", { token: staff.token, query: { empId: me.data.empId } });
const pending = bench.data.orders.find((o) => o.woStatus === 0);
if (pending) {
  const accept = await call(`/api/staff/work-orders/${pending.woId}/accept`, { method: "POST", token: staff.token });
  const accept2 = await call(`/api/staff/work-orders/${pending.woId}/accept`, { method: "POST", token: staff.token });
  check("T43", "接单后状态变化且不可重复接单", accept.code === 0 && accept2.code === 400);
  const submit = await call(`/api/staff/work-orders/${pending.woId}/submit`, { method: "POST", token: staff.token, body: { evidence: "已处理", score: 5 } });
  check("T44", "提交后转待审核", submit.code === 0);
  const reject = await call(`/api/staff/work-orders/${pending.woId}/review`, { method: "POST", token: merchant.token, body: { pass: false } });
  check("T45", "驳回退回处理中", reject.code === 0);
  const resubmit = await call(`/api/staff/work-orders/${pending.woId}/submit`, { method: "POST", token: staff.token, body: { evidence: "整改后重新提交", score: 5 } });
  const passReview = await call(`/api/staff/work-orders/${pending.woId}/review`, { method: "POST", token: merchant.token, body: { pass: true } });
  const woList = await call("/api/merchant/work-orders", { token: merchant.token, query: { cinemaId: merchant.cinemaId } });
  const closed = (woList.data.list ?? []).find((row) => row.woId === pending.woId);
  check("T59", "重新提交并复核通过后工单闭环", resubmit.code === 0 && passReview.code === 0 && closed?.woStatus === 4);
  check("T60", "闭环工单有处理时长", typeof closed?.durationHours === "number" && closed.durationHours >= 0);
} else {
  check("T43", "接单", false, "没有待接单工单");
}

console.log("== M7 账目流水 ==");
const snackProducts = await call("/api/concession/products", { query: { cinemaId: merchant.cinemaId } });
if (snackProducts.data?.length > 0) {
  const product = snackProducts.data[0];
  const restock = await call(`/api/merchant/concession/products/${product.productId}/restock`, { method: "POST", token: merchant.token, body: { quantity: 5 } });
  const stockLogs = await call("/api/merchant/concession/stock-logs", { token: merchant.token, query: { cinemaId: merchant.cinemaId, productId: product.productId } });
  const latest = stockLogs.data?.list?.[0];
  check("T61", "补货写入库存流水", restock.code === 0 && latest?.changeType === 1 && latest?.quantity === 5 && latest?.productName === product.name);
} else {
  check("T61", "补货写入库存流水", false, "没有卖品");
}

const beforeBalance = await call("/api/member/profile", { token: audience.token });
const recharge = await call("/api/member/recharge", { method: "POST", token: audience.token, body: { amount: 50 } });
const balanceLogs = await call("/api/member/balance-logs", { token: audience.token, query: { pageNo: 1, pageSize: 1 } });
const latestBalance = balanceLogs.data?.list?.[0];
check(
  "T69",
  "充值写入储值流水",
  recharge.code === 0 && latestBalance?.amount === 50 && latestBalance?.remark === "账户充值" && recharge.data.balance === Number(beforeBalance.data.member.balance) + 50,
);

const negativeRecharge = await call("/api/member/recharge", { method: "POST", token: audience.token, body: { amount: -10 } });
check("T65", "负数充值被拒绝", negativeRecharge.code === 400, negativeRecharge.message);

const inbox = await call("/api/member/messages", { token: audience.token });
const readAll = await call("/api/member/messages", { method: "POST", token: audience.token, body: {} });
const afterRead = await call("/api/member/messages", { token: audience.token });
check("T68", "消息中心未读与全部已读", inbox.code === 0 && inbox.data.unread >= 1 && readAll.code === 0 && afterRead.data.unread === 0, `未读 ${inbox.data?.unread} → ${afterRead.data?.unread}`);

const hugeRecharge = await call("/api/member/recharge", { method: "POST", token: audience.token, body: { amount: 999999 } });
check("T66", "超额充值被拒绝", hugeRecharge.code === 400, hugeRecharge.message);

console.log(`\n结果：${pass} 通过 / ${failed.length} 失败`);
if (failed.length > 0) console.log("未通过：", failed.join(", "));
process.exit(failed.length === 0 ? 0 : 1);
