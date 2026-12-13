import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http/api";
import { runTaskReminders } from "@/lib/workflow/reminders";
import { pruneLoginAttempts } from "@/lib/auth/login-attempt";
import { pruneExpiredSessions } from "@/lib/auth/session";

/**
 * 定时任务入口：扫描超时待办并催办。
 *
 * 由服务器 cron 每 30 分钟调用一次，用 JOBS_TOKEN 保护；
 * 未配置 token 时返回 404，避免暴露一个可被外部触发的写接口。
 *
 * 注意：必须读 headers()，否则提前返回的分支会让路由被预渲染成静态响应。
 */
export async function POST() {
  const headerList = await headers();
  const token = process.env.JOBS_TOKEN?.trim();
  if (!token) return apiError(404, "Not Found");

  const authorization = headerList.get("authorization") ?? "";
  const provided = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (provided !== token) return apiError(401, "Unauthorized");

  const summary = await runTaskReminders();

  // 顺手清理历史流水，避免这两张表无限增长
  const [prunedAttempts, prunedSessions] = await Promise.all([
    pruneLoginAttempts(30),
    pruneExpiredSessions(7),
  ]);

  return NextResponse.json({
    ok: true,
    ...summary,
    prunedAttempts,
    prunedSessions,
    at: new Date().toISOString(),
  });
}

export async function GET() {
  return apiError(405, "请用 POST 调用");
}
