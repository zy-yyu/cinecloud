import { describe, expect, it } from "vitest";
import { approvalRate, formatHours, slowestNode } from "./analytics";

describe("approvalRate", () => {
  it("没有办结记录时返回 null", () => {
    expect(approvalRate({ approved: 0, rejected: 0 })).toBeNull();
  });

  it("全通过为 100", () => {
    expect(approvalRate({ approved: 5, rejected: 0 })).toBe(100);
  });

  it("部分驳回按比例", () => {
    expect(approvalRate({ approved: 7, rejected: 3 })).toBe(70);
  });

  it("保留一位小数", () => {
    expect(approvalRate({ approved: 2, rejected: 1 })).toBe(66.7);
  });
});

describe("formatHours", () => {
  it("空值显示占位符", () => {
    expect(formatHours(null)).toBe("—");
  });

  it("不足一小时显示分钟", () => {
    expect(formatHours(0.5)).toBe("30 分钟");
  });

  it("不足两天显示小时", () => {
    expect(formatHours(5.25)).toBe("5.3 小时");
  });

  it("超过两天显示天", () => {
    expect(formatHours(72)).toBe("3.0 天");
  });
});

describe("slowestNode", () => {
  it("没有数据返回 null", () => {
    expect(slowestNode([])).toBeNull();
  });

  it("返回平均时长最大的节点", () => {
    const nodes = [
      { nodeName: "辅导员审批", avgHours: 3, count: 10 },
      { nodeName: "院系审批", avgHours: 12, count: 8 },
      { nodeName: "教务处备案", avgHours: 5, count: 2 },
    ];
    expect(slowestNode(nodes)?.nodeName).toBe("院系审批");
  });

  it("跳过没有样本的节点", () => {
    const nodes = [
      { nodeName: "空节点", avgHours: 99, count: 0 },
      { nodeName: "正常节点", avgHours: 2, count: 1 },
    ];
    expect(slowestNode(nodes)?.nodeName).toBe("正常节点");
  });
});
