"use server";

import { compare, hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { checkPasswordStrength } from "@/lib/auth/password";
import { recordAudit } from "@/lib/audit";

export type SecurityResult = { ok: true } | { ok: false; error: string };

/** 修改自己的密码：需要验证原密码，成功后踢掉其他设备 */
export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<SecurityResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  if (!input.currentPassword) return { ok: false, error: "请输入当前密码" };
  if (input.currentPassword === input.newPassword) {
    return { ok: false, error: "新密码不能与当前密码相同" };
  }

  const strength = checkPasswordStrength(input.newPassword, session.user.email);
  if (strength) return { ok: false, error: strength };

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user) return { ok: false, error: "账号不存在" };

  const matches = await compare(input.currentPassword, user.passwordHash);
  if (!matches) return { ok: false, error: "当前密码不正确" };

  const passwordHash = await hash(input.newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({ where: { id: session.user.id }, data: { passwordHash } }),
    // 保留当前这台设备，其余全部下线——密码换了，别处不该继续登着
    prisma.session.updateMany({
      where: { userId: session.user.id, revokedAt: null, id: { not: session.sessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "PASSWORD_CHANGE",
    resource: "user",
    resourceId: session.user.email,
  });

  revalidatePath("/console/settings/security");
  return { ok: true };
}

/** 踢掉指定会话 */
export async function revokeSessionAction(sessionId: string): Promise<SecurityResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  const target = await prisma.session.findFirst({
    where: { id: sessionId, userId: session.user.id },
    select: { id: true },
  });
  if (!target) return { ok: false, error: "会话不存在" };

  if (sessionId === session.sessionId) {
    return { ok: false, error: "这是当前设备，请用「退出登录」" };
  }

  await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "SESSION_REVOKE",
    resource: "session",
    resourceId: sessionId,
  });

  revalidatePath("/console/settings/security");
  return { ok: true };
}

/** 一键退出其他所有设备 */
export async function revokeOtherSessionsAction(): Promise<SecurityResult & { count?: number }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  const result = await prisma.session.updateMany({
    where: { userId: session.user.id, revokedAt: null, id: { not: session.sessionId } },
    data: { revokedAt: new Date() },
  });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "SESSION_REVOKE",
    resource: "session",
    detail: { count: result.count, scope: "others" },
  });

  revalidatePath("/console/settings/security");
  return { ok: true, count: result.count };
}
