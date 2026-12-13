import { headers } from "next/headers";

export type RequestContext = { ip: string | null; userAgent: string | null };

/**
 * 规整 IP：IPv4 映射的 IPv6（::ffff:127.0.0.1）显示成 127.0.0.1，
 * 否则账号安全页里会出现一串看不懂的冒号。
 */
export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("::ffff:")) return value.slice("::ffff:".length);
  return value;
}

/**
 * 取请求的 IP 与 UA。
 * 生产环境经过 Nginx 反代，真实 IP 在 x-forwarded-for 的第一段。
 */
export async function getRequestContext(): Promise<RequestContext> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const ip = normalizeIp(forwarded?.split(",")[0] ?? headerList.get("x-real-ip"));
    const userAgent = headerList.get("user-agent")?.slice(0, 200) ?? null;
    return { ip, userAgent };
  } catch {
    // 在非请求上下文（如构建期）调用时不要抛错
    return { ip: null, userAgent: null };
  }
}
