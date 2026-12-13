/** 排片与场次冲突判定（05_RULES.md 第 9 节） */

export type Slot = { hallId: number; start: Date; end: Date };

/** 同一影厅时间区间重叠即冲突 */
export function conflicts(a: Slot, b: Slot): boolean {
  return a.hallId === b.hallId && a.start < b.end && a.end > b.start;
}

export function hasConflict(target: Slot, existing: Slot[]): boolean {
  return existing.some((slot) => conflicts(target, slot));
}
