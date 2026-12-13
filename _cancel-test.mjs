const BASE = "http://127.0.0.1:3210";
const call = async (path, { method = "GET", token, body } = {}) => {
  const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(token ? { "X-Token": token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, ...(await res.json()) };
};
const login = await call("/api/auth/login", { method: "POST", body: { account: "merchant", password: "Merchant@123", userType: 2 } });
const token = login.data.token;
const cinemaId = login.data.cinemaId;

const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
const rows = await call("/api/merchant/schedule", { token, query: {} });
const list = await (await fetch(`${BASE}/api/merchant/schedule?cinemaId=${cinemaId}&date=${date}`, { headers: { "X-Token": token } })).json();
const target = (list.data ?? []).find((row) => row.soldCount > 0) ?? (list.data ?? [])[0];
if (!target) { console.log("明天没有场次"); process.exit(0); }
console.log("目标场次:", target.screeningId, target.title, target.startTime, "已售", target.soldCount);

const seatsBefore = await (await fetch(`${BASE}/api/screenings/${target.screeningId}/seats`)).json();
const soldBefore = seatsBefore.data.seats.filter((s) => s.saleStatus === 2).length;

const cancel = await call(`/api/merchant/screenings/${target.screeningId}/cancel`, { method: "POST", token, body: { reason: "设备检修" } });
console.log("取消:", cancel.code, JSON.stringify(cancel.data ?? cancel.message));

const seatsAfter = await (await fetch(`${BASE}/api/screenings/${target.screeningId}/seats`)).json();
const soldAfter = seatsAfter.data.seats.filter((s) => s.saleStatus === 2).length;
console.log(`已售座位: ${soldBefore} → ${soldAfter}`);

const again = await call(`/api/merchant/screenings/${target.screeningId}/cancel`, { method: "POST", token });
console.log("重复取消:", again.code, again.message);

const audience = await call("/api/auth/login", { method: "POST", body: { account: "audience", password: "Audience@123", userType: 1 } });
const forbidden = await call(`/api/merchant/screenings/${target.screeningId}/cancel`, { method: "POST", token: audience.data.token });
console.log("观众尝试取消:", forbidden.code);
void rows;
