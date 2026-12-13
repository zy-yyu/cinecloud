/** 退票与改签的费率规则（05_RULES.md 第 3、4 节） */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** 距离开映的小时数，保留两位 */
export function hoursBefore(startTime: Date, now = new Date()): number {
  const diff = startTime.getTime() - now.getTime();
  return Math.round((diff / 3_600_000) * 100) / 100;
}

export type RefundQuote = {
  allowed: boolean;
  hoursBefore: number;
  feeRate: number;
  refundFee: number;
  refundAmount: number;
  reason: string;
  arrivalDays: string;
};

/** 退票试算：手续费 = 实付 × 费率，四舍五入到分 */
export function quoteRefund(paidAmount: number, startTime: Date, now = new Date()): RefundQuote {
  const h = hoursBefore(startTime, now);

  if (h < 0.5) {
    return {
      allowed: false,
      hoursBefore: h,
      feeRate: 0,
      refundFee: 0,
      refundAmount: 0,
      reason: "距开映不足 30 分钟，不支持退票",
      arrivalDays: "",
    };
  }

  let feeRate = 0;
  if (h >= 12) feeRate = 0;
  else if (h >= 2) feeRate = 0.1;
  else feeRate = 0.6;

  const refundFee = round2(paidAmount * feeRate);
  const refundAmount = round2(paidAmount - refundFee);
  const reason =
    feeRate === 0
      ? `距开映 ${h.toFixed(2)} 小时，免手续费退票`
      : `距开映 ${h.toFixed(2)} 小时，收取 ${(feeRate * 100).toFixed(0)}% 手续费`;

  return {
    allowed: true,
    hoursBefore: h,
    feeRate,
    refundFee,
    refundAmount,
    reason,
    arrivalDays: "1 个工作日",
  };
}

export type ChangeQuote = {
  allowed: boolean;
  hoursBefore: number;
  changeFee: number;
  priceDiff: number;
  payAmount: number;
  refundAmount: number;
  reason: string;
};

/**
 * 改签试算：
 * 改签费：≥12h 免费；2~12h 收原票面 10%（最低 2 元）；<2h 不受理
 * 补差价 = 目标场次价 − 原订单金额（可为负）
 */
export function quoteChange(
  orderAmount: number,
  startTime: Date,
  targetAmount: number,
  now = new Date(),
): ChangeQuote {
  const h = hoursBefore(startTime, now);

  if (h < 2) {
    return {
      allowed: false,
      hoursBefore: h,
      changeFee: 0,
      priceDiff: 0,
      payAmount: 0,
      refundAmount: 0,
      reason: "距开映不足 2 小时，不支持改签",
    };
  }

  const changeFee = h >= 12 ? 0 : round2(Math.max(orderAmount * 0.1, 2));
  const priceDiff = round2(targetAmount - orderAmount);
  const payAmount = round2(changeFee + Math.max(0, priceDiff));
  const refundAmount = round2(Math.max(0, -priceDiff));

  return {
    allowed: true,
    hoursBefore: h,
    changeFee,
    priceDiff,
    payAmount,
    refundAmount,
    reason:
      changeFee === 0
        ? "距开映 12 小时以上，免改签费"
        : `距开映 ${h.toFixed(2)} 小时，收取改签费 ${changeFee.toFixed(2)} 元`,
  };
}

/** 退票单号 / 改签单号：前缀 + yyyyMMdd + 6 位随机数 */
export function serialNo(prefix: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const rand = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  return `${prefix}${date}${rand}`;
}
