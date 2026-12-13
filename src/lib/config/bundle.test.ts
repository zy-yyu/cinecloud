import { describe, expect, it } from "vitest";
import { configBundleSchema, orderDepartments, validateReferences, type ConfigBundle } from "./bundle";

const base: ConfigBundle = {
  version: 1,
  exportedAt: new Date().toISOString(),
  tenant: { code: "demo", name: "演示大学" },
  departments: [
    { code: "cs", name: "计算机系", parentCode: "xxgc", sort: 10 },
    { code: "xxgc", name: "信息学院", parentCode: null, sort: 0 },
  ],
  roles: [
    { code: "approver", name: "审批人", description: null, dataScope: "DEPARTMENT", permissions: ["workflow"] },
  ],
  forms: [{ code: "leave", name: "请假", description: null, schema: { fields: [] } }],
  workflows: [
    { code: "leave-approval", name: "请假审批", description: null, status: "PUBLISHED", schema: { nodes: [], edges: [] } },
  ],
  serviceItems: [
    {
      code: "leave",
      name: "学生请假",
      description: null,
      category: "教学",
      formCode: "leave",
      workflowCode: "leave-approval",
      sort: 0,
      status: "ACTIVE",
    },
  ],
};

describe("configBundleSchema", () => {
  it("接受合法配置包", () => {
    expect(configBundleSchema.safeParse(base).success).toBe(true);
  });

  it("拒绝未知版本", () => {
    expect(configBundleSchema.safeParse({ ...base, version: 2 }).success).toBe(false);
  });

  it("拒绝非法数据范围", () => {
    const bad = { ...base, roles: [{ ...base.roles[0], dataScope: "EVERYTHING" }] };
    expect(configBundleSchema.safeParse(bad).success).toBe(false);
  });
});

describe("validateReferences", () => {
  const empty = { formCodes: new Set<string>(), workflowCodes: new Set<string>() };

  it("引用齐全时无问题", () => {
    expect(validateReferences(base, empty)).toEqual([]);
  });

  it("事项引用不存在的表单会报错", () => {
    const bad = { ...base, serviceItems: [{ ...base.serviceItems[0], formCode: "missing" }] };
    expect(validateReferences(bad, empty).join()).toContain("不存在的表单");
  });

  it("可以引用目标租户里已存在的表单", () => {
    const bad = { ...base, serviceItems: [{ ...base.serviceItems[0], formCode: "existing" }] };
    const issues = validateReferences(bad, { formCodes: new Set(["existing"]), workflowCodes: new Set() });
    expect(issues.join()).not.toContain("不存在的表单");
  });

  it("部门上级不在包内会报错", () => {
    const bad = { ...base, departments: [{ ...base.departments[0], parentCode: "nope" }, base.departments[1]] };
    expect(validateReferences(bad, empty).join()).toContain("不在配置包里");
  });
});

describe("orderDepartments", () => {
  it("父级排在子级前面", () => {
    const ordered = orderDepartments(base);
    expect(ordered.map((item) => item.code)).toEqual(["xxgc", "cs"]);
  });

  it("没有父级的保持不变", () => {
    const flat = {
      ...base,
      departments: [
        { code: "a", name: "A", parentCode: null, sort: 0 },
        { code: "b", name: "B", parentCode: null, sort: 0 },
      ],
    };
    expect(orderDepartments(flat).map((item) => item.code)).toEqual(["a", "b"]);
  });
});
