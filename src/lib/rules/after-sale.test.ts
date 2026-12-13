import { describe, expect, it } from "vitest";
import { hoursBefore, quoteChange, quoteRefund, serialNo } from "./after-sale";

const start = new Date("2026-12-20T20:00:00");
const at = (hoursAhead: number) => new Date(start.getTime() - hoursAhead * 3_600_000);

describe("退票费率", () => {
  it("≥12 小时免手续费", () => {
    const result = quoteRefund(100, start, at(15));
    expect(result.allowed).toBe(true);
    expect(result.feeRate).toBe(0);
    expect(result.refundFee).toBe(0);
    expect(result.refundAmount).toBe(100);
  });

  it("2–12 小时收 10%", () => {
    const result = quoteRefund(100, start, at(5));
    expect(result.feeRate).toBe(0.1);
    expect(result.refundFee).toBe(10);
    expect(result.refundAmount).toBe(90);
  });

  it("0.5–2 小时收 60%", () => {
    const result = quoteRefund(100, start, at(1));
    expect(result.feeRate).toBe(0.6);
    expect(result.refundFee).toBe(60);
    expect(result.refundAmount).toBe(40);
  });

  it("不足 30 分钟不受理", () => {
    const result = quoteRefund(100, start, at(0.2));
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("不足 30 分钟");
  });
});

describe("改签", () => {
  it("≥12 小时免改签费，只补差价", () => {
    const result = quoteChange(100, start, 120, at(15));
    expect(result.changeFee).toBe(0);
    expect(result.priceDiff).toBe(20);
    expect(result.payAmount).toBe(20);
  });

  it("2–12 小时收 10%，最低 2 元", () => {
    expect(quoteChange(100, start, 100, at(5)).changeFee).toBe(10);
    expect(quoteChange(10, start, 10, at(5)).changeFee).toBe(2);
  });

  it("降价时退还差价", () => {
    const result = quoteChange(100, start, 60, at(5));
    expect(result.payAmount).toBe(10);
    expect(result.refundAmount).toBe(40);
  });

  it("不足 2 小时不受理", () => {
    expect(quoteChange(100, start, 100, at(1)).allowed).toBe(false);
  });
});

describe("工具", () => {
  it("小时数保留两位", () => {
    expect(hoursBefore(start, at(15))).toBe(15);
  });

  it("退票单号格式", () => {
    expect(serialNo("TP", new Date("2026-12-14T10:00:00"))).toMatch(/^TP20261214\d{6}$/);
  });
});
