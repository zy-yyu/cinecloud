import { createHash, randomUUID } from "node:crypto";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** 票号 = "T" + 订单号 + 两位序号（01、02…） */
export function ticketNoOf(orderNo: string, index: number): string {
  return `T${orderNo}${String(index + 1).padStart(2, "0")}`;
}

/** 32 位 UUID（去连字符） */
export function qrUuid(): string {
  return randomUUID().replace(/-/g, "");
}

/** MD5(memberId|orderNo|screeningId|毫秒时间戳) */
export function md5Check(memberId: number, orderNo: string, screeningId: number, at = Date.now()): string {
  return createHash("md5").update(`${memberId}|${orderNo}|${screeningId}|${at}`).digest("hex");
}

/** 二维码内容 = 票号 + "|" + 校验串 */
export function qrContent(ticketNo: string, md5: string): string {
  return `${ticketNo}|${md5}`;
}

/** 有效期：开映前 15 分钟 到 散场后 10 分钟 */
export function validWindow(startTime: Date, endTime: Date): { validFrom: Date; validTo: Date } {
  return {
    validFrom: new Date(startTime.getTime() - 15 * 60_000),
    validTo: new Date(endTime.getTime() + 10 * 60_000),
  };
}

/** 订单号：TK + yyyyMMddHHmmss + 5 位随机数 */
export function orderNo(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const rand = String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  return `TK${stamp}${rand}`;
}

/** 取货码：6 位数字 */
export function pickupCode(): string {
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
}

export { round2 };
