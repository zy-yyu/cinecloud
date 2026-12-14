import { describe, expect, it } from "vitest";
import { conflicts, hasConflict } from "./schedule";

const slot = (hallId: number, start: string, end: string) => ({
  hallId,
  start: new Date(start),
  end: new Date(end),
});

describe("排片冲突", () => {
  it("同影厅时间重叠即冲突", () => {
    const a = slot(1, "2026-12-14T19:00:00", "2026-12-14T21:00:00");
    const b = slot(1, "2026-12-14T20:30:00", "2026-12-14T22:00:00");
    expect(conflicts(a, b)).toBe(true);
  });

  it("同影厅首尾相接不算冲突", () => {
    const a = slot(1, "2026-12-14T19:00:00", "2026-12-14T21:00:00");
    const b = slot(1, "2026-12-14T21:00:00", "2026-12-14T23:00:00");
    expect(conflicts(a, b)).toBe(false);
  });

  it("不同影厅同一时段不冲突", () => {
    expect(conflicts(slot(1, "2026-12-14T19:00:00", "2026-12-14T21:00:00"), slot(2, "2026-12-14T19:00:00", "2026-12-14T21:00:00"))).toBe(false);
  });

  it("列表中任一冲突即整体冲突", () => {
    const existing = [slot(1, "2026-12-14T10:00:00", "2026-12-14T12:00:00"), slot(1, "2026-12-14T19:00:00", "2026-12-14T21:00:00")];
    expect(hasConflict(slot(1, "2026-12-14T20:00:00", "2026-12-14T22:00:00"), existing)).toBe(true);
    expect(hasConflict(slot(1, "2026-12-14T13:00:00", "2026-12-14T15:00:00"), existing)).toBe(false);
  });
});
