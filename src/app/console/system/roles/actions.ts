"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";

export type RoleResult = { ok: true } | { ok: false; error: string };

/** 覆盖式保存某个角色的权限集合 */
export async function saveRolePermissionsAction(roleId: string, permissionCodes: string[]): Promise<RoleResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("system")) return { ok: false, error: "没有系统管理权限" };

  const role = await prisma.role.findFirst({
    where: { id: roleId, tenantId: session.tenant.id },
    select: { id: true },
  });
  if (!role) return { ok: false, error: "角色不存在" };

  if (permissionCodes.length === 0) {
    return { ok: false, error: "至少保留一个权限，否则登录后看不到任何菜单" };
  }

  const permissions = await prisma.permission.findMany({
    where: { code: { in: permissionCodes } },
    select: { id: true, code: true },
  });
  if (permissions.length !== permissionCodes.length) {
    const found = new Set(permissions.map((permission) => permission.code));
    const missing = permissionCodes.filter((code) => !found.has(code));
    return { ok: false, error: `权限码不存在：${missing.join("、")}` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({
      data: permissions.map((permission) => ({ roleId, permissionId: permission.id })),
    });
  });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "ROLE_PERMISSIONS_UPDATE",
    resource: "role",
    resourceId: roleId,
    detail: { permissions: permissionCodes },
  });

  revalidatePath("/console/system/roles");
  revalidatePath("/console");
  return { ok: true };
}
