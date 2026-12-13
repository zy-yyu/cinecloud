"use server";

import { requireSystemAdmin } from "@/lib/auth/guards";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { departmentInputSchema } from "@/lib/department/schema";
import { orderByHierarchy, parseDepartmentImport } from "@/lib/department/import";
import { recordAudit } from "@/lib/audit";
import { collectSubtree } from "@/lib/tree";

export type DepartmentResult = { ok: true } | { ok: false; error: string };

/** 收集某部门的全部下级 id，用于阻止把部门挂到自己的子孙下面 */
async function descendantIds(tenantId: string, rootId: string): Promise<string[]> {
  const all = await prisma.department.findMany({
    where: { tenantId },
    select: { id: true, parentId: true },
  });

  return collectSubtree(
    all.map((row) => ({ id: row.id, parentId: row.parentId })),
    rootId,
  );
}

export async function saveDepartmentAction(input: unknown, id?: string): Promise<DepartmentResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const parsed = departmentInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "参数不合法" };
  }
  const data = parsed.data;
  const tenantId = check.session.tenant.id;

  if (id && data.parentId === id) {
    return { ok: false, error: "上级部门不能是自己" };
  }

  if (id && data.parentId) {
    const descendants = await descendantIds(tenantId, id);
    if (descendants.includes(data.parentId)) {
      return { ok: false, error: "不能把部门挂到自己的下级部门下面" };
    }
  }

  if (data.parentId) {
    const parent = await prisma.department.findFirst({
      where: { id: data.parentId, tenantId },
      select: { id: true },
    });
    if (!parent) return { ok: false, error: "上级部门不存在" };
  }

  const conflict = await prisma.department.findFirst({
    where: { tenantId, code: data.code, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (conflict) return { ok: false, error: "该编码已被其他部门占用" };

  if (id) {
    const existing = await prisma.department.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!existing) return { ok: false, error: "部门不存在" };

    await prisma.department.update({
      where: { id },
      data: { name: data.name, code: data.code, parentId: data.parentId ?? null, sort: data.sort },
    });
  } else {
    await prisma.department.create({
      data: {
        tenantId,
        name: data.name,
        code: data.code,
        parentId: data.parentId ?? null,
        sort: data.sort,
      },
    });
  }

  await recordAudit({
    tenantId,
    userId: check.session.user.id,
    action: "DEPARTMENT_SAVE",
    resource: "department",
    resourceId: data.code,
    detail: { name: data.name, parentId: data.parentId ?? null },
  });

  revalidatePath("/console/system/departments");
  return { ok: true };
}

export async function deleteDepartmentAction(id: string): Promise<DepartmentResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const tenantId = check.session.tenant.id;
  const existing = await prisma.department.findFirst({
    where: { id, tenantId },
    include: { _count: { select: { users: true, children: true } } },
  });
  if (!existing) return { ok: false, error: "部门不存在" };

  if (existing._count.children > 0) {
    return { ok: false, error: "该部门下还有子部门，请先处理子部门" };
  }
  if (existing._count.users > 0) {
    return { ok: false, error: `还有 ${existing._count.users} 个用户属于该部门，请先调整他们的部门` };
  }

  await prisma.department.delete({ where: { id } });

  await recordAudit({
    tenantId,
    userId: check.session.user.id,
    action: "DEPARTMENT_DELETE",
    resource: "department",
    resourceId: existing.code,
    detail: { name: existing.name },
  });

  revalidatePath("/console/system/departments");
  return { ok: true };
}

export type ImportSummary = {
  ok: boolean;
  error?: string;
  created: { code: string; name: string }[];
  skipped: { code: string; reason: string }[];
  failed: { line: number; code: string; message: string }[];
};

/**
 * 批量导入部门。
 * 能建的都建，建不了的逐条说明原因——一次导入几十个部门，
 * 因为一行写错就整体失败反而更难用。
 */
export async function importDepartmentsAction(text: string): Promise<ImportSummary> {
  const check = await requireSystemAdmin();
  const empty = { created: [], skipped: [], failed: [] };
  if (!check.session) return { ok: false, error: check.error, ...empty };

  const tenantId = check.session.tenant.id;
  const parsed = parseDepartmentImport(text);
  if (parsed.rows.length === 0 && parsed.issues.length === 0) {
    return { ok: false, error: "没有解析到任何部门", ...empty };
  }

  const existing = await prisma.department.findMany({
    where: { tenantId },
    select: { code: true },
  });
  const existingCodes = new Set(existing.map((row) => row.code));

  const skipped = parsed.rows
    .filter((row) => existingCodes.has(row.code))
    .map((row) => ({ code: row.code, reason: "该编码已存在" }));

  const newRows = parsed.rows.filter((row) => !existingCodes.has(row.code));
  const { ordered, issues: orderIssues } = orderByHierarchy(newRows, existingCodes);
  const failed: ImportSummary["failed"] = [...parsed.issues, ...orderIssues];

  const created: { code: string; name: string }[] = [];

  for (const row of ordered) {
    try {
      const parent = row.parentCode
        ? await prisma.department.findFirst({
            where: { tenantId, code: row.parentCode },
            select: { id: true },
          })
        : null;

      if (row.parentCode && !parent) {
        failed.push({ line: row.line, code: row.code, message: `上级编码 ${row.parentCode} 不存在` });
        continue;
      }

      await prisma.department.create({
        data: { tenantId, name: row.name, code: row.code, parentId: parent?.id ?? null, sort: row.sort },
      });
      created.push({ code: row.code, name: row.name });
    } catch (error) {
      failed.push({ line: row.line, code: row.code, message: (error as Error).message.slice(0, 80) });
    }
  }

  await recordAudit({
    tenantId,
    userId: check.session.user.id,
    action: "DEPARTMENT_SAVE",
    resource: "department",
    resourceId: "batch-import",
    detail: { created: created.length, skipped: skipped.length, failed: failed.length },
  });

  revalidatePath("/console/system/departments");
  return { ok: true, created, skipped, failed };
}
