import { describe, expect, it } from "vitest";
import { md5Check, orderNo, pickupCode, qrContent, qrUuid, ticketNoOf, validWindow } from "./ticket";

describe("电子票", () => {
  it("票号 = T + 订单号 + 两位序号", () => {
    expect(ticketNoOf("TK20261214000000001", 0)).toBe("TTK2026121400000000101");
    expect(ticketNoOf("TK20261214000000001", 11)).toBe("TTK2026121400000000112");
  });

  it("取货码为 6 位数字", () => {
    for (let i = 0; i < 50; i += 1) expect(pickupCode()).toMatch(/^\d{6}$/);
  });

  it("校验串为 32 位 MD5，二维码内容为 票号|校验串", () => {
    const check = md5Check(1, "TK20261214000000001", 10, 1765000000000);
    expect(check).toMatch(/^[0-9a-f]{32}$/);
    expect(qrContent("TTK01", check)).toBe(`TTK01|${check}`);
  });

  it("二维码 UUID 为 32 位十六进制", () => {
    for (let i = 0; i < 10; i += 1) expect(qrUuid()).toMatch(/^[0-9a-f]{32}$/);
  });

  it("订单号 = TK + 14 位时间 + 5 位随机数", () => {
    const value = orderNo(new Date("2026-12-14T19:05:09"));
    expect(value).toMatch(/^TK20261214190509\d{5}$/);
    expect(value).toHaveLength(2 + 14 + 5);
  });

  it("有效期为开映前 15 分钟到散场后 10 分钟", () => {
    const start = new Date("2026-12-14T19:00:00");
    const end = new Date("2026-12-14T21:00:00");
    const { validFrom, validTo } = validWindow(start, end);
    expect(validFrom.getTime()).toBe(start.getTime() - 15 * 60_000);
    expect(validTo.getTime()).toBe(end.getTime() + 10 * 60_000);
  });
});
