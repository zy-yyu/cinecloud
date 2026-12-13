import { describe, expect, it } from "vitest";
import { escapeCsvCell, toCsv } from "./csv";

describe("escapeCsvCell", () => {
  it("普通文本原样输出", () => {
    expect(escapeCsvCell("张三")).toBe("张三");
  });

  it("含逗号要加引号", () => {
    expect(escapeCsvCell("信息工程学院,计算机系")).toBe('"信息工程学院,计算机系"');
  });

  it("引号要翻倍", () => {
    expect(escapeCsvCell('他说"好"')).toBe('"他说""好"""');
  });

  it("换行要包在引号里", () => {
    expect(escapeCsvCell("第一行\n第二行")).toBe('"第一行\n第二行"');
  });

  it("空值输出空串", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
  });

  it("公式前缀加单引号，避免被 Excel 执行", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+86 138")).toBe("'+86 138");
    expect(escapeCsvCell("@user")).toBe("'@user");
  });

  it("数字不受影响", () => {
    expect(escapeCsvCell(42)).toBe("42");
  });
});

describe("toCsv", () => {
  it("带 BOM 与 CRLF 行尾", () => {
    const csv = toCsv(["姓名", "邮箱"], [["张三", "a@b.com"]]);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("\r\n");
    expect(csv).toContain("张三,a@b.com");
  });

  it("表头也会转义", () => {
    const csv = toCsv(["a,b"], []);
    expect(csv).toContain('"a,b"');
  });
});
