import { z } from "zod";
import { APPROVAL_MODES } from "./assignees";

export const NODE_TYPES = ["start", "approval", "end"] as const;

const assigneeSchema = z.object({
  type: z.enum(["user", "role"]),
  value: z.string().min(1),
});

export const conditionSchema = z.object({
  field: z.string().min(1),
  op: z.enum(["eq", "neq", "gt", "lt", "includes"]),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const nodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(NODE_TYPES),
  name: z.string().min(1),
  /** 单处理人（旧写法，保留兼容） */
  assignee: assigneeSchema.optional(),
  /** 多处理人：会签 / 或签 */
  assignees: z.array(assigneeSchema).optional(),
  /** 审批模式：single 单人 / all 会签 / any 或签 */
  approvalMode: z.enum(APPROVAL_MODES).optional(),
});

export const edgeSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  label: z.string().optional(),
  condition: conditionSchema.optional(),
});

export const workflowSchemaSchema = z
  .object({
    nodes: z.array(nodeSchema).min(2),
    edges: z.array(edgeSchema).min(1),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.nodes.map((node) => node.id));

    if (ids.size !== value.nodes.length) {
      ctx.addIssue({ code: "custom", message: "节点 id 不能重复", path: ["nodes"] });
    }

    for (const [index, edge] of value.edges.entries()) {
      if (!ids.has(edge.from)) {
        ctx.addIssue({ code: "custom", message: `第 ${index + 1} 条连线的起点不存在`, path: ["edges"] });
      }
      if (!ids.has(edge.to)) {
        ctx.addIssue({ code: "custom", message: `第 ${index + 1} 条连线的终点不存在`, path: ["edges"] });
      }
    }

    const starts = value.nodes.filter((node) => node.type === "start");
    const ends = value.nodes.filter((node) => node.type === "end");
    if (starts.length !== 1) {
      ctx.addIssue({ code: "custom", message: "必须有且只有一个开始节点", path: ["nodes"] });
    }
    if (ends.length < 1) {
      ctx.addIssue({ code: "custom", message: "至少需要一个结束节点", path: ["nodes"] });
    }

    for (const node of value.nodes) {
      if (node.type !== "approval") continue;

      const assigneeCount = (node.assignee ? 1 : 0) + (node.assignees?.length ?? 0);
      if (assigneeCount === 0) {
        ctx.addIssue({
          code: "custom",
          message: `审批节点「${node.name}」缺少处理人配置`,
          path: ["nodes"],
        });
        continue;
      }

      // 会签至少要有两个人才有意义，一个人开会签等于单人审批，容易配错
      if (node.approvalMode === "all" && assigneeCount < 2) {
        ctx.addIssue({
          code: "custom",
          message: `会签节点「${node.name}」至少需要两个处理人`,
          path: ["nodes"],
        });
      }
    }
  });

export type WorkflowNode = z.infer<typeof nodeSchema>;
export type WorkflowEdge = z.infer<typeof edgeSchema>;
export type WorkflowCondition = z.infer<typeof conditionSchema>;
export type WorkflowSchema = z.infer<typeof workflowSchemaSchema>;

export function evaluateCondition(
  condition: WorkflowCondition | undefined,
  formData: Record<string, unknown> | null | undefined,
): boolean {
  if (!condition) return true;
  const actual = formData?.[condition.field];
  if (actual === undefined || actual === null) return false;

  switch (condition.op) {
    case "eq":
      return String(actual) === String(condition.value);
    case "neq":
      return String(actual) !== String(condition.value);
    case "gt":
      return Number(actual) > Number(condition.value);
    case "lt":
      return Number(actual) < Number(condition.value);
    case "includes":
      return Array.isArray(actual)
        ? actual.map(String).includes(String(condition.value))
        : String(actual).includes(String(condition.value));
    default:
      return false;
  }
}

/**
 * 按连线顺序找出第一个条件成立的下一节点。
 * 没有条件的连线视为默认分支，因此应当放在最后。
 */
export function pickNextNode(
  schema: WorkflowSchema,
  currentNodeId: string,
  formData: Record<string, unknown> | null | undefined,
): WorkflowNode | null {
  const candidates = schema.edges.filter((edge) => edge.from === currentNodeId);
  for (const edge of candidates) {
    if (evaluateCondition(edge.condition, formData)) {
      return schema.nodes.find((node) => node.id === edge.to) ?? null;
    }
  }
  return null;
}

export function findStartNode(schema: WorkflowSchema): WorkflowNode | null {
  return schema.nodes.find((node) => node.type === "start") ?? null;
}
