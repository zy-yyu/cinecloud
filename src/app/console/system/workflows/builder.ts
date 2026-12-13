import type { WorkflowEdge, WorkflowNode } from "@/lib/workflow/schema";

export type NodeDraft = {
  id: string;
  type: "start" | "approval" | "end";
  name: string;
  /** 审批模式：单人 / 会签 / 或签 */
  mode: "single" | "all" | "any";
  /** 处理人列表 */
  assignees: { type: "role" | "user"; value: string }[];
};

export type EdgeDraft = {
  key: string;
  from: string;
  to: string;
  useCondition: boolean;
  field: string;
  op: "eq" | "neq" | "gt" | "lt" | "includes";
  value: string;
};

const OPS: EdgeDraft["op"][] = ["eq", "neq", "gt", "lt", "includes"];

/** 把字符串按运算符转成合适的字面量，避免数字被当成字符串比较 */
export function coerceValue(op: EdgeDraft["op"], raw: string): string | number | boolean {
  const text = raw.trim();
  if (op === "gt" || op === "lt") {
    const num = Number(text);
    return Number.isNaN(num) ? text : num;
  }
  if (text === "true") return true;
  if (text === "false") return false;
  return text;
}

/** 编辑器草稿 → 流程定义 JSON（保持与 lib/workflow/schema 一致的形状） */
export function toWorkflowSchema(nodes: NodeDraft[], edges: EdgeDraft[]) {
  const mappedNodes: WorkflowNode[] = nodes.map((node) => {
    if (node.type === "approval") {
      const assignees = node.assignees
        .filter((item) => item.value.trim())
        .map((item) => ({ type: item.type, value: item.value.trim() }));

      return {
        id: node.id,
        type: "approval",
        name: node.name.trim(),
        approvalMode: node.mode,
        assignees,
        // 单人审批同时写 assignee，兼容只读 assignee 的旧消费方
        ...(node.mode === "single" && assignees[0] ? { assignee: assignees[0] } : {}),
      };
    }
    return { id: node.id, type: node.type, name: node.name.trim() };
  });

  const mappedEdges: WorkflowEdge[] = edges.map((edge) => ({
    from: edge.from,
    to: edge.to,
    ...(edge.useCondition
      ? {
          condition: {
            field: edge.field.trim(),
            op: edge.op,
            value: coerceValue(edge.op, edge.value),
          },
        }
      : {}),
  }));

  return { nodes: mappedNodes, edges: mappedEdges };
}

/** 流程定义的 JSON → 编辑器草稿 */
export function fromWorkflowSchema(schema: {
  nodes?: Partial<WorkflowNode>[];
  edges?: Partial<WorkflowEdge>[];
}): { nodes: NodeDraft[]; edges: EdgeDraft[] } {
  const nodes: NodeDraft[] = (schema.nodes ?? []).map((node, index) => {
    const list = [...(node.assignee ? [node.assignee] : []), ...(node.assignees ?? [])];
    return {
      id: node.id ?? `n${index}`,
      type: (node.type as NodeDraft["type"]) ?? "approval",
      name: node.name ?? "",
      mode: (node.approvalMode as NodeDraft["mode"]) ?? "single",
      assignees:
        list.length > 0
          ? list.map((item) => ({ type: item.type, value: item.value }))
          : [{ type: "role" as const, value: "" }],
    };
  });

  const edges: EdgeDraft[] = (schema.edges ?? []).map((edge, index) => ({
    key: `e${index}`,
    from: edge.from ?? "",
    to: edge.to ?? "",
    useCondition: Boolean(edge.condition),
    field: edge.condition?.field ?? "",
    op: (edge.condition?.op as EdgeDraft["op"]) ?? "eq",
    value: edge.condition ? String(edge.condition.value) : "",
  }));

  return { nodes, edges };
}

export function nextNodeId(nodes: NodeDraft[], type: "approval" | "end"): string {
  const prefix = type === "end" ? "end" : "n";
  const used = new Set(nodes.map((node) => node.id));
  let index = 1;
  while (used.has(`${prefix}${index}`)) index += 1;
  return `${prefix}${index}`;
}

export const CONDITION_OPS = OPS;
