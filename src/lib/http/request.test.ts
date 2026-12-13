import { describe, expect, it } from "vitest";
import { normalizeIp } from "./request";

describe("normalizeIp", () => {
  it("去掉 IPv4 映射前缀", () => {
    expect(normalizeIp("::ffff:127.0.0.1")).toBe("127.0.0.1");
    expect(normalizeIp("::ffff:203.0.113.9")).toBe("203.0.113.9");
  });

  it("普通 IPv4 原样返回", () => {
    expect(normalizeIp("203.0.113.9")).toBe("203.0.113.9");
  });

  it("IPv6 原样返回", () => {
    expect(normalizeIp("2001:db8::1")).toBe("2001:db8::1");
  });

  it("空值返回 null", () => {
    expect(normalizeIp(null)).toBeNull();
    expect(normalizeIp("")).toBeNull();
    expect(normalizeIp("   ")).toBeNull();
  });

  it("去空格", () => {
    expect(normalizeIp(" 10.0.0.1 ")).toBe("10.0.0.1");
  });
});
