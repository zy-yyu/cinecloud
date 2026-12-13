/** 分账结算（05_RULES.md 第 6 节） */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type SettlementRates = {
  specialFundRate: number;
  taxRate: number;
  cinemaShareRate: number;
  fixedCost: number;
};

export const DEFAULT_RATES: SettlementRates = {
  specialFundRate: 0.05,
  taxRate: 0.06,
  cinemaShareRate: 0.44,
  fixedCost: 150000,
};

export type SettlementResult = {
  boxOffice: number;
  specialFund: number;
  tax: number;
  rateShare: number;
  fixedCost: number;
  netAmount: number;
  /** 差额补平：|净额 − 上月净额| / B > 0.1% 记为调用储备金 */
  reserveApplied: boolean;
  items: { itemName: string; formula: string; amount: number }[];
};

/** 输入：周期内「已支付且未退款」订单金额之和 */
export function settle(
  boxOffice: number,
  rates: SettlementRates = DEFAULT_RATES,
  lastMonthNet: number | null = null,
): SettlementResult {
  const specialFund = round2(boxOffice * rates.specialFundRate);
  const tax = round2(boxOffice * rates.taxRate);
  const rateShare = round2(boxOffice * rates.cinemaShareRate);
  const fixedCost = round2(rates.fixedCost);
  const netAmount = round2(boxOffice - specialFund - tax - rateShare - fixedCost);

  let reserveApplied = false;
  if (lastMonthNet !== null && boxOffice > 0) {
    reserveApplied = Math.abs(netAmount - lastMonthNet) / boxOffice > 0.001;
  }

  const pct = (rate: number) => `${(rate * 100).toFixed(0)}%`;
  const items = [
    { itemName: "电影专项资金", formula: `票房 ${boxOffice.toFixed(2)} × ${pct(rates.specialFundRate)}`, amount: specialFund },
    { itemName: "税费及附加", formula: `票房 ${boxOffice.toFixed(2)} × ${pct(rates.taxRate)}`, amount: tax },
    { itemName: "院线分账", formula: `票房 ${boxOffice.toFixed(2)} × ${pct(rates.cinemaShareRate)}`, amount: rateShare },
    { itemName: "固定运营成本", formula: `参数表 fixed.cost.default = ${rates.fixedCost.toFixed(2)}`, amount: fixedCost },
    {
      itemName: "影院净额",
      formula: `票房 − 专资 − 税费 − 院线分账 − 固定成本`,
      amount: netAmount,
    },
  ];

  return { boxOffice, specialFund, tax, rateShare, fixedCost, netAmount, reserveApplied, items };
}
