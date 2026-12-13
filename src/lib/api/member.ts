import { prisma } from "@/lib/db";
import { unauthorized, badRequest, forbidden } from "./result";
import type { TokenPayload } from "./auth";

/**
 * 观众账号与会员档案通过手机号关联（schema 中会员与系统账号分表）。
 * 找不到档案时按手机号自动建档，保证首次购票可用。
 */
export async function memberOf(payload: TokenPayload) {
  const user = await prisma.sysUser.findUnique({
    where: { userId: payload.userId },
    include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
  if (!user) throw unauthorized();

  // 观众端接口统一校验 audience:ticket：角色被收回权限后立即生效
  if (payload.userType === 1) {
    const codes = (user.roles ?? []).flatMap((row) => row.role.permissions.map((item) => item.permission.permCode));
    if (!codes.includes("audience:ticket")) throw forbidden("当前账号没有购票权限");
  }
  if (!user.phone) throw badRequest("当前账号缺少手机号，无法建立会员档案");

  const existing = await prisma.member.findFirst({ where: { phone: user.phone } });
  if (existing) return existing;

  const level = await prisma.memberLevel.findFirst({ orderBy: { levelId: "asc" } });
  return prisma.member.create({
    data: { phone: user.phone, nickname: user.realName ?? "新会员", levelId: level?.levelId ?? 1, points: 0, balance: 0, totalSpend: 0, status: 1 },
  });
}

/** 会员等级折扣率（0.95 / 0.90 / 0.50 / 0） */
export async function levelOf(memberId: number | null) {
  if (!memberId) return null;
  const member = await prisma.member.findUnique({ where: { memberId }, include: { level: true } });
  return member?.level ?? null;
}
