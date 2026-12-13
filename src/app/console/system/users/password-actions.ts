"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { validatePassword } from "@/lib/user/schema";
import { recordAudit } from "@/lib/audit";

export type PasswordResult = { ok: true } | { ok: false; error: string };

/** 管理员重置某个账号的密码；重置后强制该账号下线 */
export async function resetUserPasswordAction(id: string, password: string): Promise<PasswordResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("system")) return { ok: false, error: "没有系统管理权限" };

  const passwordError = validatePassword(password, true);
  if (passwordError) return { ok: false, error: passwordError };

  const user = await prisma.user.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true },
  });
  if (!user) return { ok: false, error: "用户不存在" };

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash: await hash(password, 10) } });
    await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
  });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "USER_RESET_PASSWORD",
    resource: "user",
    resourceId: id,
  });

  revalidatePath("/console/system/users");
  return { ok: true };
}
