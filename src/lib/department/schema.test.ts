import { describe, expect, it } from "vitest";
import { buildDepartmentTree, departmentInputSchema } from "./schema";

describe("buildDepartmentTree", () => {
  it("按父子关系排序并给出层级", () => {
    const rows = [
      { id: "a", parentId: null, name: "总部" },
      { id: "b", parentId: "a", name: "教务处" },
      { id: "c", parentId: "b", name: "教学科" },
      { id: "d", parentId: null, name: "学院" },
    ];
    const result = buildDepartmentTree(rows);
    expect(result.map((item) => [item.node.id, item.depth])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
      ["d", 0],
    ]);
  });

  it("父节点缺失的孤儿节点也要显示", () => {
    const rows = [{ id: "x", parentId: "missing", name: "孤儿部门" }];
    const result = buildDepartmentTree(rows);
    expect(result).toHaveLength(1);
    expect(result[0].node.id).toBe("x");
  });

  it("数据成环时不会死循环", () => {
    const rows = [
      { id: "a", parentId: "b", name: "A" },
      { id: "b", parentId: "a", name: "B" },
    ];
    const result = buildDepartmentTree(rows);
    expect(result.length).toBeLessThanOrEqual(2);
  });
});

describe("departmentInputSchema", () => {
  it("接受合法输入并规范化编码", () => {
    const parsed = departmentInputSchema.safeParse({ name: "教务处", code: "Academic-Office", sort: "3" });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.code).toBe("academic-office");
    expect(parsed.success && parsed.data.sort).toBe(3);
  });

  it("拒绝以数字开头的编码", () => {
    expect(departmentInputSchema.safeParse({ name: "部门", code: "1abc" }).success).toBe(false);
  });

  it("拒绝空名称", () => {
    expect(departmentInputSchema.safeParse({ name: "   ", code: "abc" }).success).toBe(false);
  });
});
