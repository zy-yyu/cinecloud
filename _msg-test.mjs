const BASE = "http://127.0.0.1:3210";
const call = async (path, { method = "GET", token, body } = {}) => {
  const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(token ? { "X-Token": token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return res.json();
};
const audience = await call("/api/auth/login", { method: "POST", body: { account: "audience", password: "Audience@123", userType: 1 } });
const token = audience.data.token;

const before = await call("/api/member/messages", { token });
console.log("初始消息:", before.data.list.length, "| 未读", before.data.unread);

await call("/api/member/recharge", { method: "POST", token, body: { amount: 100 } });
const after = await call("/api/member/messages", { token });
console.log("充值后消息:", after.data.list.length, "| 未读", after.data.unread, "| 最新:", after.data.list[0]?.title);
console.log("内容:", after.data.list[0]?.content);

const readAll = await call("/api/member/messages", { method: "POST", token, body: {} });
const read = await call("/api/member/messages", { token });
console.log("全部已读:", readAll.code, "| 剩余未读", read.data.unread);
