import { describe, expect, it } from "vitest";
import { approvalChain, describeNode, type AssigneeLookup } from "./preview";
import type { WorkflowNode } from "./schema";

const lookup: AssigneeLookup = {
  roles: new Map([
    ["counselor", "辅导员"],
    ["dean", "院系管理员"],
  ]),
  users: new Map([["u1", "张三"]]),
};

function node(partial: Partial<WorkflowNode> & { id: string; name: string }): WorkflowNode {
  return { type: "approval", ...partial } as WorkflowNode;
}

describe("describeNode", () => {
  it("角色处理人显示角色名", () => {
    expect(
      describeNode(node({ id: "a", name: "辅导员审批", assignee: { type: "role", value: "counselor" } }), lookup),
    ).toBe("角色：辅导员");
  });

  it("指定人显示姓名", () => {
    expect(
      describeNode(node({ id: "a", name: "主任审批", assignee: { type: "user", value: "u1" } }), lookup),
    ).toBe("张三");
  });

  it("多个处理人标注会签/或签", () => {
    expect(
      describeNode(
        node({
          id: "a",
          name: "院系审批",
          approvalMode: "all",
          assignees: [
            { type: "role", value: "counselor" },
            { type: "role", value: "dean" },
          ],
        }),
        lookup,
      ),
    ).toBe("角色：辅导员、角色：院系管理员（会签）");
  });

  it("处理人重复时去重", () => {
    expect(
      describeNode(
        node({
          id: "a",
          name: "重复",
          approvalMode: "all",
          assignees: [
            { type: "role", value: "dean" },
            { type: "role", value: "dean" },
          ],
        }),
        lookup,
      ),
    ).toBe("角色：院系管理员");
  });

  it("没有配置处理人时给出提示", () => {
    expect(describeNode(node({ id: "a", name: "空节点" }), lookup)).toBe("未配置处理人");
  });

  it("未知角色回退到编码", () => {
    expect(
      describeNode(node({ id: "a", name: "x", assignee: { type: "role", value: "ghost" } }), lookup),
    ).toBe("角色：ghost");
  });
});

describe("approvalChain", () => {
  it("只保留审批节点并保持顺序", () => {
    const nodes = [
      { id: "s", type: "start", name: "发起" },
      node({ id: "a", name: "辅导员审批", assignee: { type: "role", value: "counselor" } }),
      node({ id: "b", name: "院系复核", assignee: { type: "role", value: "dean" } }),
      { id: "e", type: "end", name: "结束" },
    ] as WorkflowNode[];

    expect(approvalChain(nodes, lookup)).toEqual([
      { id: "a", name: "辅导员审批", assignee: "角色：辅导员" },
      { id: "b", name: "院系复核", assignee: "角色：院系管理员" },
    ]);
  });

  it("没有审批节点时返回空数组", () => {
    expect(approvalChain([{ id: "s", type: "start", name: "发起" }] as WorkflowNode[], lookup)).toEqual([]);
  });
});
