"use server";

import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { readSmtpConfig, sendMail } from "@/lib/mail/smtp";
import { countRecentRequests, issueResetToken, resetMaxPerHour, resetTtlMinutes, withinQuota } from "@/lib/auth/reset-token";

export type ForgotState = { done?: boolean; message?: string; error?: string };

const GENERIC = "如果该邮箱已注册，我们会发送一封包含重置链接的邮件，请查收（含垃圾箱）。";

async function baseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "http");
  return `${proto}://${host}`;
}

/**
 * 申请重置密码。
 * 无论邮箱是否存在都返回同一句话：不能让人拿这个接口探测账号是否注册。
 */
export async function requestResetAction(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { error: "请输入有效的邮箱地址" };
  }

  const user = await prisma.user.findFirst({
    where: { email, status: "ACTIVE", tenant: { status: "ACTIVE" } },
    select: { id: true, tenantId: true, email: true },
  });

  if (!user) {
    // 不存在也装作成功，避免账号枚举
    return { done: true, message: GENERIC };
  }

  if (!withinQuota(await countRecentRequests(user.id), resetMaxPerHour())) {
    return { done: true, message: GENERIC };
  }

  const token = await issueResetToken(user.id);
  const link = `${await baseUrl()}/reset-password?token=${token}`;

  await recordAudit({
    tenantId: user.tenantId,
    userId: user.id,
    action: "PASSWORD_RESET",
    resource: "user",
    resourceId: user.email,
    detail: { step: "request" },
  });

  if (readSmtpConfig()) {
    const redirectTo = process.env.MAIL_REDIRECT_TO?.trim();
    const to = redirectTo || user.email;
    const subject = redirectTo ? `[→ ${user.email}] 重置密码` : "重置你的密码";

    try {
      await sendMail({
        from: "",
        to,
        subject,
        text: [
          "你（或他人）在智影云 CineCloud 申请重置密码。",
          "",
          `重置链接（${resetTtlMinutes()} 分钟内有效，仅可使用一次）：`,
          link,
          "",
          "如果这不是你本人操作，忽略本邮件即可，密码不会改变。",
        ].join("\n"),
      });
    } catch (error) {
      console.error("[mail] 重置密码邮件发送失败", (error as Error).message);
    }
  } else {
    console.warn("[mail] 未配置 SMTP，重置链接无法投递：", user.email);
  }

  return { done: true, message: GENERIC };
}
