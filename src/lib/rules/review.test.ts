import { describe, expect, it } from "vitest";
import { averageScore, isValidScore, maskNickname, normalizeContent, REVIEW_CONTENT_MAX } from "./review";

describe("评分范围", () => {
  it("1–5 的整数合法", () => {
    for (const score of [1, 2, 3, 4, 5]) expect(isValidScore(score)).toBe(true);
  });

  it("越界、小数、非数字不合法", () => {
    for (const score of [0, 6, -1, 4.5, "5", null, undefined, NaN]) expect(isValidScore(score)).toBe(false);
  });
});

describe("评价内容", () => {
  it("去掉首尾空白", () => {
    expect(normalizeContent("  画面很赞  ")).toBe("画面很赞");
  });

  it("纯空白视为未填写", () => {
    expect(normalizeContent("   ")).toBeNull();
    expect(normalizeContent(null)).toBeNull();
  });

  it("长度上限为 500", () => {
    expect(REVIEW_CONTENT_MAX).toBe(500);
    expect(normalizeContent("好".repeat(500))?.length).toBe(500);
  });
});

describe("昵称脱敏", () => {
  it("保留首字符，其余打星", () => {
    expect(maskNickname("张三")).toBe("张*");
    expect(maskNickname("张三丰")).toBe("张**");
  });

  it("单字昵称保持不变", () => {
    expect(maskNickname("张")).toBe("张");
  });

  it("空昵称显示匿名观众", () => {
    expect(maskNickname("")).toBe("匿名观众");
    expect(maskNickname(null)).toBe("匿名观众");
  });
});

describe("平均分", () => {
  it("保留一位小数", () => {
    expect(averageScore(23, 5)).toBe(4.6);
    expect(averageScore(0, 0)).toBe(0);
  });
});
