import { describe, expect, it } from "vitest";
import { coerceValue, fromWorkflowSchema, nextNodeId, toWorkflowSchema, type EdgeDraft, type NodeDraft } from "./builder";

const nodes: NodeDraft[] = [
  { id: "start", type: "start", name: "发起", mode: "single", assignees: [] },
  { id: "n1", type: "approval", name: "辅导员审批", mode: "single", assignees: [{ type: "role", value: "teacher" }] },
  { id: "end1", type: "end", name: "结束", mode: "single", assignees: [] },
];

const edges: EdgeDraft[] = [
  { key: "e0", from: "start", to: "n1", useCondition: false, field: "", op: "eq", value: "" },
  { key: "e1", from: "n1", to: "end1", useCondition: false, field: "", op: "eq", value: "" },
];

describe("toWorkflowSchema", () => {
  it("只给审批节点带处理人", () => {
    const schema = toWorkflowSchema(nodes, edges);
    expect(schema.nodes[0]).not.toHaveProperty("assignees");
    expect(schema.nodes[1].assignees).toEqual([{ type: "role", value: "teacher" }]);
    expect(schema.nodes[2]).not.toHaveProperty("assignees");
  });

  it("会签节点保留模式与多个处理人", () => {
    const countersign: NodeDraft[] = [
      { id: "start", type: "start", name: "发起", mode: "single", assignees: [] },
      {
        id: "n1",
        type: "approval",
        name: "会签",
        mode: "all",
        assignees: [
          { type: "role", value: "teacher" },
          { type: "role", value: "dean" },
        ],
      },
      { id: "end1", type: "end", name: "结束", mode: "single", assignees: [] },
    ];

    const schema = toWorkflowSchema(countersign, edges);
    expect(schema.nodes[1].approvalMode).toBe("all");
    expect(schema.nodes[1].assignees).toHaveLength(2);
    // 会签不应写单个 assignee
    expect(schema.nodes[1]).not.toHaveProperty("assignee");
  });

  it("未勾选条件时不生成 condition", () => {
    const schema = toWorkflowSchema(nodes, edges);
    expect(schema.edges[0]).not.toHaveProperty("condition");
  });

  it("勾选条件时生成 condition", () => {
    const withCondition = edges.map((edge, index) =>
      index === 1 ? { ...edge, useCondition: true, field: "type", op: "eq" as const, value: "sick" } : edge,
    );
    const schema = toWorkflowSchema(nodes, withCondition);
    expect(schema.edges[1].condition).toEqual({ field: "type", op: "eq", value: "sick" });
  });

  it("裁剪节点名称首尾空格", () => {
    const spaced = nodes.map((node) => ({ ...node, name: "  审批  " }));
    expect(toWorkflowSchema(spaced, edges).nodes[1].name).toBe("审批");
  });
});

describe("coerceValue", () => {
  it("大小比较转成数字", () => {
    expect(coerceValue("gt", "3")).toBe(3);
    expect(coerceValue("lt", "10")).toBe(10);
  });

  it("无法转数字时保留字符串", () => {
    expect(coerceValue("gt", "abc")).toBe("abc");
  });

  it("布尔字面量转成布尔", () => {
    expect(coerceValue("eq", "true")).toBe(true);
    expect(coerceValue("eq", "false")).toBe(false);
  });

  it("其余按字符串处理", () => {
    expect(coerceValue("eq", "sick")).toBe("sick");
  });
});

describe("fromWorkflowSchema", () => {
  it("与 toWorkflowSchema 往返一致", () => {
    const schema = toWorkflowSchema(nodes, edges);
    const draft = fromWorkflowSchema(schema);
    expect(draft.nodes.map((node) => node.id)).toEqual(["start", "n1", "end1"]);
    expect(draft.nodes[1].assignees[0].value).toBe("teacher");
    expect(draft.edges).toHaveLength(2);
  });

  it("条件值被转回字符串以便编辑", () => {
    const draft = fromWorkflowSchema({
      nodes: [
        { id: "s", type: "start", name: "发起" },
        { id: "e", type: "end", name: "结束" },
      ],
      edges: [{ from: "s", to: "e", condition: { field: "days", op: "gt", value: 3 } }],
    });
    expect(draft.edges[0].value).toBe("3");
    expect(draft.edges[0].useCondition).toBe(true);
  });
});

describe("nextNodeId", () => {
  it("跳过已占用的编号", () => {
    expect(nextNodeId(nodes, "approval")).toBe("n2");
  });

  it("结束节点使用 end 前缀", () => {
    expect(nextNodeId(nodes, "end")).toBe("end2");
  });
});
