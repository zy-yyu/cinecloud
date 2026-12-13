import { describe, expect, it } from "vitest";
import { acceptAttribute, acceptLabel, kindOfMime, matchesAccept } from "./accept";

describe("kindOfMime", () => {
  it("识别常见类型", () => {
    expect(kindOfMime("image/png")).toBe("image");
    expect(kindOfMime("application/pdf")).toBe("pdf");
    expect(kindOfMime("application/msword")).toBe("office");
    expect(kindOfMime("application/zip")).toBe("archive");
  });

  it("未知类型返回 null", () => {
    expect(kindOfMime("text/plain")).toBeNull();
  });
});

describe("matchesAccept", () => {
  it("未配置时一律通过", () => {
    expect(matchesAccept("text/plain")).toBe(true);
    expect(matchesAccept("text/plain", [])).toBe(true);
  });

  it("只允许 PDF 时图片被拒", () => {
    expect(matchesAccept("application/pdf", ["pdf"])).toBe(true);
    expect(matchesAccept("image/png", ["pdf"])).toBe(false);
  });

  it("允许多组时都通过", () => {
    expect(matchesAccept("image/png", ["image", "pdf"])).toBe(true);
    expect(matchesAccept("application/pdf", ["image", "pdf"])).toBe(true);
    expect(matchesAccept("application/zip", ["image", "pdf"])).toBe(false);
  });

  it("未知类型即使配置了也拒绝", () => {
    expect(matchesAccept("text/plain", ["pdf"])).toBe(false);
  });
});

describe("acceptAttribute", () => {
  it("生成 input accept 属性", () => {
    expect(acceptAttribute(["image"])).toBe("image/*");
    expect(acceptAttribute(["pdf", "image"])).toBe("application/pdf,image/*");
  });

  it("未配置返回 undefined", () => {
    expect(acceptAttribute([])).toBeUndefined();
    expect(acceptAttribute()).toBeUndefined();
  });
});

describe("acceptLabel", () => {
  it("生成中文说明", () => {
    expect(acceptLabel(["pdf", "image"])).toBe("PDF、图片");
    expect(acceptLabel([])).toBeNull();
  });
});
