import { describe, expect, it } from "vitest";
import { buildProgressAnswer, detectProgressIntent } from "./progress";

describe("detectProgressIntent", () => {
  it("识别「我的申请到哪了」", () => {
    expect(detectProgressIntent("我的申请到哪了")).toBe(true);
    expect(detectProgressIntent("我的申请进度")).toBe(true);
  });

  it("识别审批时长类问题", () => {
    expect(detectProgressIntent("审批一般要多久")).toBe(true);
  });

  it("普通政策问题不算进度问题", () => {
    expect(detectProgressIntent("在读证明怎么开")).toBe(false);
    expect(detectProgressIntent("助学金需要什么材料")).toBe(false);
  });

  it("空问题不算", () => {
    expect(detectProgressIntent("")).toBe(false);
  });
});

describe("buildProgressAnswer", () => {
  const base = new Date("2026-12-09T02:00:00Z");

  it("没有申请时引导去办事大厅", () => {
    expect(buildProgressAnswer([])).toContain("还没有提交过申请");
  });

  it("审批中显示当前节点", () => {
    const answer = buildProgressAnswer([
      { title: "请假申请", status: "RUNNING", startedAt: base, currentNodeName: "辅导员审批" },
    ]);
    expect(answer).toContain("请假申请");
    expect(answer).toContain("审批中");
    expect(answer).toContain("当前在「辅导员审批」");
  });

  it("已办结显示状态", () => {
    const answer = buildProgressAnswer([
      { title: "在读证明", status: "APPROVED", startedAt: base },
    ]);
    expect(answer).toContain("已通过");
  });

  it("统计在审批中的条数", () => {
    const answer = buildProgressAnswer([
      { title: "A", status: "RUNNING", startedAt: base },
      { title: "B", status: "RUNNING", startedAt: base },
      { title: "C", status: "APPROVED", startedAt: base },
    ]);
    expect(answer).toContain("2 条在审批中");
  });

  it("末尾引导到我的申请", () => {
    const answer = buildProgressAnswer([{ title: "A", status: "RUNNING", startedAt: base }]);
    expect(answer).toContain("我的申请");
  });
});
