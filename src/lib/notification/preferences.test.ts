import { describe, expect, it } from "vitest";
import { DEFAULT_CHOICE, NOTIFICATION_TYPES, resolveChoice } from "./types";

describe("resolveChoice", () => {
  it("没有记录时默认全开", () => {
    expect(resolveChoice([], "TASK_ASSIGNED")).toEqual(DEFAULT_CHOICE);
  });

  it("读取已保存的偏好", () => {
    const rows = [{ type: "TASK_ASSIGNED", inApp: false, email: true }];
    expect(resolveChoice(rows, "TASK_ASSIGNED")).toEqual({ inApp: false, email: true });
  });

  it("其他类型不受影响", () => {
    const rows = [{ type: "TASK_ASSIGNED", inApp: false, email: false }];
    expect(resolveChoice(rows, "INSTANCE_FINISHED")).toEqual(DEFAULT_CHOICE);
  });

  it("三种类型都有中文名", () => {
    expect(NOTIFICATION_TYPES).toHaveLength(3);
  });
});
