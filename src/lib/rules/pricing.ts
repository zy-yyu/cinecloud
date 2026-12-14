/** 定价规则（05_RULES.md 第 2 节） */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const SEAT_COEFFICIENT: Record<number, number> = { 1: 1.0, 2: 1.1, 3: 1.2 };

export const SEAT_TYPE_LABEL: Record<number, string> = { 1: "普通座", 2: "黄金座", 3: "VIP座" };

/** 时段系数：19:00–21:00 开映加价 15% */
export function timeCoefficient(startTime: Date): number {
  const hour = startTime.getHours();
  return hour >= 19 && hour < 21 ? 1.15 : 1.0;
}

/** 单座展示价 = 场次基础价 × 时段系数 × 座位系数 */
export function seatPrice(basePrice: number, seatType: number, startTime: Date): number {
  const coeff = SEAT_COEFFICIENT[seatType] ?? 1.0;
  return round2(basePrice * timeCoefficient(startTime) * coeff);
}

export type QuoteInput = {
  /** 各座位展示价（已含时段系数与座位系数，由 seatPrice() 算好） */
  seatPrices: number[];
  /** 会员折扣率：0.95 / 0.90 / 0.50 / 0 */
  discountRate: number;
  coupon?: { faceValue: number; minAmount: number } | null;
  /** 可用积分（不足则按可用值计算） */
  points: number;
  usePoints: boolean;
};

export type QuoteResult = {
  originalAmount: number;
  seatAmount: number;
  memberDiscount: number;
  couponAmount: number;
  pointsDeduct: number;
  payableAmount: number;
  pointsUsed: number;
};

/**
 * 应付金额计算，顺序不可变：
 * 座位展示价合计（时段系数已在 seatPrice() 生效）→ 会员折扣 → 优惠券 → 积分 → 应付
 */
export function quote(input: QuoteInput): QuoteResult {
  const baseSum = input.seatPrices.reduce((sum, price) => sum + price, 0);
  const seatAmount = round2(baseSum);

  const memberDiscount = round2(seatAmount * (1 - input.discountRate));
  const afterDiscount = round2(seatAmount - memberDiscount);

  let couponAmount = 0;
  if (input.coupon && afterDiscount >= input.coupon.minAmount) {
    couponAmount = round2(Math.min(input.coupon.faceValue, afterDiscount));
  }
  const afterCoupon = round2(afterDiscount - couponAmount);

  let pointsUsed = 0;
  let pointsDeduct = 0;
  if (input.usePoints && input.points > 0) {
    const usable = Math.min(input.points, 2000); // 单笔最多抵扣 20 元
    pointsDeduct = round2(Math.min(usable / 100, 20, afterCoupon));
    pointsUsed = Math.round(pointsDeduct * 100);
  }

  const payableAmount = round2(Math.max(0, afterCoupon - pointsDeduct));

  return {
    originalAmount: round2(baseSum),
    seatAmount,
    memberDiscount,
    couponAmount,
    pointsDeduct,
    pointsUsed,
    payableAmount,
  };
}

/** 消费积分 = 等级积分倍率 × 实付金额，向下取整 */
export function earnedPoints(pointsRatio: number, payableAmount: number): number {
  return Math.floor(pointsRatio * payableAmount);
}

/** 积分兑换：100 积分 = 1 元，单次上限 20 元 */
export function exchangeValue(points: number): { points: number; faceValue: number } {
  const usable = Math.min(points, 2000);
  return { points: usable, faceValue: round2(usable / 100) };
}
