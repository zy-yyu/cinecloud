import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

/** 令牌有效期（分钟） */
export function resetTtlMinutes(): number {
  const raw = Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? "30");
  return Number.isFinite(raw) && raw > 0 ? raw : 30;
}

/** 同一账号每小时最多申请几次 */
export function resetMaxPerHour(): number {
  const raw = Number(process.env.PASSWORD_RESET_MAX_PER_HOUR ?? "3");
  return Number.isFinite(raw) && raw > 0 ? raw : 3;
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** 令牌是否还能用（纯函数，便于单测） */
export function isTokenUsable(
  record: { expiresAt: Date; usedAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (record.usedAt) return false;
  return record.expiresAt.getTime() > now.getTime();
}

/** 是否还在本小时的配额内 */
export function withinQuota(recentCount: number, max: number): boolean {
  return recentCount < max;
}

export async function countRecentRequests(userId: string): Promise<number> {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  return prisma.passwordResetToken.count({ where: { userId, createdAt: { gte: since } } });
}

/** 生成并保存一个令牌，返回明文（只在这一刻存在） */
export async function issueResetToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + resetTtlMinutes() * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: { tokenHash: hashResetToken(token), userId, expiresAt },
  });

  return token;
}

export type ConsumeResult =
  | { ok: true; userId: string; tokenId: string }
  | { ok: false; error: string };

/** 校验令牌是否有效；不消费，由调用方在改密成功后标记已用 */
export async function findResetToken(rawToken: string): Promise<ConsumeResult> {
  if (!rawToken) return { ok: false, error: "链接不完整" };

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(rawToken) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record) return { ok: false, error: "链接无效或已使用" };
  if (!isTokenUsable(record)) {
    return { ok: false, error: record.usedAt ? "链接已使用过" : "链接已过期，请重新申请" };
  }

  return { ok: true, userId: record.userId, tokenId: record.id };
}
