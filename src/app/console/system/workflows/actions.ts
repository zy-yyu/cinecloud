"use server";

import { parseJsonText } from "@/lib/json/parse";
import { requireSystemAdmin } from "@/lib/auth/guards";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { uniqueCode } from "@/lib/code/unique";
import type { JsonImportResult } from "@/lib/import/result";
import { recordAudit } from "@/lib/audit";
import { workflowSchemaSchema } from "@/lib/workflow/schema";

export type WorkflowResult = { ok: true } | { ok: false; error: string };

const CODE_RE = /^[a-z][a-z0-9-]{2,31}$/;

export type SaveWorkflowInput = {
  code: string;
  name: string;
  description?: string;
  status: "DRAFT" | "PUBLISHED";
  schema: unknown;
};

/** 新建或修改流程定义；修改时版本号自增 */
export async function saveWorkflowAction(input: SaveWorkflowInput, id?: string): Promise<WorkflowResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const code = input.code.trim().toLowerCase();
  if (!CODE_RE.test(code)) {
    return { ok: false, error: "流程编码需以小写字母开头，仅含小写字母、数字与短横线，长度 3-32" };
  }

  const name = input.name.trim();
  if (!name) return { ok: false, error: "请填写流程名称" };

  const parsed = workflowSchemaSchema.safeParse(input.schema);
  if (!parsed.success) {
    return { ok: false, error: `流程定义不合法：${parsed.error.issues[0]?.message ?? "未知错误"}` };
  }

  const tenantId = check.session.tenant.id;

  if (id) {
    const existing = await prisma.workflowDefinition.findFirst({ where: { id, tenantId } });
    if (!existing) return { ok: false, error: "流程不存在" };

    const conflict = await prisma.workflowDefinition.findFirst({
      where: { tenantId, code, id: { not: id } },
      select: { id: true },
    });
    if (conflict) return { ok: false, error: "该编码已被其他流程占用" };

    await prisma.workflowDefinition.update({
      where: { id },
      data: {
        code,
        name,
        description: input.description?.trim() || null,
        status: input.status,
        schema: parsed.data,
        version: { increment: 1 },
      },
    });
  } else {
    const existing = await prisma.workflowDefinition.findUnique({
      where: { tenantId_code: { tenantId, code } },
      select: { id: true },
    });
    if (existing) return { ok: false, error: "该编码已存在" };

    await prisma.workflowDefinition.create({
      data: {
        tenantId,
        code,
        name,
        description: input.description?.trim() || null,
        status: input.status,
        schema: parsed.data,
      },
    });
  }

  await recordAudit({
    tenantId,
    userId: check.session.user.id,
    action: "FORM_SAVE",
    resource: "workflow_definition",
    resourceId: code,
    detail: { name, nodes: parsed.data.nodes.length, edges: parsed.data.edges.length },
  });

  revalidatePath("/console/system/workflows");
  return { ok: true };
}

export type WorkflowImportResult = JsonImportResult;

/**
 * 导入流程定义 JSON（由导出功能产生）。
 * 一律以草稿创建，编码冲突时自动加后缀，避免覆盖现有流程。
 */
export async function importWorkflowAction(text: string): Promise<WorkflowImportResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const parsedJson = parseJsonText(text);
  if (!parsedJson.ok) return { ok: false, error: "不是合法的 JSON" };
  const payload = parsedJson.value;

  const data = payload as {
    code?: unknown;
    name?: unknown;
    description?: unknown;
    schema?: unknown;
  };

  if (typeof data.code !== "string" || typeof data.name !== "string") {
    return { ok: false, error: "缺少 code 或 name 字段" };
  }

  const baseCode = data.code.trim().toLowerCase();
  if (!CODE_RE.test(baseCode)) {
    return { ok: false, error: `编码 ${baseCode} 不符合规则（小写字母开头，3-32 位）` };
  }

  const parsed = workflowSchemaSchema.safeParse(data.schema);
  if (!parsed.success) {
    return { ok: false, error: `流程定义不合法：${parsed.error.issues[0]?.message ?? "格式错误"}` };
  }

  const tenantId = check.session.tenant.id;
  const existing = await prisma.workflowDefinition.findMany({
    where: { tenantId },
    select: { code: true },
  });
  const taken = new Set(existing.map((row) => row.code));

  const unique = uniqueCode(baseCode, taken, "流程");
  if (!unique.ok) return { ok: false, error: unique.error };
  const { code, renamed } = unique;

  const name = data.name.trim().slice(0, 60) || code;

  await prisma.workflowDefinition.create({
    data: {
      tenantId,
      code,
      name,
      description: typeof data.description === "string" ? data.description.slice(0, 200) : null,
      status: "DRAFT",
      version: 1,
      schema: parsed.data,
    },
  });

  await recordAudit({
    tenantId,
    userId: check.session.user.id,
    action: "WORKFLOW_SAVE",
    resource: "workflow_definition",
    resourceId: code,
    detail: { name, importedFrom: baseCode, renamed },
  });

  revalidatePath("/console/system/workflows");
  return { ok: true, code, name, renamed };
}

/** 发布或退回草稿；未发布的流程不能被事项引用 */
export async function setWorkflowStatusAction(id: string, status: "DRAFT" | "PUBLISHED"): Promise<WorkflowResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const existing = await prisma.workflowDefinition.findFirst({
    where: { id, tenantId: check.session.tenant.id },
    select: { id: true },
  });
  if (!existing) return { ok: false, error: "流程不存在" };

  await prisma.workflowDefinition.update({ where: { id }, data: { status } });

  await recordAudit({
    tenantId: check.session.tenant.id,
    userId: check.session.user.id,
    action: "SERVICE_TOGGLE",
    resource: "workflow_definition",
    resourceId: id,
    detail: { status },
  });

  revalidatePath("/console/system/workflows");
  return { ok: true };
}

/** 删除流程；已有实例的流程不允许删除，避免历史记录断链 */
export async function deleteWorkflowAction(id: string): Promise<WorkflowResult> {
  const check = await requireSystemAdmin();
  if (!check.session) return { ok: false, error: check.error };

  const existing = await prisma.workflowDefinition.findFirst({
    where: { id, tenantId: check.session.tenant.id },
    include: { _count: { select: { instances: true } } },
  });
  if (!existing) return { ok: false, error: "流程不存在" };
  if (existing._count.instances > 0) {
    return { ok: false, error: `该流程已有 ${existing._count.instances} 条实例，不能删除，可改为草稿` };
  }

  await prisma.workflowDefinition.delete({ where: { id } });

  await recordAudit({
    tenantId: check.session.tenant.id,
    userId: check.session.user.id,
    action: "SERVICE_DELETE",
    resource: "workflow_definition",
    resourceId: id,
  });

  revalidatePath("/console/system/workflows");
  return { ok: true };
}
