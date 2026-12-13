import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { ipMaxAttempts, ipWindowMinutes, isIpLimited } from "./ip-limit";

describe("isIpLimited", () => {
  it("未达阈值不限流", () => {
    expect(isIpLimited(19, 20)).toBe(false);
  });

  it("达到阈值即限流", () => {
    expect(isIpLimited(20, 20)).toBe(true);
    expect(isIpLimited(25, 20)).toBe(true);
  });

  it("零值不误伤", () => {
    expect(isIpLimited(100, 0)).toBe(false);
  });
});

describe("环境变量解析", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.LOGIN_IP_MAX_ATTEMPTS;
    delete process.env.LOGIN_IP_WINDOW_MINUTES;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("缺省值为 20 次 / 15 分钟", () => {
    expect(ipMaxAttempts()).toBe(20);
    expect(ipWindowMinutes()).toBe(15);
  });

  it("非法值回退到缺省", () => {
    process.env.LOGIN_IP_MAX_ATTEMPTS = "abc";
    process.env.LOGIN_IP_WINDOW_MINUTES = "-5";
    expect(ipMaxAttempts()).toBe(20);
    expect(ipWindowMinutes()).toBe(15);
  });

  it("合法值生效", () => {
    process.env.LOGIN_IP_MAX_ATTEMPTS = "5";
    process.env.LOGIN_IP_WINDOW_MINUTES = "30";
    expect(ipMaxAttempts()).toBe(5);
    expect(ipWindowMinutes()).toBe(30);
  });
});
