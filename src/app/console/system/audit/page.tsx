import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { scopedUserIds } from "@/lib/auth/scope";
import { AUDIT_LABELS, type AuditAction } from "@/lib/audit";
import { EmptyState, PageHeader, fieldClass as inputClass } from "@/components/console/ui";

export const metadata: Metadata = {
  title: "审计日志",
};


const ACTION_OPTIONS = Object.entries(AUDIT_LABELS) as [AuditAction, string][];

/** 查询逻辑放在组件外：渲染期不直接调用 Date.now() 这类非纯函数 */
async function fetchLogs(params: {
  tenantId: string;
  action?: string;
  q?: string;
  days?: string;
  allowedUserIds?: string[] | null;
}) {
  const { tenantId, action, q, days, allowedUserIds } = params;

  const sinceDays = Number(days ?? "30");
  const since = Number.isFinite(sinceDays) && sinceDays > 0 ? new Date(Date.now() - sinceDays * 86400000) : null;

  return prisma.auditLog.findMany({
    where: {
      tenantId,
      // 数据范围受限时，只能看到范围内用户产生的操作；
      // 范围外的记录（含无操作人的系统记录）一律不展示
      ...(allowedUserIds ? { userId: { in: allowedUserIds } } : {}),
      ...(action ? { action } : {}),
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(q
        ? {
            OR: [
              { user: { name: { contains: q, mode: "insensitive" as const } } },
              { user: { email: { contains: q, mode: "insensitive" as const } } },
              { resourceId: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true, email: true } } },
  });
}

async function AuditList({ action, q, days }: { action?: string; q?: string; days?: string }) {
  const session = await requirePermission("system");
  const allowedUserIds = await scopedUserIds(session);
  const logs = await fetchLogs({ tenantId: session.tenant.id, action, q, days, allowedUserIds });

  return (
    <div className="space-y-6">
      <PageHeader
        title="审计日志"
        description="记录登录、账号与权限变更、事项与流程操作。最多展示最近 100 条，完整记录可导出。"
        actions={
          <a
            href={`/api/export/audit?days=${days ?? "30"}`}
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            导出 CSV
          </a>
        }
      />

      <form className="flex flex-wrap items-center gap-3" action="/console/system/audit">
        <select name="action" defaultValue={action ?? ""} className={inputClass}>
          <option value="">全部动作</option>
          {ACTION_OPTIONS.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={q ?? ""} placeholder="搜索操作人或对象" className={`${inputClass} w-52`} />
        <select name="days" defaultValue={days ?? "30"} className={inputClass}>
          <option value="1">最近 1 天</option>
          <option value="7">最近 7 天</option>
          <option value="30">最近 30 天</option>
          <option value="0">全部时间</option>
        </select>
        <button
          type="submit"
          className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          筛选
        </button>
        <Link href="/console/system/audit" className="text-xs text-muted hover:text-foreground">
          重置
        </Link>
      </form>

      {logs.length === 0 ? (
        <EmptyState title="没有符合条件的记录" description="放宽时间范围，或清空筛选条件再试。" />
      ) : (
        <ul className="space-y-2">
          {logs.map((log) => (
            <li key={log.id} className="rounded-xl border border-line bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
                    {AUDIT_LABELS[log.action as AuditAction] ?? log.action}
                  </span>
                  <span className="text-sm font-medium">
                    {log.user ? `${log.user.name}（${log.user.email}）` : "未知操作人"}
                  </span>
                  <span className="text-xs text-muted">{log.resource}</span>
                  {log.resourceId ? (
                    <span className="max-w-48 truncate text-xs text-muted">{log.resourceId}</span>
                  ) : null}
                </div>
                <time className="text-xs text-muted">
                  {new Date(log.createdAt).toLocaleString("zh-CN", { hour12: false })}
                </time>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>IP：{log.ip ?? "—"}</span>
                {log.detail ? (
                  <details className="min-w-0">
                    <summary className="cursor-pointer text-brand">查看详情</summary>
                    <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-surface p-3 text-[11px] leading-5">
                      {JSON.stringify(log.detail, null, 2)}
                    </pre>
                  </details>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; q?: string; days?: string }>;
}) {
  const { action, q, days } = await searchParams;
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <AuditList action={action} q={q} days={days} />
    </Suspense>
  );
}
