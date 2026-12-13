import { describe, expect, it } from "vitest";
import { checkPasswordStrength } from "./password";

describe("checkPasswordStrength", () => {
  it("通过常见强密码", () => {
    expect(checkPasswordStrength("Cinecloud@2026")).toBeNull();
    expect(checkPasswordStrength("Student@123")).toBeNull();
  });

  it("长度不足", () => {
    expect(checkPasswordStrength("Ab1@")).toContain("至少 8 位");
  });

  it("单一字符类别被拒绝", () => {
    expect(checkPasswordStrength("abcdefgh")).toContain("至少两类");
    expect(checkPasswordStrength("11223344")).toContain("至少两类");
  });

  it("常见弱口令被拒绝", () => {
    expect(checkPasswordStrength("password")).toContain("过于常见");
    expect(checkPasswordStrength("12345678")).toContain("过于常见");
    expect(checkPasswordStrength("P@ssw0rd")).toContain("过于常见");
  });

  it("包含空格被拒绝", () => {
    expect(checkPasswordStrength("abc 12345")).toContain("空格");
  });

  it("包含邮箱前缀被拒绝", () => {
    expect(checkPasswordStrength("zhangsan2026", "zhangsan@demo.edu")).toContain("邮箱账号名");
  });

  it("超长密码被拒绝", () => {
    expect(checkPasswordStrength("A1" + "x".repeat(80))).toContain("最多");
  });
});
