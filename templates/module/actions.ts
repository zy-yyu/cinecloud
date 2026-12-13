"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import { __MOD__InputSchema } from "@/lib/__MOD__/schema";

export type Result = { ok: true } | { ok: false; error: string };

/** 新建（id 为空）或修改；权限码按业务调整 */
export async function save__Model__Action(input: unknown, id?: string): Promise<Result> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("console")) return { ok: false, error: "没有操作权限" };

  const parsed = __MOD__InputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "参数不合法" };
  }

  const data = parsed.data;
  const tenantId = session.tenant.id;
  const payload = {
    title: data.title,
    description: data.description || null,
    status: data.status,
  };

  if (id) {
    const existing = await prisma.__MOD__.findFirst({ where: { id, tenantId } });
    if (!existing) return { ok: false, error: "__CN__不存在" };
    await prisma.__MOD__.update({ where: { id }, data: payload });
  } else {
    await prisma.__MOD__.create({ data: { tenantId, ...payload } });
  }

  await recordAudit({
    tenantId,
    userId: session.user.id,
    action: "FORM_SAVE",
    resource: "__MOD__",
    resourceId: data.title,
  });

  revalidatePath("/console/__MOD__");
  return { ok: true };
}

/** 删除 */
export async function delete__Model__Action(id: string): Promise<Result> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("console")) return { ok: false, error: "没有操作权限" };

  const existing = await prisma.__MOD__.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true },
  });
  if (!existing) return { ok: false, error: "__CN__不存在" };

  await prisma.__MOD__.delete({ where: { id } });
  revalidatePath("/console/__MOD__");
  return { ok: true };
}
