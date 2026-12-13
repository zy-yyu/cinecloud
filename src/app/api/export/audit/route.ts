import { getSession } from "@/lib/auth/session";
import { scopedUserIds } from "@/lib/auth/scope";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/http/api";
import { csvResponse, toCsv } from "@/lib/export/csv";
import { AUDIT_LABELS, recordAudit, type AuditAction } from "@/lib/audit";

/** 导出最近 N 天的审计日志（默认 30 天，最多 90 天） */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "未登录");
  if (!session.permissions.includes("system")) return apiError(403, "没有系统管理权限");

  const url = new URL(request.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? "30") || 30, 1), 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const allowed = await scopedUserIds(session);
  const logs = await prisma.auditLog.findMany({
    where: {
      tenantId: session.tenant.id,
      createdAt: { gte: since },
      ...(allowed ? { userId: { in: allowed } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 20000,
    select: {
      action: true,
      resource: true,
      resourceId: true,
      ip: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
    },
  });

  const rows = logs.map((log) => [
    log.createdAt.toISOString().slice(0, 19).replace("T", " "),
    AUDIT_LABELS[log.action as AuditAction] ?? log.action,
    log.user?.name ?? "—",
    log.user?.email ?? "—",
    log.resource,
    log.resourceId ?? "",
    log.ip ?? "",
  ]);

  const csv = toCsv(["时间(UTC)", "动作", "操作人", "账号", "对象", "对象 ID", "IP"], rows);
  const filename = `audit-${session.tenant.code}-${days}d-${new Date().toISOString().slice(0, 10)}.csv`;

  // 导出属于「把数据带出租户」，必须留痕
  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "EXPORT_DATA",
    resource: "audit",
    detail: { days },
  });

  return csvResponse(filename, csv);
}
