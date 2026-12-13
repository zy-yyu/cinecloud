import { describe, expect, it } from "vitest";
import { USER_EMAIL_RE, userInputSchema, validatePassword } from "./schema";

const base = {
  name: "王老师",
  email: "wang@demo.edu",
  password: "Demo@1234",
  roleCodes: ["approver"],
  status: "ACTIVE" as const,
};

describe("USER_EMAIL_RE", () => {
  it("接受常见邮箱", () => {
    expect(USER_EMAIL_RE.test("a@b.cn")).toBe(true);
    expect(USER_EMAIL_RE.test("first.last@sub.demo.edu")).toBe(true);
  });

  it("拒绝无 @ 或含空格的输入", () => {
    expect(USER_EMAIL_RE.test("abc")).toBe(false);
    expect(USER_EMAIL_RE.test("a b@c.cn")).toBe(false);
    expect(USER_EMAIL_RE.test("a@b")).toBe(false);
  });
});

describe("userInputSchema", () => {
  it("接受完整输入", () => {
    expect(userInputSchema.safeParse(base).success).toBe(true);
  });

  it("姓名必填", () => {
    expect(userInputSchema.safeParse({ ...base, name: "   " }).success).toBe(false);
  });

  it("邮箱统一转小写", () => {
    const parsed = userInputSchema.parse({ ...base, email: "Wang@Demo.EDU" });
    expect(parsed.email).toBe("wang@demo.edu");
  });

  it("至少选择一个角色", () => {
    expect(userInputSchema.safeParse({ ...base, roleCodes: [] }).success).toBe(false);
  });

  it("状态只接受两个值", () => {
    expect(userInputSchema.safeParse({ ...base, status: "PENDING" }).success).toBe(false);
  });
});

describe("validatePassword", () => {
  it("新建时密码必填", () => {
    expect(validatePassword(undefined, true)).toBe("请设置初始密码");
  });

  it("编辑时允许留空", () => {
    expect(validatePassword(undefined, false)).toBeNull();
    expect(validatePassword("", false)).toBeNull();
  });

  it("校验长度边界", () => {
    expect(validatePassword("Ab1@xyz", false)).toBe("密码至少 8 位");
    expect(validatePassword("Abcd1234", false)).toBeNull();
    expect(validatePassword("Abc1" + "x".repeat(70), false)).toBe("密码最多 72 位");
  });

  it("拒绝纯数字与常见弱口令", () => {
    expect(validatePassword("11223344", false)).toContain("至少两类");
    expect(validatePassword("12345678", false)).toContain("过于常见");
    expect(validatePassword("password", false)).toContain("过于常见");
  });

  it("拒绝包含邮箱账号名的密码", () => {
    expect(validatePassword("zhangsan2026", false, "zhangsan@demo.edu")).toContain("邮箱账号名");
  });
});
