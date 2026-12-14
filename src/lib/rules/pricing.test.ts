import { describe, expect, it } from "vitest";
import { earnedPoints, exchangeValue, quote, seatPrice, timeCoefficient } from "./pricing";

const evening = new Date("2026-12-20T19:30:00");
const matinee = new Date("2026-12-20T14:00:00");

describe("定价系数", () => {
  it("19:00–21:00 加价 15%，其余时段不加价", () => {
    expect(timeCoefficient(evening)).toBe(1.15);
    expect(timeCoefficient(matinee)).toBe(1);
  });

  it("座位系数：普通 1.0 / 黄金 1.1 / VIP 1.2", () => {
    expect(seatPrice(50, 1, matinee)).toBe(50);
    expect(seatPrice(50, 2, matinee)).toBe(55);
    expect(seatPrice(50, 3, matinee)).toBe(60);
    expect(seatPrice(50, 2, evening)).toBe(63.25);
  });
});

describe("应付金额顺序", () => {
  it("座位原价 → 时段 → 会员折扣 → 券 → 积分", () => {
    const result = quote({
      seatPrices: [50, 55],
      discountRate: 0.9,
      coupon: { faceValue: 20, minAmount: 80 },
      points: 3000,
      usePoints: true,
    });

    expect(result.originalAmount).toBe(105);
    expect(result.seatAmount).toBe(105);
    expect(result.memberDiscount).toBe(10.5);
    expect(result.couponAmount).toBe(20);
    expect(result.pointsDeduct).toBe(20);
    expect(result.payableAmount).toBe(54.5);
    expect(result.pointsUsed).toBe(2000);
  });

  it("晚间场次不再重复乘时段系数：seatAmount 等于展示价合计", () => {
    // 19:30 场：basePrice 45 的普通座展示价 = 45 × 1.15 = 51.75，VIP 座 = 45 × 1.15 × 1.2 = 62.1
    const prices = [seatPrice(45, 1, evening), seatPrice(45, 3, evening)];
    expect(prices).toEqual([51.75, 62.1]);
    const result = quote({ seatPrices: prices, discountRate: 1, points: 0, usePoints: false });
    expect(result.seatAmount).toBe(113.85);
    expect(result.payableAmount).toBe(113.85);
  });

  it("券不满足门槛时不抵扣", () => {
    const result = quote({ seatPrices: [30], discountRate: 1, coupon: { faceValue: 20, minAmount: 80 }, points: 0, usePoints: false });
    expect(result.couponAmount).toBe(0);
    expect(result.payableAmount).toBe(30);
  });

  it("券与积分合计不超过应付，最低为 0", () => {
    const result = quote({ seatPrices: [30], discountRate: 0, coupon: { faceValue: 100, minAmount: 0 }, points: 9000, usePoints: true });
    expect(result.payableAmount).toBe(0);
  });
});

describe("积分", () => {
  it("按等级倍率向下取整", () => {
    expect(earnedPoints(1.5, 66.8)).toBe(100);
    expect(earnedPoints(1, 0.99)).toBe(0);
  });

  it("兑换 100 积分 = 1 元，单次上限 20 元", () => {
    expect(exchangeValue(500)).toEqual({ points: 500, faceValue: 5 });
    expect(exchangeValue(9000)).toEqual({ points: 2000, faceValue: 20 });
  });
});
