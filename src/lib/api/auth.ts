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

const DEV_SECRET = "cinecloud-dev-secret";
const TTL_SECONDS = 8 * 60 * 60;

let cachedSecret: string | null = null;

/**
 * 密钥按需读取：生产环境缺少配置时在第一次签发令牌时报错，
 * 而不是在模块加载时抛出（避免构建期因为没配环境变量而失败）。
 */
function secret(): string {
  if (cachedSecret) return cachedSecret;
  const value = process.env.AUTH_SECRET?.trim();
  if (!value) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("缺少 AUTH_SECRET：生产环境必须配置随机密钥（见 .env.example）");
    }
    cachedSecret = DEV_SECRET;
    return cachedSecret;
  }
  cachedSecret = value;
  return cachedSecret;
}

/** 退出登录写入操作日志，令牌校验时查一次（请求之间不共享内存） */
const REVOKE_ACTION = "登出令牌";

function sign(content: string): string {
  return createHmac("sha256", secret()).update(content).digest("base64url");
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
    return payload;
  } catch {
    return null;
  }
}

/** 令牌吊销：写一条“登出令牌”日志，校验时查到即视为失效 */
export async function revokeToken(token: string | null | undefined): Promise<void> {
  const payload = parseToken(token);
  if (!payload) return;
  const exists = await prisma.sysOperationLog.findFirst({ where: { action: REVOKE_ACTION, params: payload.jti } });
  if (exists) return;
  await prisma.sysOperationLog.create({
    data: { userId: payload.userId, module: "auth", action: REVOKE_ACTION, params: payload.jti, result: 1 },
  });
}

/** 令牌是否已被吊销 */
export async function isRevoked(jti: string): Promise<boolean> {
  const row = await prisma.sysOperationLog.findFirst({ where: { action: REVOKE_ACTION, params: jti }, select: { logId: true } });
  return Boolean(row);
}

/** 从请求头取令牌；缺失或无效都按 401 处理 */
export async function requireToken(req: NextRequest): Promise<TokenPayload> {
  const payload = parseToken(req.headers.get("X-Token"));
  if (!payload) throw unauthorized();
  if (await isRevoked(payload.jti)) throw unauthorized();
  return payload;
}

/** 限定角色；管理员（9）默认拥有运营端的读权限 */
export async function requireRole(req: NextRequest, ...allowed: UserType[]): Promise<TokenPayload> {
  const payload = await requireToken(req);
  if (!allowed.includes(payload.userType)) throw forbidden();
  return payload;
}

/**
 * 角色 + 权限码双重校验：权限表（sys_role_permission）真正参与鉴权。
 * 未配置权限码时直接拒绝，避免「忘了授权」被当成放行。
 */
export async function requirePerm(req: NextRequest, permCode: string, ...allowed: UserType[]): Promise<TokenPayload> {
  const payload = await requireRole(req, ...allowed);

  const user = await prisma.sysUser.findUnique({
    where: { userId: payload.userId },
    include: { roles: { include: { role: { include: { permissions: true } } } } },
  });
  const granted = new Set(
    (user?.roles ?? []).flatMap((row) => row.role.permissions.map((item) => item.permId)),
  );
  const perm = await prisma.sysPermission.findFirst({ where: { permCode } });
  if (!perm || !granted.has(perm.permId)) throw forbidden("当前角色没有该操作权限");

  return payload;
}

/**
 * 观众端与员工端以令牌里的用户 ID 为准，禁止信任前端传入的 userId。
 */
export function tokenOf(req: NextRequest): Promise<TokenPayload> {
  return requireToken(req);
}

/** 在线用户信息（用于展示） */
export async function currentUser(payload: TokenPayload) {
  const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
  if (!user) throw unauthorized();
  return user;
}

/** 数据范围：运营端只能访问令牌所属影城；管理员（9）不受限 */
export function assertCinema(payload: TokenPayload, cinemaId: number, message = "只能访问本影城数据"): void {
  if (payload.userType === 9) return;
  if (payload.cinemaId !== cinemaId) throw forbidden(message);
}

/** 员工端只能查看本人数据；运营（2）与管理员（9）可查全员 */
export async function assertSelfEmployee(payload: TokenPayload, empId: number): Promise<void> {
  if (payload.userType === 2 || payload.userType === 9) return;
  const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
  const self = user?.phone ? await prisma.employee.findFirst({ where: { phone: user.phone } }) : null;
  if (!self || self.empId !== empId) throw forbidden("只能查看本人的员工数据");
}
