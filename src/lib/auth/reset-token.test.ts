import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { isTokenUsable, resetMaxPerHour, resetTtlMinutes, withinQuota } from "./reset-token";

const now = new Date("2026-12-09T12:00:00Z");

describe("isTokenUsable", () => {
  it("未过期未使用可用", () => {
    expect(isTokenUsable({ expiresAt: new Date("2026-12-09T12:30:00Z"), usedAt: null }, now)).toBe(true);
  });

  it("用过的不可再用", () => {
    expect(
      isTokenUsable({ expiresAt: new Date("2026-12-09T12:30:00Z"), usedAt: new Date("2026-12-09T11:59:00Z") }, now),
    ).toBe(false);
  });

  it("过期的不可用", () => {
    expect(isTokenUsable({ expiresAt: new Date("2026-12-09T11:59:59Z"), usedAt: null }, now)).toBe(false);
  });

  it("恰好到过期时刻即失效", () => {
    expect(isTokenUsable({ expiresAt: new Date("2026-12-09T12:00:00Z"), usedAt: null }, now)).toBe(false);
  });
});

describe("withinQuota", () => {
  it("未达上限允许申请", () => {
    expect(withinQuota(2, 3)).toBe(true);
  });

  it("达到上限拒绝", () => {
    expect(withinQuota(3, 3)).toBe(false);
  });
});

describe("环境变量", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.PASSWORD_RESET_TTL_MINUTES;
    delete process.env.PASSWORD_RESET_MAX_PER_HOUR;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("缺省 30 分钟 / 每小时 3 次", () => {
    expect(resetTtlMinutes()).toBe(30);
    expect(resetMaxPerHour()).toBe(3);
  });

  it("非法值回退缺省", () => {
    process.env.PASSWORD_RESET_TTL_MINUTES = "0";
    expect(resetTtlMinutes()).toBe(30);
  });
});
