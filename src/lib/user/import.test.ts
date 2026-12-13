import { describe, expect, it } from "vitest";
import { generatePassword, parseUserImport } from "./import";
import { checkPasswordStrength } from "@/lib/auth/password";

describe("parseUserImport", () => {
  it("解析基本行与可选列", () => {
    const result = parseUserImport(`
# 注释
张三,zhangsan@demo.edu,student
李四,lisi@demo.edu,teacher;dean,cs,Init@2026
`);

    expect(result.issues).toHaveLength(0);
    expect(result.rows[0]).toMatchObject({ name: "张三", email: "zhangsan@demo.edu", roleCodes: ["student"] });
    expect(result.rows[1].roleCodes).toEqual(["teacher", "dean"]);
    expect(result.rows[1].departmentCode).toBe("cs");
    expect(result.rows[1].password).toBe("Init@2026");
  });

  it("邮箱统一转小写", () => {
    const result = parseUserImport("王五,WangWu@Demo.EDU,student");
    expect(result.rows[0].email).toBe("wangwu@demo.edu");
  });

  it("邮箱格式错误被拦下", () => {
    const result = parseUserImport("张三,not-an-email,student");
    expect(result.issues[0].message).toContain("邮箱格式不正确");
  });

  it("缺少角色被拦下", () => {
    const result = parseUserImport("张三,zhangsan@demo.edu,");
    expect(result.issues[0].message).toContain("至少需要一个角色");
  });

  it("同文件内邮箱重复被拦下", () => {
    const result = parseUserImport("张三,a@b.com,student\n李四,a@b.com,student");
    expect(result.issues[0].message).toContain("首次出现在第 1 行");
  });
});

describe("generatePassword", () => {
  it("生成的密码满足强度要求", () => {
    for (let i = 0; i < 20; i += 1) {
      const password = generatePassword();
      expect(password).toHaveLength(12);
      expect(checkPasswordStrength(password)).toBeNull();
    }
  });

  it("每次生成都不同", () => {
    const set = new Set(Array.from({ length: 50 }, () => generatePassword()));
    expect(set.size).toBe(50);
  });
});
