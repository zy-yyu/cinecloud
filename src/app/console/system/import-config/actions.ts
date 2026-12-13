"use server";

import { parseJsonText } from "@/lib/json/parse";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import { configBundleSchema, orderDepartments, validateReferences } from "@/lib/config/bundle";

export type ImportConfigResult = {
  ok: boolean;
  error?: string;
  counts?: { departments: number; roles: number; forms: number; workflows: number; serviceItems: number };
  skipped?: number;
  issues?: string[];
};

/**
 * 导入配置包。
 * 只补不覆盖：同编码的对象一律跳过，避免把现有环境改坏。
 */
export async function importConfigBundleAction(text: string): Promise<ImportConfigResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("system")) return { ok: false, error: "没有系统管理权限" };

  const parsedJson = parseJsonText(text);
  if (!parsedJson.ok) return { ok: false, error: "不是合法的 JSON" };
  const payload = parsedJson.value;

  const parsed = configBundleSchema.safeParse(payload);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: `配置包格式不对：${first.path.join(".")} ${first.message}` };
  }

  const bundle = parsed.data;
  const tenantId = session.tenant.id;

  const [existingForms, existingWorkflows, existingDepts, existingRoles, existingItems] = await Promise.all([
    prisma.formDefinition.findMany({ where: { tenantId }, select: { code: true } }),
    prisma.workflowDefinition.findMany({ where: { tenantId }, select: { code: true } }),
    prisma.department.findMany({ where: { tenantId }, select: { code: true } }),
    prisma.role.findMany({ where: { tenantId }, select: { code: true } }),
    prisma.serviceItem.findMany({ where: { tenantId }, select: { code: true } }),
  ]);

  const formCodes = new Set(existingForms.map((row) => row.code));
  const workflowCodes = new Set(existingWorkflows.map((row) => row.code));
  const deptCodes = new Set(existingDepts.map((row) => row.code));
  const roleCodes = new Set(existingRoles.map((row) => row.code));
  const itemCodes = new Set(existingItems.map((row) => row.code));

  const issues = validateReferences(bundle, { formCodes, workflowCodes });
  if (issues.length > 0) {
    return { ok: false, error: "配置包内部引用有问题，已中止导入", issues };
  }

  const counts = { departments: 0, roles: 0, forms: 0, workflows: 0, serviceItems: 0 };
  let skipped = 0;

  // 1) 部门：父在前
  for (const dept of orderDepartments(bundle)) {
    if (deptCodes.has(dept.code)) {
      skipped += 1;
      continue;
    }
    const parent = dept.parentCode
      ? await prisma.department.findFirst({ where: { tenantId, code: dept.parentCode }, select: { id: true } })
      : null;

    await prisma.department.create({
      data: { tenantId, code: dept.code, name: dept.name, sort: dept.sort, parentId: parent?.id ?? null },
    });
    deptCodes.add(dept.code);
    counts.departments += 1;
  }

  // 2) 角色：权限按 code 查找，找不到的忽略并记录
  const permissionRows = await prisma.permission.findMany({ select: { id: true, code: true } });
  const permissionByCode = new Map(permissionRows.map((row) => [row.code, row.id]));

  for (const role of bundle.roles) {
    if (roleCodes.has(role.code)) {
      skipped += 1;
      continue;
    }

    const permissionIds = role.permissions
      .map((code) => permissionByCode.get(code))
      .filter((id): id is string => Boolean(id));

    await prisma.role.create({
      data: {
        tenantId,
        code: role.code,
        name: role.name,
        description: role.description,
        dataScope: role.dataScope,
        permissions: { create: permissionIds.map((permissionId) => ({ permissionId })) },
      },
    });
    roleCodes.add(role.code);
    counts.roles += 1;
  }

  // 3) 表单
  for (const form of bundle.forms) {
    if (formCodes.has(form.code)) {
      skipped += 1;
      continue;
    }
    const shape = form.schema as { fields?: unknown[] } | null;
    if (!shape || !Array.isArray(shape.fields)) {
      return { ok: false, error: `表单「${form.name}」的 schema 不是合法结构` };
    }

    await prisma.formDefinition.create({
      data: {
        tenantId,
        code: form.code,
        name: form.name,
        description: form.description,
        schema: form.schema as object,
        status: "DRAFT",
      },
    });
    formCodes.add(form.code);
    counts.forms += 1;
  }

  // 4) 流程
  for (const workflow of bundle.workflows) {
    if (workflowCodes.has(workflow.code)) {
      skipped += 1;
      continue;
    }
    const shape = workflow.schema as { nodes?: unknown[]; edges?: unknown[] } | null;
    if (!shape || !Array.isArray(shape.nodes) || !Array.isArray(shape.edges)) {
      return { ok: false, error: `流程「${workflow.name}」的 schema 不是合法结构` };
    }

    await prisma.workflowDefinition.create({
      data: {
        tenantId,
        code: workflow.code,
        name: workflow.name,
        description: workflow.description,
        schema: workflow.schema as object,
        status: "DRAFT",
        version: 1,
      },
    });
    workflowCodes.add(workflow.code);
    counts.workflows += 1;
  }

  // 5) 事项
  for (const item of bundle.serviceItems) {
    if (itemCodes.has(item.code)) {
      skipped += 1;
      continue;
    }
    await prisma.serviceItem.create({
      data: {
        tenantId,
        code: item.code,
        name: item.name,
        description: item.description,
        category: item.category,
        formCode: item.formCode,
        workflowCode: item.workflowCode,
        sort: item.sort,
        status: item.status,
      },
    });
    itemCodes.add(item.code);
    counts.serviceItems += 1;
  }

  await recordAudit({
    tenantId,
    userId: session.user.id,
    action: "CONFIG_IMPORT",
    resource: "config_bundle",
    resourceId: bundle.tenant.code,
    detail: { counts, skipped },
  });

  revalidatePath("/console/system");
  revalidatePath("/console/form");
  revalidatePath("/console/system/workflows");

  return { ok: true, counts, skipped };
}
