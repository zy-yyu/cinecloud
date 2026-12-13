import type { WorkflowNode } from "./schema";

export type AssigneeLookup = {
  roles: Map<string, string>;
  users: Map<string, string>;
};

/** 把一个审批节点的处理人描述成一句人话 */
export function describeNode(node: WorkflowNode, lookup: AssigneeLookup): string {
  const list = node.assignees ?? (node.assignee ? [node.assignee] : []);
  if (list.length === 0) return "未配置处理人";

  const parts = list.map((assignee) =>
    assignee.type === "role"
      ? `角色：${lookup.roles.get(assignee.value) ?? assignee.value}`
      : (lookup.users.get(assignee.value) ?? assignee.value),
  );

  const mode =
    node.approvalMode === "all" ? "会签" : node.approvalMode === "any" ? "或签" : null;

  const unique = [...new Set(parts)];
  if (!mode || unique.length < 2) return unique.join("、");
  return `${unique.join("、")}（${mode}）`;
}

/** 生成审批链预览：跳过 start/end，只留审批节点 */
export function approvalChain(
  nodes: WorkflowNode[],
  lookup: AssigneeLookup,
): { id: string; name: string; assignee: string }[] {
  return nodes
    .filter((node) => node.type === "approval")
    .map((node) => ({
      id: node.id,
      name: node.name,
      assignee: describeNode(node, lookup),
    }));
}
