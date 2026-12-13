import { describe, expect, it } from "vitest";
import { finishedText, rejectedText, taskText } from "./index";

describe("通知文案", () => {
  it("待办通知包含节点名与流程名", () => {
    const text = taskText("学生请假", "辅导员审批");
    expect(text.title).toBe("待办：辅导员审批");
    expect(text.body).toContain("学生请假");
  });

  it("办结通知带上流程名", () => {
    expect(finishedText("学生请假").title).toBe("已办结：学生请假");
  });

  it("驳回通知提示可查看流转记录", () => {
    const text = rejectedText("学生请假");
    expect(text.title).toBe("已驳回：学生请假");
    expect(text.body).toContain("流转记录");
  });
});
