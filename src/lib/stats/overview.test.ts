import { describe, expect, it } from "vitest";
import { averageApprovalHours, buildDailySeries, formatDuration, growthRate, summarizeDaily, topN } from "./overview";

describe("summarizeDaily", () => {
  const now = new Date("2026-12-09T10:00:00Z");

  it("补齐没有数据的日期", () => {
    const points = summarizeDaily([], 3, now);
    expect(points).toHaveLength(3);
    expect(points.every((point) => point.count === 0)).toBe(true);
    expect(points[2].date).toBe("2026-12-09");
  });

  it("同一天的事件累加", () => {
    const points = summarizeDaily(
      [new Date("2026-12-08T01:00:00Z"), new Date("2026-12-08T09:00:00Z"), new Date("2026-12-09T02:00:00Z")],
      3,
      now,
    );
    expect(points[1].count).toBe(2);
    expect(points[2].count).toBe(1);
  });

  it("窗口之外的日期被忽略", () => {
    const points = summarizeDaily([new Date("2026-01-01T00:00:00Z")], 3, now);
    expect(points.reduce((sum, point) => sum + point.count, 0)).toBe(0);
  });
});

describe("averageApprovalHours", () => {
  it("没有完成的待办时返回 null", () => {
    expect(averageApprovalHours([{ createdAt: new Date(), completedAt: null }])).toBeNull();
  });

  it("按已完成待办计算平均时长", () => {
    const base = new Date("2026-12-01T00:00:00Z");
    const value = averageApprovalHours([
      { createdAt: base, completedAt: new Date(base.getTime() + 2 * 3_600_000) },
      { createdAt: base, completedAt: new Date(base.getTime() + 4 * 3_600_000) },
    ]);
    expect(value).toBe(3);
  });
});

describe("topN", () => {
  it("按数量降序，数量相同按名称升序", () => {
    const entries = new Map([
      ["乙", 2],
      ["甲", 2],
      ["丙", 5],
    ]);
    // 名称相同时按拼音升序：甲(jia) 在 乙(yi) 之前
    expect(topN(entries, 2)).toEqual([
      { name: "丙", count: 5 },
      { name: "甲", count: 2 },
    ]);
  });
});

describe("growthRate", () => {
  it("上期为 0 时无法计算", () => {
    expect(growthRate(5, 0)).toBeNull();
  });

  it("正常计算环比", () => {
    expect(growthRate(15, 10)).toBe(50);
    expect(growthRate(5, 10)).toBe(-50);
  });
});

describe("formatDuration", () => {
  it("没有数据时显示占位符", () => {
    expect(formatDuration(null)).toBe("—");
  });

  it("不足一分钟单独提示，不显示 0.0 小时", () => {
    expect(formatDuration(0.002)).toBe("不到 1 分钟");
  });

  it("不足一小时按分钟显示", () => {
    expect(formatDuration(0.5)).toBe("30 分钟");
  });

  it("一天以上按天显示", () => {
    expect(formatDuration(72)).toBe("3.0 天");
  });
});
describe("buildDailySeries", () => {
  const now = new Date("2026-12-09T10:00:00Z");

  it("补齐没有数据的日期", () => {
    const points = buildDailySeries([], 3, now);
    expect(points.map((point) => point.count)).toEqual([0, 0, 0]);
  });

  it("把聚合结果放到对应日期", () => {
    const points = buildDailySeries(
      [
        { day: new Date("2026-12-08T00:00:00Z"), count: 5 },
        { day: new Date("2026-12-09T00:00:00Z"), count: 2 },
      ],
      3,
      now,
    );
    expect(points.map((point) => point.count)).toEqual([0, 5, 2]);
  });

  it("同一天多行会累加", () => {
    const points = buildDailySeries(
      [
        { day: new Date("2026-12-09T02:00:00Z"), count: 1 },
        { day: new Date("2026-12-09T09:00:00Z"), count: 4 },
      ],
      1,
      now,
    );
    expect(points[0].count).toBe(5);
  });
});