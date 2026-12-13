import { describe, expect, it } from "vitest";
import { SERVICE_CODE_RE, serviceItemInputSchema } from "./schema";

const base = {
  code: "repair",
  name: "物业报修",
  formCode: "repair-form",
  workflowCode: "repair-flow",
  sort: 0,
  status: "ACTIVE" as const,
};

describe("SERVICE_CODE_RE", () => {
  it("接受合法编码", () => {
    expect(SERVICE_CODE_RE.test("leave")).toBe(true);
    expect(SERVICE_CODE_RE.test("certificate-2")).toBe(true);
  });

  it("拒绝非法编码", () => {
    expect(SERVICE_CODE_RE.test("Leave")).toBe(false);
    expect(SERVICE_CODE_RE.test("2leave")).toBe(false);
    expect(SERVICE_CODE_RE.test("le")).toBe(false);
    expect(SERVICE_CODE_RE.test("leave_2")).toBe(false);
  });
});

describe("serviceItemInputSchema", () => {
  it("接受完整输入", () => {
    const result = serviceItemInputSchema.safeParse(base);
    expect(result.success).toBe(true);
  });

  it("名称必填", () => {
    const result = serviceItemInputSchema.safeParse({ ...base, name: "  " });
    expect(result.success).toBe(false);
  });

  it("必须选择表单与流程", () => {
    expect(serviceItemInputSchema.safeParse({ ...base, formCode: "" }).success).toBe(false);
    expect(serviceItemInputSchema.safeParse({ ...base, workflowCode: "" }).success).toBe(false);
  });

  it("排序必须是非负整数", () => {
    expect(serviceItemInputSchema.safeParse({ ...base, sort: -1 }).success).toBe(false);
    expect(serviceItemInputSchema.safeParse({ ...base, sort: 1.5 }).success).toBe(false);
    expect(serviceItemInputSchema.safeParse({ ...base, sort: 10 }).success).toBe(true);
  });

  it("状态只接受两个值", () => {
    expect(serviceItemInputSchema.safeParse({ ...base, status: "DELETED" }).success).toBe(false);
  });

  it("可选字段留空时不报错", () => {
    const result = serviceItemInputSchema.safeParse({ ...base, category: "", description: "" });
    expect(result.success).toBe(true);
  });
});
