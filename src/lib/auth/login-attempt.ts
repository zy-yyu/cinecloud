import { prisma } from "@/lib/db";

/**
 * 登录尝试流水。
 *
 * 为什么独立建表而不用审计表：
 * 匿名撞库常常先试**不存在**的邮箱，那时没有租户可归属，
 * 审计记录写不进去，IP 限流就成了摆设。
 */
export async function recordLoginAttempt(input: {
  ip: string | null;
  email: string;
  success: boolean;
}): Promise<void> {
  try {
    await prisma.loginAttempt.create({
      data: { ip: input.ip, email: input.email.slice(0, 120), success: input.success },
    });
  } catch (error) {
    // 记录失败不阻断登录
    console.error("[auth] 登录尝试记录失败", (error as Error).message);
  }
}

export async function countRecentFailures(ip: string, since: Date): Promise<number> {
  return prisma.loginAttempt.count({
    where: { ip, success: false, createdAt: { gte: since } },
  });
}

/** 清理历史流水，避免无限增长 */
export async function pruneLoginAttempts(days = 30): Promise<number> {
  const before = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const result = await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: before } } });
  return result.count;
}
