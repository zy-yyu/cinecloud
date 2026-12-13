import { z } from "zod";

export const departmentInputSchema = z.object({
  name: z.string().trim().min(1, "请填写部门名称").max(40, "名称不超过 40 字"),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9-]{1,31}$/, "编码需以小写字母开头，仅含小写字母、数字与短横线，长度 2-32"),
  parentId: z.string().trim().min(1).optional().nullable(),
  sort: z.coerce.number().int().min(0).max(9999).default(0),
});

/** 把扁平部门列表组装成带层级的顺序，便于列表展示 */
export function buildDepartmentTree<T extends { id: string; parentId: string | null }>(
  rows: T[],
): { node: T; depth: number }[] {
  const byParent = new Map<string | null, T[]>();
  for (const row of rows) {
    const key = row.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(row);
    byParent.set(key, list);
  }

  const result: { node: T; depth: number }[] = [];
  const visited = new Set<string>();

  const walk = (parentId: string | null, depth: number) => {
    for (const node of byParent.get(parentId) ?? []) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      result.push({ node, depth });
      walk(node.id, depth + 1);
    }
  };

  walk(null, 0);

  // 父节点缺失的孤儿节点也要显示，否则数据问题会静默隐藏
  for (const row of rows) {
    if (!visited.has(row.id)) result.push({ node: row, depth: 0 });
  }

  return result;
}
