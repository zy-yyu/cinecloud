import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { isDueForReminder, reminderIntervalHours, reminderThresholdHours } from "./reminders";

const now = new Date("2026-12-10T08:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

describe("isDueForReminder", () => {
  it("未超时的待办不催办", () => {
    expect(isDueForReminder({ createdAt: hoursAgo(2), remindedAt: null }, now, 24, 24)).toBe(false);
  });

  it("超时且从未催办过 → 催办", () => {
    expect(isDueForReminder({ createdAt: hoursAgo(30), remindedAt: null }, now, 24, 24)).toBe(true);
  });

  it("刚催办过不久 → 不重复打扰", () => {
    expect(isDueForReminder({ createdAt: hoursAgo(30), remindedAt: hoursAgo(3) }, now, 24, 24)).toBe(false);
  });

  it("距上次催办超过间隔 → 再次催办", () => {
    expect(isDueForReminder({ createdAt: hoursAgo(60), remindedAt: hoursAgo(25) }, now, 24, 24)).toBe(true);
  });

  it("恰好达到阈值即视为超时", () => {
    expect(isDueForReminder({ createdAt: hoursAgo(24), remindedAt: null }, now, 24, 24)).toBe(true);
  });
});

describe("环境变量", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.TASK_REMIND_HOURS;
    delete process.env.TASK_REMIND_INTERVAL_HOURS;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("缺省 24 小时 / 24 小时间隔", () => {
    expect(reminderThresholdHours()).toBe(24);
    expect(reminderIntervalHours()).toBe(24);
  });

  it("非法值回退缺省", () => {
    process.env.TASK_REMIND_HOURS = "abc";
    expect(reminderThresholdHours()).toBe(24);
  });

  it("合法值生效", () => {
    process.env.TASK_REMIND_HOURS = "8";
    process.env.TASK_REMIND_INTERVAL_HOURS = "4";
    expect(reminderThresholdHours()).toBe(8);
    expect(reminderIntervalHours()).toBe(4);
  });
});
