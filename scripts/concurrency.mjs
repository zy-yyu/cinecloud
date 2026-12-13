// 并发锁座压测：200 个请求抢 50 个座位，验证条件更新与影响行数判定
// 用法：node scripts/concurrency.mjs [baseUrl]
const BASE = process.argv[2] ?? "http://127.0.0.1:3210";

const call = async (path, { method = "GET", token, body, query } = {}) => {
  const url = new URL(path, BASE);
  if (query) for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { "X-Token": token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
};

const login = await call("/api/auth/login", { method: "POST", body: { account: "audience", password: "Audience@123", userType: 1 } });
if (login.code !== 0) throw new Error("登录失败：" + login.message);
const token = login.data.token;

const cinemas = await call("/api/cinemas");
const cinemaId = cinemas.data[0].cinemaId;
const films = await call("/api/films", { query: { cinemaId } });

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

let target = null;
for (const film of films.data) {
  const list = await call("/api/screenings", { query: { filmId: film.filmId, date: today } });
  for (const item of list.data ?? []) {
    const map = await call(`/api/screenings/${item.screeningId}/seats`);
    const free = map.data.seats.filter((seat) => seat.saleStatus === 0);
    if (free.length >= 50) {
      target = { screeningId: item.screeningId, seats: free.slice(0, 50) };
      break;
    }
  }
  if (target) break;
}

if (!target) {
  console.log("没有余座 ≥50 的场次，先重新灌数据：pnpm db:seed");
  process.exit(1);
}

console.log(`目标场次 ${target.screeningId}，可用座位 ${target.seats.length}`);

// 200 个并发请求：每个请求抢 1 个随机座位（同一批 50 个座位）
const requests = Array.from({ length: 200 }, (_, index) => {
  const seat = target.seats[index % target.seats.length];
  return call("/api/seats/lock", { method: "POST", token, body: { screeningId: target.screeningId, seatIds: [seat.id] } });
});

const results = await Promise.all(requests);
const success = results.filter((item) => item.code === 0);
const conflict = results.filter((item) => item.code === 409);
const other = results.filter((item) => item.code !== 0 && item.code !== 409);

const map = await call(`/api/screenings/${target.screeningId}/seats`);
const locked = map.data.seats.filter((seat) => seat.saleStatus === 1).length;
const targetLocked = map.data.seats.filter((seat) => target.seats.some((s) => s.id === seat.id) && seat.saleStatus === 1).length;

const checks = [
  ["成功锁座数不超过座位数", success.length <= target.seats.length, `${success.length} / ${target.seats.length}`],
  ["失败请求全部是 409", other.length === 0, `其它错误 ${other.length}`],
  ["成功与冲突数之和等于请求数", success.length + conflict.length === 200, `${success.length} + ${conflict.length}`],
  ["被锁座位数与成功数一致", targetLocked === success.length, `锁定 ${targetLocked} / 成功 ${success.length}`],
  ["没有座位重复锁定", locked <= target.seats.length, `全场锁定 ${locked}`],
];

let failed = 0;
for (const [name, ok, detail] of checks) {
  console.log(`  ${ok ? "✓" : "✗"} ${name} — ${detail}`);
  if (!ok) failed += 1;
}

console.log(`\n结果：${checks.length - failed} 通过 / ${failed} 失败`);
process.exit(failed === 0 ? 0 : 1);
