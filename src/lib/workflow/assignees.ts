import type { WorkflowNode } from "./schema";

export const APPROVAL_MODES = ["single", "all", "any"] as const;
export type ApprovalMode = (typeof APPROVAL_MODES)[number];

export const APPROVAL_MODE_LABEL: Record<ApprovalMode, string> = {
  single: "单人审批",
  all: "会签（全部通过）",
  any: "或签（一人通过）",
};

type Assignee = { type: "user" | "role"; value: string };

/**
 * 取节点的全部处理人配置。
 * 兼容两种写法：旧的单个 assignee，以及新的 assignees 数组。
 */
export function nodeAssignees(node: WorkflowNode): Assignee[] {
  const list: Assignee[] = [];
  if (node.assignee) list.push(node.assignee);
  for (const item of node.assignees ?? []) list.push(item);
  return list;
}

/** 审批模式，缺省为单人 */
export function nodeApprovalMode(node: WorkflowNode): ApprovalMode {
  return node.approvalMode ?? "single";
}

/** 会签是否还需要等待其他人 */
export function shouldWaitForOthers(mode: ApprovalMode, pendingOthers: number): boolean {
  if (mode === "all") return pendingOthers > 0;
  return false;
}
