import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { connection } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "./constants";

export type SessionRole = {
  code: string;
  name: string;
  dataScope: "ALL" | "DEPARTMENT" | "DEPARTMENT_AND_CHILDREN" | "SELF";
};

type SessionRow = {
  session_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  department_id: string | null;
  tenant_id: string;
  tenant_code: string;
  tenant_name: string;
  roles: { code: string; name: string; scope: string }[];
  permissions: string[];
};

export type SessionUser = {
  sessionId: string;
  tenant: { id: string; code: string; name: string };
  user: { id: string; name: string; email: string; departmentId: string | null };
  roles: SessionRole[];
  permissions: string[];
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: string,
  tenantId: string,
  meta?: { ip?: string; userAgent?: string },
) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      tenantId,
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    },
  });

  const store = await cookies();
  // 纯 HTTP 部署（用 IP 访问）时必须关掉 Secure，否则浏览器会丢弃 Cookie。
  // 配好 HTTPS 后把 COOKIE_SECURE 设为 true。
  const secure =
    process.env.COOKIE_SECURE === "true"
      ? true
      : process.env.COOKIE_SECURE === "false"
        ? false
        : process.env.NODE_ENV === "production";

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return token;
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  // 先声明请求时渲染：不写的话，Next 会在预渲染阶段跑这里的数据库查询与日期反序列化，
  // 报 unstable value 并把整段作废（日志刷屏 + 多一次无用渲染）。
  // 在服务端动作里调用时，connection() 是空操作。
  await connection();
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  // Prisma 的嵌套 include 会按关系层级各发一条 SQL，会话解析因此要往返 7 次。
  // 这是每个请求都要走的热路径，改成一条 JOIN 查询，聚合成一行。
  const rows = await prisma.$queryRaw<SessionRow[]>(Prisma.sql`
    SELECT
      s.id            AS session_id,
      u.id            AS user_id,
      u.name          AS user_name,
      u.email         AS user_email,
      u.department_id AS department_id,
      t.id            AS tenant_id,
      t.code          AS tenant_code,
      t.name          AS tenant_name,
      COALESCE(
        jsonb_agg(DISTINCT jsonb_build_object('code', r.code, 'name', r.name, 'scope', r.data_scope))
          FILTER (WHERE r.id IS NOT NULL),
        '[]'::jsonb
      ) AS roles,
      COALESCE(array_agg(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
    FROM sessions s
    JOIN users u   ON u.id = s.user_id
    JOIN tenants t ON t.id = u.tenant_id
    LEFT JOIN user_roles ur       ON ur.user_id = u.id
    LEFT JOIN roles r             ON r.id = ur.role_id
    LEFT JOIN role_permissions rp ON rp.role_id = r.id
    LEFT JOIN permissions p       ON p.id = rp.permission_id
    WHERE s.token_hash = ${hashToken(token)}
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND u.status = 'ACTIVE'
      AND t.status = 'ACTIVE'
    GROUP BY s.id, u.id, u.name, u.email, u.department_id, t.id, t.code, t.name
  `);

  const row = rows[0];
  if (!row) return null;

  return {
    sessionId: row.session_id,
    tenant: { id: row.tenant_id, code: row.tenant_code, name: row.tenant_name },
    user: {
      id: row.user_id,
      name: row.user_name,
      email: row.user_email,
      departmentId: row.department_id,
    },
    roles: row.roles.map((role) => ({
      code: role.code,
      name: role.name,
      dataScope: role.scope as SessionRole["dataScope"],
    })),
    permissions: [...row.permissions].sort(),
  };
});

/**
 * 轻量会话校验：只回答「这个 token 现在还有效吗」。
 *
 * 给 proxy 用——每个控制台请求都要跑一次，所以只查必要字段、不做权限聚合。
 * 条件里包含用户与租户状态：停用的账号/租户即使 cookie 还在也当无效处理。
 */
export async function validateSessionToken(
  token: string,
): Promise<{ userId: string; tenantId: string } | null> {
  const rows = await prisma.$queryRaw<
    { id: string; user_id: string; tenant_id: string }[]
  >(Prisma.sql`
    SELECT s.id, s.user_id, u.tenant_id
    FROM sessions s
    JOIN users u   ON u.id = s.user_id
    JOIN tenants t ON t.id = u.tenant_id
    WHERE s.token_hash = ${hashToken(token)}
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND u.status = 'ACTIVE'
      AND t.status = 'ACTIVE'
    LIMIT 1
  `);

  const row = rows[0];
  return row ? { userId: row.user_id, tenantId: row.tenant_id } : null;
}

/**
 * 清理过期/已撤销的会话记录。
 *
 * 会话表每天都在长，不清理会一直膨胀；定时任务里每天跑一次即可。
 */
export async function pruneExpiredSessions(days = 7): Promise<number> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const result = await prisma.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: cutoff } }, { revokedAt: { lt: cutoff } }] },
  });
  return result.count;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  store.delete(SESSION_COOKIE);
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

/** 具备指定权限码才放行，否则退回工作台 */
export async function requirePermission(code: string): Promise<SessionUser> {
  const session = await requireSession();
  if (!session.permissions.includes(code)) {
    redirect("/console");
  }
  return session;
}
