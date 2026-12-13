import { describe, expect, it } from "vitest";
import { nodeApprovalMode, nodeAssignees, shouldWaitForOthers } from "./assignees";
import { workflowSchemaSchema } from "./schema";

describe("nodeAssignees", () => {
  it("旧写法（单个 assignee）可用", () => {
    expect(nodeAssignees({ id: "n1", type: "approval", name: "审批", assignee: { type: "role", value: "teacher" } })).toEqual([
      { type: "role", value: "teacher" },
    ]);
  });

  it("新写法（assignees 数组）可用", () => {
    const list = nodeAssignees({
      id: "n1",
      type: "approval",
      name: "会签",
      assignees: [
        { type: "role", value: "teacher" },
        { type: "user", value: "u1" },
      ],
    });
    expect(list).toHaveLength(2);
  });

  it("两种写法同时存在时合并", () => {
    const list = nodeAssignees({
      id: "n1",
      type: "approval",
      name: "会签",
      assignee: { type: "role", value: "teacher" },
      assignees: [{ type: "user", value: "u1" }],
    });
    expect(list).toHaveLength(2);
  });

  it("没有配置时返回空数组", () => {
    expect(nodeAssignees({ id: "n1", type: "approval", name: "审批" })).toEqual([]);
  });
});

describe("nodeApprovalMode", () => {
  it("缺省为单人", () => {
    expect(nodeApprovalMode({ id: "n1", type: "approval", name: "x" })).toBe("single");
  });

  it("读取配置的模式", () => {
    expect(nodeApprovalMode({ id: "n1", type: "approval", name: "x", approvalMode: "all" })).toBe("all");
  });
});

describe("shouldWaitForOthers", () => {
  it("会签还有其他人未处理时要等待", () => {
    expect(shouldWaitForOthers("all", 2)).toBe(true);
    expect(shouldWaitForOthers("all", 0)).toBe(false);
  });

  it("或签与单人不等待", () => {
    expect(shouldWaitForOthers("any", 3)).toBe(false);
    expect(shouldWaitForOthers("single", 1)).toBe(false);
  });
});

describe("会签的配置校验", () => {
  const base = {
    nodes: [
      { id: "start", type: "start" as const, name: "发起" },
      { id: "n1", type: "approval" as const, name: "会签", approvalMode: "all" as const },
      { id: "end", type: "end" as const, name: "结束" },
    ],
    edges: [
      { from: "start", to: "n1" },
      { from: "n1", to: "end" },
    ],
  };

  it("会签只有一个人时判定为配置错误", () => {
    const result = workflowSchemaSchema.safeParse({
      ...base,
      nodes: base.nodes.map((n) =>
        n.id === "n1" ? { ...n, assignees: [{ type: "role" as const, value: "teacher" }] } : n,
      ),
    });
    expect(result.success).toBe(false);
    expect(result.success === false && result.error.issues[0].message).toContain("至少需要两个处理人");
  });

  it("会签有两个人时通过校验", () => {
    const result = workflowSchemaSchema.safeParse({
      ...base,
      nodes: base.nodes.map((n) =>
        n.id === "n1"
          ? {
              ...n,
              assignees: [
                { type: "role" as const, value: "teacher" },
                { type: "role" as const, value: "dean" },
              ],
            }
          : n,
      ),
    });
    expect(result.success).toBe(true);
  });

  it("审批节点没有处理人时报错", () => {
    const result = workflowSchemaSchema.safeParse(base);
    expect(result.success).toBe(false);
    expect(result.success === false && result.error.issues[0].message).toContain("缺少处理人");
  });
});
