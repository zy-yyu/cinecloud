"use server";

import { requireSystemAdmin } from "@/lib/auth/guards";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { serviceItemInputSchema } from "@/lib/service/schema";
import { recordAudit } from "@/lib/audit";

export type ServiceItemResult = { ok: true } | { ok: false; error: string };

/** 新建或更新一个事项；id 为空表示新建 */
export async function saveServiceItemAction(input: unknown, id?: string): Promise<ServiceItemResult> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return { ok: false, error: guard.error };

  const parsed = serviceItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "参数不合法" };
  }
  const data = parsed.data;
  const tenantId = guard.session.tenant.id;

  const [form, workflow] = await Promise.all([
    prisma.formDefinition.findUnique({
      where: { tenantId_code: { tenantId, code: data.formCode } },
      select: { code: true },
    }),
    prisma.workflowDefinition.findUnique({
      where: { tenantId_code: { tenantId, code: data.workflowCode } },
      select: { code: true },
    }),
  ]);

  if (!form) return { ok: false, error: `表单 ${data.formCode} 不存在` };
  if (!workflow) return { ok: false, error: `流程 ${data.workflowCode} 不存在` };

  const payload = {
    code: data.code,
    name: data.name,
    category: data.category || null,
    description: data.description || null,
    formCode: data.formCode,
    workflowCode: data.workflowCode,
    sort: data.sort,
    status: data.status,
  };

  if (id) {
    const existing = await prisma.serviceItem.findFirst({ where: { id, tenantId } });
    if (!existing) return { ok: false, error: "事项不存在" };

    const conflict = await prisma.serviceItem.findFirst({
      where: { tenantId, code: data.code, id: { not: id } },
      select: { id: true },
    });
    if (conflict) return { ok: false, error: "该编码已被其他事项占用" };

    await prisma.serviceItem.update({ where: { id }, data: payload });
  } else {
    const existing = await prisma.serviceItem.findUnique({
      where: { tenantId_code: { tenantId, code: data.code } },
      select: { id: true },
    });
    if (existing) return { ok: false, error: "该编码已存在" };

    await prisma.serviceItem.create({ data: { tenantId, ...payload } });
  }

  await recordAudit({
    tenantId,
    userId: guard.session.user.id,
    action: id ? "SERVICE_UPDATE" : "SERVICE_CREATE",
    resource: "service_item",
    resourceId: data.code,
    detail: { name: data.name, formCode: data.formCode, workflowCode: data.workflowCode },
  });

  revalidatePath("/console/hall");
  revalidatePath("/console/system/service-items");
  return { ok: true };
}

/** 启用或停用；停用后大厅不再展示，但历史流程不受影响 */
export async function toggleServiceItemAction(id: string): Promise<ServiceItemResult> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return { ok: false, error: guard.error };

  const item = await prisma.serviceItem.findFirst({
    where: { id, tenantId: guard.session.tenant.id },
    select: { id: true, status: true },
  });
  if (!item) return { ok: false, error: "事项不存在" };

  const nextStatus = item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  await prisma.serviceItem.update({
    where: { id: item.id },
    data: { status: nextStatus },
  });

  await recordAudit({
    tenantId: guard.session.tenant.id,
    userId: guard.session.user.id,
    action: "SERVICE_TOGGLE",
    resource: "service_item",
    resourceId: id,
    detail: { status: nextStatus },
  });

  revalidatePath("/console/hall");
  revalidatePath("/console/system/service-items");
  return { ok: true };
}

/** 删除事项；仅限当前租户 */
export async function deleteServiceItemAction(id: string): Promise<ServiceItemResult> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return { ok: false, error: guard.error };

  const item = await prisma.serviceItem.findFirst({
    where: { id, tenantId: guard.session.tenant.id },
    select: { id: true },
  });
  if (!item) return { ok: false, error: "事项不存在" };

  await prisma.serviceItem.delete({ where: { id: item.id } });

  await recordAudit({
    tenantId: guard.session.tenant.id,
    userId: guard.session.user.id,
    action: "SERVICE_DELETE",
    resource: "service_item",
    resourceId: id,
  });

  revalidatePath("/console/hall");
  revalidatePath("/console/system/service-items");
  return { ok: true };
}
