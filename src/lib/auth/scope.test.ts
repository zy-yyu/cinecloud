import { describe, expect, it } from "vitest";
import { describeScope, resolveScopeLevel } from "./scope";
import type { SessionUser } from "./session";

function sessionWith(roles: { dataScope: string }[], departmentId: string | null = "d1"): SessionUser {
  return {
    sessionId: "s1",
    tenant: { id: "t1", code: "demo", name: "演示" },
    user: { id: "u1", name: "张三", email: "a@b.c", departmentId },
    roles: roles.map((role, index) => ({
      code: `r${index}`,
      name: `角色${index}`,
      dataScope: role.dataScope as SessionUser["roles"][number]["dataScope"],
    })),
    permissions: [],
  };
}

describe("resolveScopeLevel", () => {
  it("没有角色时最小权限", () => {
    expect(resolveScopeLevel([])).toBe("SELF");
  });

  it("单角色直接返回其范围", () => {
    expect(resolveScopeLevel([{ dataScope: "DEPARTMENT" }])).toBe("DEPARTMENT");
  });

  it("多角色取最大范围", () => {
    expect(resolveScopeLevel([{ dataScope: "SELF" }, { dataScope: "ALL" }])).toBe("ALL");
    expect(
      resolveScopeLevel([{ dataScope: "DEPARTMENT" }, { dataScope: "DEPARTMENT_AND_CHILDREN" }]),
    ).toBe("DEPARTMENT_AND_CHILDREN");
  });

  it("忽略无法识别的范围值", () => {
    expect(resolveScopeLevel([{ dataScope: "UNKNOWN" }, { dataScope: "SELF" }])).toBe("SELF");
  });
});

describe("describeScope", () => {
  it("全部范围直接显示", () => {
    expect(describeScope(sessionWith([{ dataScope: "ALL" }]))).toBe("全部");
  });

  it("仅本人直接显示", () => {
    expect(describeScope(sessionWith([{ dataScope: "SELF" }]))).toBe("仅本人");
  });

  it("部门范围但未分配部门时提示按本人处理", () => {
    expect(describeScope(sessionWith([{ dataScope: "DEPARTMENT" }], null))).toContain("未分配部门");
  });

  it("部门范围且有部门时正常显示", () => {
    expect(describeScope(sessionWith([{ dataScope: "DEPARTMENT" }], "d1"))).toBe("本部门");
  });
});
