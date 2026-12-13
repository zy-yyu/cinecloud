import { describe, expect, it } from "vitest";
import { settle } from "./settlement";

describe("分账结算", () => {
  it("专资 5% / 税费 6% / 院线 44% / 固定成本", () => {
    const result = settle(286000);
    expect(result.specialFund).toBe(14300);
    expect(result.tax).toBe(17160);
    expect(result.rateShare).toBe(125840);
    expect(result.fixedCost).toBe(150000);
    expect(result.netAmount).toBe(-21300);
  });

  it("生成 5 条明细并保留公式", () => {
    const result = settle(100000);
    expect(result.items).toHaveLength(5);
    for (const item of result.items) expect(item.formula.length).toBeGreaterThan(0);
    expect(result.items[0].formula).toContain("5%");
  });

  it("净额波动超过 0.1% 时记为补平", () => {
    expect(settle(100000, undefined, 100).reserveApplied).toBe(true);
    expect(settle(100000, undefined, null).reserveApplied).toBe(false);
  });
});
