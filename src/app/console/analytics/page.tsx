import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/console/ui";
import { approvalRate, formatHours, slowestNode } from "@/lib/stats/analytics";

export const metadata: Metadata = {
  title: "效率分析",
};

type DefinitionRow = {
  name: string;
  started: bigint;
  approved: bigint;
  rejected: bigint;
  running: bigint;
  avg_hours: number | null;
};

type NodeRow = {
  node_name: string;
  count: bigint;
  avg_hours: number;
};

type OverviewRow = {
  finished: bigint;
  avg_hours: number | null;
};

const RANGES = [
  { days: 7, label: "近 7 天" },
  { days: 30, label: "近 30 天" },
  { days: 90, label: "近 90 天" },
];

async function AnalyticsBoard({ days }: { days: number }) {
  const session = await requirePermission("workflow");
  const tenantId = session.tenant.id;
  // 区间直接交给数据库算，避免在渲染里调 Date.now()（React 编译器的纯粹性规则会拦）
  const range = Prisma.sql`(now() AT TIME ZONE 'UTC') - make_interval(days => ${days})`;

  const [definitions, nodes, overview] = await Promise.all([
    prisma.$queryRaw<DefinitionRow[]>(Prisma.sql`
      SELECT d.name,
             count(*) FILTER (WHERE i.started_at >= ${range}) AS started,
             count(*) FILTER (WHERE i.status = 'APPROVED') AS approved,
             count(*) FILTER (WHERE i.status = 'REJECTED') AS rejected,
             count(*) FILTER (WHERE i.status = 'RUNNING') AS running,
             avg(extract(epoch FROM (i.ended_at - i.started_at)) / 3600)
               FILTER (WHERE i.ended_at IS NOT NULL) AS avg_hours
      FROM workflow_instances i
      JOIN workflow_definitions d ON d.id = i.definition_id
      WHERE i.tenant_id = ${tenantId} AND i.started_at >= ${range}
      GROUP BY d.name
      ORDER BY started DESC
    `),
    prisma.$queryRaw<NodeRow[]>(Prisma.sql`
      SELECT t.node_name,
             count(*) AS count,
             avg(extract(epoch FROM (t.completed_at - t.created_at)) / 3600) AS avg_hours
      FROM workflow_tasks t
      WHERE t.tenant_id = ${tenantId}
        AND t.status IN ('APPROVED', 'REJECTED')
        AND t.completed_at IS NOT NULL
        AND t.created_at >= ${range}
      GROUP BY t.node_name
      ORDER BY avg_hours DESC
      LIMIT 10
    `),
    prisma.$queryRaw<OverviewRow[]>(Prisma.sql`
      SELECT count(*) FILTER (WHERE ended_at IS NOT NULL) AS finished,
             avg(extract(epoch FROM (ended_at - started_at)) / 3600)
               FILTER (WHERE ended_at IS NOT NULL) AS avg_hours
      FROM workflow_instances
      WHERE tenant_id = ${tenantId} AND started_at >= ${range}
    `),
  ]);

  const stats = definitions.map((row) => ({
    name: row.name,
    started: Number(row.started),
    approved: Number(row.approved),
    rejected: Number(row.rejected),
    running: Number(row.running),
    avgHours: row.avg_hours === null ? null : Number(row.avg_hours),
  }));

  const nodeStats = nodes.map((row) => ({
    nodeName: row.node_name,
    count: Number(row.count),
    avgHours: Number(row.avg_hours),
  }));

  const totalStarted = stats.reduce((sum, item) => sum + item.started, 0);
  const totalApproved = stats.reduce((sum, item) => sum + item.approved, 0);
  const totalRejected = stats.reduce((sum, item) => sum + item.rejected, 0);
  const finished = Number(overview[0]?.finished ?? 0);
  const avgCycle = overview[0]?.avg_hours === null ? null : Number(overview[0]?.avg_hours ?? 0);
  const slowest = slowestNode(nodeStats);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="效率分析"
        description="看哪个流程慢、哪个节点卡。数据按发起时间落在所选区间内统计。"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/export/instances?days=${days}`}
              className="rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              导出数据 CSV
            </a>
            <div className="flex items-center gap-1 rounded-lg border border-line p-1 text-xs">
              {RANGES.map((range) => (
                <Link
                  key={range.days}
                  href={`/console/analytics?days=${range.days}`}
                  className={`rounded-md px-3 py-1.5 ${
                    range.days === days ? "bg-brand text-white" : "text-muted hover:bg-surface"
                  }`}
                >
                  {range.label}
                </Link>
              ))}
            </div>
          </div>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "发起量", value: totalStarted },
          { label: "办结量", value: finished },
          { label: "通过率", value: approvalRate({ approved: totalApproved, rejected: totalRejected }) === null ? "—" : `${approvalRate({ approved: totalApproved, rejected: totalRejected })}%` },
          { label: "平均办结时长", value: formatHours(avgCycle) },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-line bg-background p-4">
            <p className="text-xs text-muted">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{card.value}</p>
          </div>
        ))}
      </section>

      {slowest ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          最慢节点：<strong>{slowest.nodeName}</strong>，平均耗时 {formatHours(slowest.avgHours)}（
          {slowest.count} 次处理）。
        </p>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">按流程</h2>
        <div className="overflow-x-auto rounded-xl border border-line bg-background">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">流程</th>
                <th className="px-4 py-2 font-medium">发起</th>
                <th className="px-4 py-2 font-medium">通过</th>
                <th className="px-4 py-2 font-medium">驳回</th>
                <th className="px-4 py-2 font-medium">进行中</th>
                <th className="px-4 py-2 font-medium">通过率</th>
                <th className="px-4 py-2 font-medium">平均时长</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stats.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted">
                    这个区间内还没有发起记录。
                  </td>
                </tr>
              ) : (
                stats.map((row) => {
                  const rate = approvalRate(row);
                  return (
                    <tr key={row.name}>
                      <td className="px-4 py-3">{row.name}</td>
                      <td className="px-4 py-3">{row.started}</td>
                      <td className="px-4 py-3 text-emerald-600">{row.approved}</td>
                      <td className="px-4 py-3 text-red-600">{row.rejected}</td>
                      <td className="px-4 py-3 text-muted">{row.running}</td>
                      <td className="px-4 py-3">{rate === null ? "—" : `${rate}%`}</td>
                      <td className="px-4 py-3">{formatHours(row.avgHours)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">节点耗时</h2>
        <div className="overflow-x-auto rounded-xl border border-line bg-background">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">节点</th>
                <th className="px-4 py-2 font-medium">处理次数</th>
                <th className="px-4 py-2 font-medium">平均耗时</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {nodeStats.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-sm text-muted">
                    还没有已处理的节点记录。
                  </td>
                </tr>
              ) : (
                nodeStats.map((row) => (
                  <tr key={row.nodeName}>
                    <td className="px-4 py-3">{row.nodeName}</td>
                    <td className="px-4 py-3">{row.count}</td>
                    <td className="px-4 py-3">{formatHours(row.avgHours)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">
          节点耗时 = 待办生成到处理完成的时间，反映「人」的等待，不含系统耗时。
        </p>
      </section>
    </div>
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const params = await searchParams;
  const days = [7, 30, 90].includes(Number(params.days)) ? Number(params.days) : 30;

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <AnalyticsBoard days={days} />
    </Suspense>
  );
}
