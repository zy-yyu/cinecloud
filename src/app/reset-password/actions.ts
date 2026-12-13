"use server";

import { hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { checkPasswordStrength } from "@/lib/auth/password";
import { findResetToken } from "@/lib/auth/reset-token";

export type ResetState = { error?: string };

/** 用令牌重置密码：成功后吊销该账号全部会话，并作废所有未用令牌 */
export async function completeResetAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password !== confirm) return { error: "两次输入的密码不一致" };

  const found = await findResetToken(token);
  if (!found.ok) return { error: found.error };

  const user = await prisma.user.findUnique({
    where: { id: found.userId },
    select: { id: true, email: true, tenantId: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return { error: "账号不可用，请联系管理员" };

  const strength = checkPasswordStrength(password, user.email);
  if (strength) return { error: strength };

  const passwordHash = await hash(password, 10);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);

  await recordAudit({
    tenantId: user.tenantId,
    userId: user.id,
    action: "PASSWORD_RESET",
    resource: "user",
    resourceId: user.email,
    detail: { step: "complete" },
  });

  redirect("/login?reset=1");
}
