import { countRecentFailures } from "./login-attempt";

/**
 * 登录的 IP 维度限流。
 *
 * 账号锁定（lockout）只能防「盯着一个账号试」，
 * 换个账号撞库就绕过去了——所以补一层按 IP 的失败计数。
 *
 * 计数直接复用审计表里的 LOGIN_FAILED，不额外建表。
 */
export function ipWindowMinutes(): number {
  const raw = Number(process.env.LOGIN_IP_WINDOW_MINUTES ?? "15");
  return Number.isFinite(raw) && raw > 0 ? raw : 15;
}

export function ipMaxAttempts(): number {
  const raw = Number(process.env.LOGIN_IP_MAX_ATTEMPTS ?? "20");
  return Number.isFinite(raw) && raw > 0 ? raw : 20;
}

/** 纯粹的阈值判断，便于单测 */
export function isIpLimited(failCount: number, max: number): boolean {
  return max > 0 && failCount >= max;
}

export type IpLimitState = { limited: boolean; failCount: number; max: number };

/** 统计该 IP 在时间窗内的失败次数 */
export async function checkIpLimit(ip: string | null): Promise<IpLimitState> {
  const max = ipMaxAttempts();
  if (!ip) return { limited: false, failCount: 0, max };

  const since = new Date(Date.now() - ipWindowMinutes() * 60 * 1000);
  const failCount = await countRecentFailures(ip, since);
  return { limited: isIpLimited(failCount, max), failCount, max };
}
