/** 列表分页的公共参数：页大小统一，页码解析要容忍各种输入 */
export const PAGE_SIZE = 20;

/**
 * 解析页码。
 *
 * 之前四个列表页各写一份 `Math.max(1, Number(x) || 1)`，
 * 小数会原样传给数据库：`?page=1.9` 跳过 18 条，9 条数据直接显示成空列表。
 */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw ?? "1");
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.floor(page);
}
