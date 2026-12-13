import { describe, expect, it } from "vitest";
import { localDate } from "./time";

describe("localDate", () => {
  it("凌晨按本地日期算，不会因 UTC 偏移退回前一天", () => {
    // 本地 2026-12-14 00:30；UTC 可能仍是 12-13
    expect(localDate(new Date(2026, 11, 14, 0, 30))).toBe("2026-12-14");
  });

  it("月日补零到两位", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
