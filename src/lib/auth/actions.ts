"use server";

import { compare } from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { checkLoginLock } from "./lockout";
import { checkIpLimit, ipWindowMinutes } from "./ip-limit";
import { recordLoginAttempt } from "./login-attempt";
import { getRequestContext } from "@/lib/http/request";
import { createSession, destroySession, getSession } from "./session";

export type LoginState = { error: string; email?: string };

const loginSchema = z.object({
  email: z.string().trim().min(1, "请输入邮箱").email("邮箱格式不正确"),
  password: z.string().min(6, "密码至少 6 位"),
  tenant: z.string().trim().optional(),
});

const INVALID = "账号或密码不正确";

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    tenant: formData.get("tenant") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }

  const { email, password, tenant } = parsed.data;

  const { ip, userAgent } = await getRequestContext();

  // 先按 IP 拦一道：账号锁定拦不住「换账号撞库」
  const ipState = await checkIpLimit(ip);
  if (ipState.limited) {
    return {
      error: `登录尝试过于频繁，请 ${ipWindowMinutes()} 分钟后再试`,
      email,
    };
  }

  const users = await prisma.user.findMany({
    where: {
      email: email.toLowerCase(),
      ...(tenant ? { tenant: { code: tenant } } : {}),
    },
    include: { tenant: true },
    orderBy: { createdAt: "asc" },
  });

  const candidate = users.find(
    (user) => user.status === "ACTIVE" && user.tenant.status === "ACTIVE",
  );

  if (!candidate) {
    const known = users[0];

    // 账号或租户被停用时给出明确原因；只有密码正确才提示，避免对陌生人泄露账号状态
    if (known && (await compare(password, known.passwordHash))) {
      const reason =
        known.tenant.status !== "ACTIVE"
          ? "该学校已停用，请联系平台管理员"
          : "该账号已被停用，请联系管理员";
      await recordAudit({
        tenantId: known.tenantId,
        userId: known.id,
        action: "LOGIN_FAILED",
        resource: "session",
        detail: { email, reason: "账号不可用" },
      });
      await recordLoginAttempt({ ip, email, success: false });
      return { error: reason, email };
    }

    if (known) {
      await recordAudit({
        tenantId: known.tenantId,
        userId: known.id,
        action: "LOGIN_FAILED",
        resource: "session",
        detail: { email, reason: "账号不可用" },
      });
    }
    await recordLoginAttempt({ ip, email, success: false });
    return { error: INVALID, email };
  }

  // 连续失败达到阈值直接锁定，不再做密码比对——避免继续被暴力尝试
  const lock = await checkLoginLock(candidate.tenantId, candidate.id);
  if (lock.locked) {
    await recordLoginAttempt({ ip, email, success: false });
    return {
      error: `尝试次数过多，请在 ${lock.remainingMinutes} 分钟后重试`,
      email,
    };
  }

  const passwordMatches = await compare(password, candidate.passwordHash);
  if (!passwordMatches) {
    await recordLoginAttempt({ ip, email, success: false });
    await recordAudit({
      tenantId: candidate.tenantId,
      userId: candidate.id,
      action: "LOGIN_FAILED",
      resource: "session",
      detail: { email, reason: "密码错误" },
    });
    return { error: INVALID, email };
  }

  await recordLoginAttempt({ ip, email, success: true });
  // 记录设备信息：账号安全页要能显示「在哪台设备登录的」
  await createSession(candidate.id, candidate.tenantId, {
    ip: ip ?? undefined,
    userAgent: userAgent ?? undefined,
  });
  await prisma.user.update({
    where: { id: candidate.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAudit({
    tenantId: candidate.tenantId,
    userId: candidate.id,
    action: "LOGIN",
    resource: "session",
    resourceId: candidate.id,
    detail: { email },
  });

  redirect("/console");
}

export async function logoutAction() {
  const session = await getSession();

  await destroySession();

  if (session) {
    await recordAudit({
      tenantId: session.tenant.id,
      userId: session.user.id,
      action: "LOGOUT",
      resource: "session",
      resourceId: session.user.id,
    });
  }

  redirect("/login");
}
