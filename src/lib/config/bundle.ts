import { z } from "zod";

/**
 * 配置包：把一个租户的「组织 + 权限 + 表单 + 流程 + 事项」打包成一份 JSON。
 *
 * 刻意不包含：
 * - 用户（含个人信息，且各环境的账号体系不同）
 * - 业务数据（申请、待办、附件）
 * 也就是说它迁移的是「怎么搭起来的」，不是「跑出来的东西」。
 */
export const CONFIG_BUNDLE_VERSION = 1;

const codeSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .describe("机器可读标识");

export const configBundleSchema = z.object({
  version: z.literal(CONFIG_BUNDLE_VERSION),
  exportedAt: z.string(),
  tenant: z.object({ code: z.string(), name: z.string() }),
  departments: z.array(
    z.object({
      code: codeSchema,
      name: z.string().min(1).max(60),
      parentCode: z.string().nullable(),
      sort: z.number().int().min(0).max(9999),
    }),
  ),
  roles: z.array(
    z.object({
      code: codeSchema,
      name: z.string().min(1).max(60),
      description: z.string().nullable(),
      dataScope: z.enum(["ALL", "DEPARTMENT", "DEPARTMENT_AND_CHILDREN", "SELF"]),
      permissions: z.array(z.string()),
    }),
  ),
  forms: z.array(
    z.object({
      code: codeSchema,
      name: z.string().min(1).max(60),
      description: z.string().nullable(),
      schema: z.unknown(),
    }),
  ),
  workflows: z.array(
    z.object({
      code: codeSchema,
      name: z.string().min(1).max(60),
      description: z.string().nullable(),
      status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
      schema: z.unknown(),
    }),
  ),
  serviceItems: z.array(
    z.object({
      code: codeSchema,
      name: z.string().min(1).max(60),
      description: z.string().nullable(),
      category: z.string().nullable(),
      formCode: z.string(),
      workflowCode: z.string(),
      sort: z.number().int().min(0).max(9999),
      status: z.enum(["ACTIVE", "INACTIVE"]),
    }),
  ),
});

export type ConfigBundle = z.infer<typeof configBundleSchema>;

/** 导入前的一致性检查：引用必须指向包内或已有的对象 */
export function validateReferences(
  bundle: ConfigBundle,
  existing: { formCodes: Set<string>; workflowCodes: Set<string> },
): string[] {
  const issues: string[] = [];
  const formCodes = new Set([...existing.formCodes, ...bundle.forms.map((item) => item.code)]);
  const workflowCodes = new Set([...existing.workflowCodes, ...bundle.workflows.map((item) => item.code)]);

  for (const item of bundle.serviceItems) {
    if (!formCodes.has(item.formCode)) {
      issues.push(`事项「${item.name}」引用了不存在的表单 ${item.formCode}`);
    }
    if (!workflowCodes.has(item.workflowCode)) {
      issues.push(`事项「${item.name}」引用了不存在的流程 ${item.workflowCode}`);
    }
  }

  const deptCodes = new Set(bundle.departments.map((item) => item.code));
  for (const dept of bundle.departments) {
    if (dept.parentCode && !deptCodes.has(dept.parentCode)) {
      issues.push(`部门「${dept.name}」的上级 ${dept.parentCode} 不在配置包里`);
    }
  }

  return issues;
}

/** 部门按「父在前」排序，父级缺失的排到最后（导入时会报错） */
export function orderDepartments(bundle: ConfigBundle): ConfigBundle["departments"] {
  const byCode = new Map(bundle.departments.map((item) => [item.code, item]));
  const ordered: ConfigBundle["departments"] = [];
  const pending = [...bundle.departments];
  const placed = new Set<string>();

  let guard = 0;
  while (pending.length > 0 && guard < 1000) {
    guard += 1;
    const ready = pending.filter((item) => !item.parentCode || placed.has(item.parentCode) || !byCode.has(item.parentCode));
    if (ready.length === 0) break;
    for (const item of ready) {
      ordered.push(item);
      placed.add(item.code);
    }
    for (const item of ready) {
      const index = pending.indexOf(item);
      if (index >= 0) pending.splice(index, 1);
    }
  }

  return ordered;
}
