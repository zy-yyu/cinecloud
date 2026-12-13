import { describe, expect, it } from "vitest";
import { collectDictionaryCodes, parseItemLines } from "./dictionary";

describe("parseItemLines", () => {
  it("只写显示名时值等于显示名", () => {
    expect(parseItemLines("事假\n病假")).toEqual([
      { label: "事假", value: "事假", sort: 0 },
      { label: "病假", value: "病假", sort: 1 },
    ]);
  });

  it("支持 显示名|值 形式", () => {
    expect(parseItemLines("事假|personal\n病假|sick")).toEqual([
      { label: "事假", value: "personal", sort: 0 },
      { label: "病假", value: "sick", sort: 1 },
    ]);
  });

  it("忽略空行与首尾空格", () => {
    expect(parseItemLines("  年假  \n\n 调休 | comp ")).toEqual([
      { label: "年假", value: "年假", sort: 0 },
      { label: "调休", value: "comp", sort: 1 },
    ]);
  });

  it("排序号按行序递增", () => {
    const items = parseItemLines("a\nb\nc");
    expect(items.map((item) => item.sort)).toEqual([0, 1, 2]);
  });
});

describe("collectDictionaryCodes", () => {
  it("去重并忽略空值", () => {
    expect(
      collectDictionaryCodes([
        { dictionaryCode: "leave-type" },
        { dictionaryCode: "leave-type" },
        { dictionaryCode: "dept" },
        {},
      ]),
    ).toEqual(["leave-type", "dept"]);
  });
});
