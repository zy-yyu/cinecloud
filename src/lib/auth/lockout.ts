import { prisma } from "@/lib/db";

/** 窗口期内允许的失败次数 */
export const LOGIN_MAX_ATTEMPTS = Math.max(1, Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5));
/** 锁定时长（分钟），也是失败计数的统计窗口 */
export const LOGIN_LOCK_MINUTES = Math.max(1, Number(process.env.LOGIN_LOCK_MINUTES ?? 10));

export type LockState = { locked: boolean; remainingMinutes: number; failures: number };

/**
 * 依据审计日志中的登录失败记录判断是否锁定。
 * 不额外建表：失败记录本来就要写审计，直接复用，避免两处数据不一致。
 */
export async function checkLoginLock(tenantId: string, userId: string): Promise<LockState> {
  const since = new Date(Date.now() - LOGIN_LOCK_MINUTES * 60_000);

  const [failures, latest] = await Promise.all([
    prisma.auditLog.count({
      where: { tenantId, userId, action: "LOGIN_FAILED", createdAt: { gte: since } },
    }),
    prisma.auditLog.findFirst({
      where: { tenantId, userId, action: "LOGIN_FAILED", createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  if (failures < LOGIN_MAX_ATTEMPTS) {
    return { locked: false, remainingMinutes: 0, failures };
  }

  const unlockAt = (latest?.createdAt.getTime() ?? Date.now()) + LOGIN_LOCK_MINUTES * 60_000;
  const remainingMinutes = Math.max(1, Math.ceil((unlockAt - Date.now()) / 60_000));
  return { locked: true, remainingMinutes, failures };
}
