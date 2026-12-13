/** 部门树的通用操作 */

export type TreeNode = { id: string; parentId: string | null };

/**
 * 收集某个节点及其全部下级节点的 id（含自身）。
 * 广度优先 + 去重，避免脏数据里的环导致死循环。
 */
export function collectSubtree(nodes: TreeNode[], rootId: string): string[] {
  const childrenOf = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const list = childrenOf.get(node.parentId) ?? [];
    list.push(node.id);
    childrenOf.set(node.parentId, list);
  }

  const seen = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (seen.has(current)) continue;
    seen.add(current);
    queue.push(...(childrenOf.get(current) ?? []));
  }

  return [...seen];
}
