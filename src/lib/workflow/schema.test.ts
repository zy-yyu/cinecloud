import { describe, expect, it } from "vitest";
import { evaluateCondition, pickNextNode, workflowSchemaSchema, type WorkflowSchema } from "./schema";

const schema: WorkflowSchema = {
  nodes: [
    { id: "start", type: "start", name: "发起" },
    { id: "counselor", type: "approval", name: "辅导员审批", assignee: { type: "role", value: "approver" } },
    { id: "college", type: "approval", name: "院系复核", assignee: { type: "role", value: "tenant_admin" } },
    { id: "end", type: "end", name: "结束" },
  ],
  edges: [
    { from: "start", to: "counselor" },
    { from: "counselor", to: "college", condition: { field: "type", op: "eq", value: "sick" } },
    { from: "counselor", to: "end" },
    { from: "college", to: "end" },
  ],
};

describe("pickNextNode", () => {
  it("病假走院系复核", () => {
    const next = pickNextNode(schema, "counselor", { type: "sick" });
    expect(next?.id).toBe("college");
  });

  it("事假命中默认分支直接结束", () => {
    const next = pickNextNode(schema, "counselor", { type: "personal" });
    expect(next?.id).toBe("end");
  });

  it("缺少对应连线时返回 null", () => {
    expect(pickNextNode(schema, "end", {})).toBeNull();
  });
});

describe("evaluateCondition", () => {
  it("无条件视为通过", () => {
    expect(evaluateCondition(undefined, {})).toBe(true);
  });

  it("eq 比较按字符串归一", () => {
    expect(evaluateCondition({ field: "days", op: "eq", value: "3" }, { days: 3 })).toBe(true);
  });

  it("gt/lt 按数值比较", () => {
    expect(evaluateCondition({ field: "days", op: "gt", value: 3 }, { days: 5 })).toBe(true);
    expect(evaluateCondition({ field: "days", op: "lt", value: 3 }, { days: 5 })).toBe(false);
  });

  it("includes 支持数组与字符串", () => {
    expect(evaluateCondition({ field: "tags", op: "includes", value: "a" }, { tags: ["a", "b"] })).toBe(true);
    expect(evaluateCondition({ field: "title", op: "includes", value: "请假" }, { title: "学生请假申请" })).toBe(true);
  });

  it("字段缺失时判定为不通过", () => {
    expect(evaluateCondition({ field: "type", op: "eq", value: "sick" }, {})).toBe(false);
  });
});

describe("workflowSchemaSchema", () => {
  it("合法定义通过校验", () => {
    expect(workflowSchemaSchema.safeParse(schema).success).toBe(true);
  });

  it("审批节点缺少处理人时报错", () => {
    const invalid = {
      ...schema,
      nodes: schema.nodes.map((node) => (node.id === "college" ? { ...node, assignee: undefined } : node)),
    };
    const result = workflowSchemaSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("连线指向不存在的节点时报错", () => {
    const invalid = { ...schema, edges: [...schema.edges, { from: "start", to: "ghost" }] };
    expect(workflowSchemaSchema.safeParse(invalid).success).toBe(false);
  });

  it("缺少开始节点时报错", () => {
    const invalid = { ...schema, nodes: schema.nodes.filter((node) => node.type !== "start") };
    expect(workflowSchemaSchema.safeParse(invalid).success).toBe(false);
  });
});
