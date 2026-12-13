import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { forbidden, unauthorized } from "./result";

/** 用户类型：1 观众 / 2 运营 / 3 员工 / 9 管理员 */
export type UserType = 1 | 2 | 3 | 9;

export type TokenPayload = {
  jti: string;
  userId: number;
  userType: UserType;
  cinemaId: number | null;
  exp: number;
};

const SECRET = process.env.AUTH_SECRET ?? "cinecloud-dev-secret";
const TTL_SECONDS = 8 * 60 * 60;

/** 退出登录后即刻失效：内存吊销表（本地单进程部署足够） */
const revoked = new Set<string>();

function sign(content: string): string {
  return createHmac("sha256", SECRET).update(content).digest("base64url");
}

export function issueToken(input: { userId: number; userType: UserType; cinemaId: number | null }): string {
  const payload: TokenPayload = {
    jti: randomUUID(),
    userId: input.userId,
    userType: input.userType,
    cinemaId: input.cinemaId,
    exp: Math.floor(Date.now() / 1000) + TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function parseToken(token: string | null | undefined): TokenPayload | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as TokenPayload;
    if (payload.exp * 1000 < Date.now()) return null;
    if (revoked.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeToken(token: string | null | undefined): void {
  const payload = parseToken(token);
  if (payload) revoked.add(payload.jti);
}

/** 从请求头取令牌；缺失或无效都按 401 处理 */
export function requireToken(req: NextRequest): TokenPayload {
  const payload = parseToken(req.headers.get("X-Token"));
  if (!payload) throw unauthorized();
  return payload;
}

/** 限定角色；管理员（9）默认拥有运营端的读权限 */
export function requireRole(req: NextRequest, ...allowed: UserType[]): TokenPayload {
  const payload = requireToken(req);
  if (!allowed.includes(payload.userType)) throw forbidden();
  return payload;
}

/**
 * 观众端与员工端以令牌里的用户 ID 为准，禁止信任前端传入的 userId。
 */
export function tokenOf(req: NextRequest): TokenPayload {
  return requireToken(req);
}

/** 在线用户信息（用于展示） */
export async function currentUser(payload: TokenPayload) {
  const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
  if (!user) throw unauthorized();
  return user;
}
