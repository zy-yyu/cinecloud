"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import { generatePassword } from "@/lib/user/import";

const CODE_RE = /^[a-z][a-z0-9-]{2,31}$/;

/** 新租户的默认角色：够用即可，管理员建完再按需调整 */
const DEFAULT_ROLES = [
  {
    code: "tenant_admin",
    name: "租户管理员",
    description: "管理本租户的全部配置与数据",
    dataScope: "ALL" as const,
    permissions: ["console", "hall", "assistant", "workflow", "form", "system"],
  },
  {
    code: "approver",
    name: "审批人",
    description: "处理分派的待办",
    dataScope: "DEPARTMENT" as const,
    permissions: ["console", "hall", "assistant", "workflow"],
  },
  {
    code: "staff",
    name: "普通成员",
    description: "发起办事申请并查看进度",
    dataScope: "SELF" as const,
    permissions: ["console", "hall", "assistant"],
  },
];

async function requirePlatformAdmin() {
  const session = await requireSession();
  if (!session.roles.some((role) => role.code === "platform_admin")) {
    redirect("/console");
  }
  return session;
}

export async function createTenantAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdmin();

  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const contactPhone = String(formData.get("contactPhone") ?? "").trim();
  const adminEmail = String(formData.get("adminEmail") ?? "").trim().toLowerCase();
  const adminName = String(formData.get("adminName") ?? "").trim();

  if (!CODE_RE.test(code)) redirect(`/console/platform/tenants?error=${encodeURIComponent("编码需为小写字母开头，3-32 位")}`);
  if (!name) redirect(`/console/platform/tenants?error=${encodeURIComponent("名称不能为空")}`);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail)) {
    redirect(`/console/platform/tenants?error=${encodeURIComponent("管理员邮箱格式不正确")}`);
  }

  const exists = await prisma.tenant.findUnique({ where: { code }, select: { id: true } });
  if (exists) redirect(`/console/platform/tenants?error=${encodeURIComponent(`租户编码 ${code} 已存在`)}`);

  const permissionRows = await prisma.permission.findMany({
    where: { code: { in: [...new Set(DEFAULT_ROLES.flatMap((role) => role.permissions))] } },
    select: { id: true, code: true },
  });
  const permissionIdByCode = new Map(permissionRows.map((row) => [row.code, row.id]));

  const initialPassword = generatePassword();

  await prisma.$transaction(async (tx) => {
    const created = await tx.tenant.create({
      data: {
        code,
        name,
        contactName: contactName || null,
        contactPhone: contactPhone || null,
      },
      select: { id: true },
    });

    for (const role of DEFAULT_ROLES) {
      const roleRow = await tx.role.create({
        data: {
          tenantId: created.id,
          code: role.code,
          name: role.name,
          description: role.description,
          dataScope: role.dataScope,
        },
        select: { id: true },
      });

      const ids = role.permissions
        .map((permissionCode) => permissionIdByCode.get(permissionCode))
        .filter((id): id is string => Boolean(id));

      if (ids.length > 0) {
        await tx.rolePermission.createMany({
          data: ids.map((permissionId) => ({ roleId: roleRow.id, permissionId })),
        });
      }
    }

    const adminRole = await tx.role.findUnique({
      where: { tenantId_code: { tenantId: created.id, code: "tenant_admin" } },
      select: { id: true },
    });

    const user = await tx.user.create({
      data: {
        tenantId: created.id,
        email: adminEmail,
        name: adminName || "管理员",
        passwordHash: await hash(initialPassword, 10),
        status: "ACTIVE",
      },
      select: { id: true },
    });

    if (adminRole) {
      await tx.userRole.create({ data: { userId: user.id, roleId: adminRole.id } });
    }

    return created.id;
  });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "TENANT_CREATE",
    resource: "tenant",
    resourceId: code,
    detail: { adminEmail },
  });

  revalidatePath("/console/platform/tenants");
  redirect(
    `/console/platform/tenants?created=${encodeURIComponent(code)}&email=${encodeURIComponent(adminEmail)}&password=${encodeURIComponent(initialPassword)}`,
  );
}

export async function toggleTenantAction(formData: FormData): Promise<void> {
  const session = await requirePlatformAdmin();

  const id = String(formData.get("id") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  if (!id || (nextStatus !== "ACTIVE" && nextStatus !== "SUSPENDED")) return;
  if (id === session.tenant.id) {
    redirect(`/console/platform/tenants?error=${encodeURIComponent("不能停用自己的租户")}`);
  }

  const tenant = await prisma.tenant.findUnique({ where: { id }, select: { code: true } });
  if (!tenant) redirect(`/console/platform/tenants?error=${encodeURIComponent("租户不存在")}`);

  await prisma.tenant.update({ where: { id }, data: { status: nextStatus } });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "TENANT_TOGGLE",
    resource: "tenant",
    resourceId: tenant.code,
    detail: { status: nextStatus },
  });

  revalidatePath("/console/platform/tenants");
  redirect("/console/platform/tenants");
}
