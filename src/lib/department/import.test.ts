import { describe, expect, it } from "vitest";
import { orderByHierarchy, parseDepartmentImport, type ImportRow } from "./import";

describe("parseDepartmentImport", () => {
  it("解析基本行与可选列", () => {
    const result = parseDepartmentImport(`
# 注释行
信息工程学院,xxgc
计算机科学系,cs,xxgc,10
教务处,jwc,,5
`);

    expect(result.issues).toHaveLength(0);
    expect(result.rows).toHaveLength(3);
    expect(result.rows[1]).toEqual({ line: 4, name: "计算机科学系", code: "cs", parentCode: "xxgc", sort: 10 });
    expect(result.rows[2].parentCode).toBeNull();
    expect(result.rows[2].sort).toBe(5);
  });

  it("支持中文逗号与制表符", () => {
    const result = parseDepartmentImport("教务处，jwc\n学生处\txsc");
    expect(result.issues).toHaveLength(0);
    expect(result.rows.map((row) => row.code)).toEqual(["jwc", "xsc"]);
  });

  it("编码格式错误会被拦下", () => {
    const result = parseDepartmentImport("财务处,1abc");
    expect(result.rows).toHaveLength(0);
    expect(result.issues[0].message).toContain("编码需以小写字母开头");
  });

  it("文件内重复编码会被拦下并指出首次出现行号", () => {
    const result = parseDepartmentImport("教务处,jwc\n教务二处,jwc");
    expect(result.rows).toHaveLength(1);
    expect(result.issues[0].message).toContain("首次出现在第 1 行");
  });

  it("缺少名称会被拦下", () => {
    const result = parseDepartmentImport(",abc");
    expect(result.issues[0].message).toContain("缺少部门名称");
  });

  it("排序非整数会被拦下", () => {
    const result = parseDepartmentImport("教务处,jwc,,abc");
    expect(result.issues[0].message).toContain("排序需为");
  });
});

describe("orderByHierarchy", () => {
  const rows: ImportRow[] = [
    { line: 3, name: "计算机科学系", code: "cs", parentCode: "xxgc", sort: 0 },
    { line: 2, name: "信息工程学院", code: "xxgc", parentCode: null, sort: 0 },
    { line: 4, name: "教务处", code: "jwc", parentCode: null, sort: 0 },
  ];

  it("父级排到子级之前", () => {
    const { ordered, issues } = orderByHierarchy(rows, new Set());
    expect(issues).toHaveLength(0);
    expect(ordered.map((row) => row.code)).toEqual(["xxgc", "jwc", "cs"]);
  });

  it("父级已存在于数据库时同样可用", () => {
    const { ordered } = orderByHierarchy(rows, new Set(["xxgc"]));
    expect(ordered.map((row) => row.code)).toContain("cs");
  });

  it("父级不存在时报错", () => {
    const { issues } = orderByHierarchy(
      [{ line: 2, name: "子部门", code: "sub", parentCode: "missing", sort: 0 }],
      new Set(),
    );
    expect(issues[0].message).toContain("不存在");
  });

  it("互相引用形成环时报错", () => {
    const { issues } = orderByHierarchy(
      [
        { line: 1, name: "A", code: "aa", parentCode: "bb", sort: 0 },
        { line: 2, name: "B", code: "bb", parentCode: "aa", sort: 0 },
      ],
      new Set(),
    );
    expect(issues.some((issue) => issue.message.includes("形成环"))).toBe(true);
  });
});
