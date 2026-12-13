import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { scopedUserIds } from "@/lib/auth/scope";
import { Prisma } from "@/generated/prisma/client";
import { buildDailySeries, formatDuration, growthRate } from "@/lib/stats/overview";

export const metadata: Metadata = {
  title: "工作台",
};

const DAY_MS = 24 * 60 * 60 * 1000;

const STATUS_LABEL: Record<string, string> = {
  RUNNING: "审批中",
  APPROVED: "已通过",
  REJECTED: "已驳回",
  CANCELED: "已撤销",
};

function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "up" | "down" | "flat";
}) {
  const hintTone =
    tone === "up" ? "text-emerald-600" : tone === "down" ? "text-red-500" : "text-muted";

  return (
    <div className="rounded-xl border border-line bg-background p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {hint ? <p className={`mt-1 text-xs ${hintTone}`}>{hint}</p> : null}
    </div>
  );
}

function TrendChart({ points }: { points: { label: string; count: number }[] }) {
  const max = Math.max(...points.map((point) => point.count), 1);
  const CHART_HEIGHT = 96;

  return (
    <div className="flex items-end gap-1.5" style={{ height: CHART_HEIGHT + 28 }}>
      {points.map((point, index) => {
        // 用像素高度：百分比高度在没有固定高度的 flex 子项里不生效，柱子会塌成 0
        const height = Math.max(Math.round((point.count / max) * CHART_HEIGHT), point.count > 0 ? 4 : 2);

        return (
          <div
            key={point.label}
            // min-w-0：不给最小宽度，日期标签会把 14 根柱子撑出屏幕（手机上整页横向溢出）
            className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[10px] text-muted opacity-0 transition-opacity group-hover:opacity-100">
              {point.count}
            </span>
            <div
              className="w-full rounded-t bg-brand/70 transition-colors group-hover:bg-brand"
              style={{ height }}
              title={`${point.label}：${point.count} 条`}
            />
            {/* 小屏只显示三分之一的日期，避免 14 个标签把柱子挤爆 */}
            <span
              className={`whitespace-nowrap text-[10px] text-muted ${
                index % 3 === 0 ? "" : "hidden sm:inline"
              }`}
            >
              {point.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function RankList({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: { name: string; count: number }[];
  empty: string;
}) {
  const max = Math.max(...rows.map((row) => row.count), 1);

  return (
    <div className="rounded-xl border border-line bg-background p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-xs text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center gap-3">
              <span className="w-28 shrink-0 truncate text-xs text-muted" title={row.name}>
                {row.name}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                <span
                  className="block h-full rounded-full bg-brand/60"
                  style={{ width: `${(row.count / max) * 100}%` }}
                />
              </span>
              <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function Dashboard() {
  const session = await requireSession();
  const tenantId = session.tenant.id;

  const now = new Date();
  const windowStart = new Date(now.getTime() - 13 * DAY_MS);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));

  // 数据范围：部门级管理员只统计自己范围内发起的申请
  const allowed = await scopedUserIds(session);
  const scopeWhere = allowed ? { initiatorId: { in: allowed } } : {};

  // 聚合在数据库里做：早期版本把 14 天的实例全拉回来再在 JS 里分组，
  // 数据量一大（2 万流程）就要传上千行对象，页面 p95 直接翻倍。
  const scopeSql = allowed ? Prisma.sql`AND initiator_id = ANY(${allowed})` : Prisma.empty;

  const [dailyRows, statusRows, workflowRows, deptRows, monthCount, prevMonthCount, myPending, avgRow] =
    await Promise.all([
      prisma.$queryRaw<{ day: Date; count: bigint }[]>`
        SELECT date_trunc('day', started_at) AS day, count(*) AS count
        FROM workflow_instances
        WHERE tenant_id = ${tenantId} AND started_at >= ${windowStart} ${scopeSql}
        GROUP BY 1 ORDER BY 1
      `,
      prisma.$queryRaw<{ status: string; count: bigint }[]>`
        SELECT status::text AS status, count(*) AS count
        FROM workflow_instances
        WHERE tenant_id = ${tenantId} AND started_at >= ${windowStart} ${scopeSql}
        GROUP BY 1
      `,
      prisma.$queryRaw<{ name: string; count: bigint }[]>`
        SELECT d.name AS name, count(*) AS count
        FROM workflow_instances i
        JOIN workflow_definitions d ON d.id = i.definition_id
        WHERE i.tenant_id = ${tenantId} AND i.started_at >= ${windowStart}
          ${allowed ? Prisma.sql`AND i.initiator_id = ANY(${allowed})` : Prisma.empty}
        GROUP BY 1 ORDER BY count DESC, name ASC LIMIT 5
      `,
      prisma.$queryRaw<{ name: string; count: bigint }[]>`
        SELECT COALESCE(dept.name, '未分配部门') AS name, count(*) AS count
        FROM workflow_instances i
        JOIN users u ON u.id = i.initiator_id
        LEFT JOIN departments dept ON dept.id = u.department_id
        WHERE i.tenant_id = ${tenantId} AND i.started_at >= ${windowStart}
          ${allowed ? Prisma.sql`AND i.initiator_id = ANY(${allowed})` : Prisma.empty}
        GROUP BY 1 ORDER BY count DESC, name ASC LIMIT 5
      `,
      prisma.workflowInstance.count({
        where: { tenantId, startedAt: { gte: monthStart }, ...scopeWhere },
      }),
      prisma.workflowInstance.count({
        where: { tenantId, startedAt: { gte: prevMonthStart, lt: monthStart }, ...scopeWhere },
      }),
      prisma.workflowTask.count({ where: { tenantId, assigneeId: session.user.id, status: "PENDING" } }),
      // 平均时长同样交给数据库算，避免把上千行任务传回应用层
      prisma.$queryRaw<{ avg_hours: number | null }[]>`
        SELECT avg(extract(epoch FROM (completed_at - created_at)) / 3600) AS avg_hours
        FROM workflow_tasks
        WHERE tenant_id = ${tenantId}
          AND status IN ('APPROVED', 'REJECTED')
          AND completed_at >= ${new Date(now.getTime() - 30 * DAY_MS)}
      `,
    ]);

  const daily = buildDailySeries(
    dailyRows.map((row) => ({ day: row.day, count: Number(row.count) })),
    14,
    now,
  );
  const recentTotal = daily.reduce((sum, point) => sum + point.count, 0);
  const avgHoursRaw = avgRow[0]?.avg_hours;
  const avgHours = avgHoursRaw === null || avgHoursRaw === undefined ? null : Number(avgHoursRaw);
  const growth = growthRate(monthCount, prevMonthCount);

  const statusCounts: Record<string, number> = {};
  let statusTotal = 0;
  for (const row of statusRows) {
    const count = Number(row.count);
    statusCounts[row.status] = count;
    statusTotal += count;
  }
  statusTotal = Math.max(statusTotal, 1);

  const workflowTop = workflowRows.map((row) => ({ name: row.name, count: Number(row.count) }));
  const departmentTop = deptRows.map((row) => ({ name: row.name, count: Number(row.count) }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="工作台"
        description={`欢迎回来，${session.user.name}。数据来自你可见的范围${allowed ? "（本部门及下级）" : "（全租户）"}。`}
        actions={
          <>
            <Link
              href="/console/hall"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              去办事大厅
            </Link>
            <Link
              href="/console/workflow"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              处理待办
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="本月申请"
          value={String(monthCount)}
          hint={
            growth === null
              ? prevMonthCount === 0 ? "上月无数据" : undefined
              : `环比上月 ${growth >= 0 ? "+" : ""}${growth.toFixed(0)}%`
          }
          tone={growth === null ? "flat" : growth >= 0 ? "up" : "down"}
        />
        <StatCard label="待我处理" value={String(myPending)} hint={myPending > 0 ? "点右上「处理待办」" : "暂无积压"} />
        <StatCard
          label="平均审批时长"
          value={formatDuration(avgHours)}
          hint="近 30 天已完成待办"
        />
        <StatCard label="近 14 天申请" value={String(recentTotal)} hint={`日均 ${(recentTotal / 14).toFixed(1)} 条`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-background p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">申请趋势</h2>
            <span className="text-xs text-muted">近 14 天</span>
          </div>
          <div className="mt-4">
            <TrendChart points={daily} />
          </div>
        </div>

        <div className="rounded-xl border border-line bg-background p-5">
          <h2 className="text-sm font-semibold">状态分布</h2>
          <div className="mt-4 space-y-2">
            {Object.keys(STATUS_LABEL).map((status) => {
              const count = statusCounts[status] ?? 0;
              return (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 text-xs text-muted">{STATUS_LABEL[status]}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                    <span
                      className="block h-full rounded-full bg-brand/60"
                      style={{ width: `${(count / statusTotal) * 100}%` }}
                    />
                  </span>
                  <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RankList title="流程使用 Top 5" rows={workflowTop} empty="近 14 天还没有发起过申请" />
        <RankList title="部门申请量 Top 5" rows={departmentTop} empty="近 14 天还没有发起过申请" />
      </div>

      <div className="rounded-xl border border-line bg-background p-5">
        <h2 className="text-sm font-semibold">当前身份</h2>
        <div className="mt-3 grid gap-3 text-xs text-muted sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-[11px]">租户</p>
            <p className="mt-0.5 text-sm text-foreground">{session.tenant.name}</p>
          </div>
          <div>
            <p className="text-[11px]">角色</p>
            <p className="mt-0.5 text-sm text-foreground">
              {session.roles.map((role) => role.name).join("、") || "无"}
            </p>
          </div>
          <div>
            <p className="text-[11px]">权限数</p>
            <p className="mt-0.5 text-sm text-foreground">{session.permissions.length}</p>
          </div>
          <div>
            <p className="text-[11px]">账号</p>
            <p className="mt-0.5 truncate text-sm text-foreground">{session.user.email}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ConsolePage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line/40" />}>
      <Dashboard />
    </Suspense>
  );
}
