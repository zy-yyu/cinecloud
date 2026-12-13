import { describe, expect, it } from "vitest";
import { levelIndexForSpend, LEVEL_THRESHOLDS } from "./member";

describe("会员等级", () => {
  it("0 元是普通卡", () => {
    expect(levelIndexForSpend(0)).toBe(0);
    expect(levelIndexForSpend(999.99)).toBe(0);
  });

  it("按累计消费逐档升级", () => {
    expect(levelIndexForSpend(1000)).toBe(1);
    expect(levelIndexForSpend(2999)).toBe(1);
    expect(levelIndexForSpend(3000)).toBe(2);
    expect(levelIndexForSpend(7999)).toBe(2);
    expect(levelIndexForSpend(8000)).toBe(3);
  });

  it("门槛单调递增", () => {
    for (let i = 1; i < LEVEL_THRESHOLDS.length; i += 1) {
      expect(LEVEL_THRESHOLDS[i]).toBeGreaterThan(LEVEL_THRESHOLDS[i - 1]);
    }
  });
});
