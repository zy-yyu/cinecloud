import { statusLabel } from "@/lib/workflow/status";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { TaskActions } from "@/components/workflow/task-actions";
import { PageHeader } from "@/components/console/ui";

export const metadata: Metadata = {
  title: "流程管理",
};

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "APPROVED"
      ? "bg-emerald-50 text-emerald-600"
      : status === "REJECTED"
        ? "bg-red-50 text-red-600"
        : "bg-brand-soft text-brand";
  return <span className={`rounded-full px-2.5 py-1 text-xs ${tone}`}>{statusLabel(status) ?? status}</span>;
}

/** 待办挂了多少小时（不足阈值返回 0） */
function overdueHours(createdAt: Date, now: Date): number {
  const hours = Math.floor((now.getTime() - createdAt.getTime()) / 3_600_000);
  const threshold = Number(process.env.TASK_REMIND_HOURS ?? "24");
  return hours >= threshold ? hours : 0;
}

async function WorkflowBoard() {
  const session = await requirePermission("workflow");
  const now = new Date();

  const [pendingTasks, handledTasks] = await Promise.all([
    prisma.workflowTask.findMany({
      where: { tenantId: session.tenant.id, assigneeId: session.user.id, status: "PENDING" },
      include: { instance: { include: { initiator: true, definition: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.workflowTask.findMany({
      where: { tenantId: session.tenant.id, assigneeId: session.user.id, status: { not: "PENDING" } },
      include: { instance: { include: { initiator: true, definition: true } } },
      orderBy: { completedAt: "desc" },
      take: 8,
    }),
  ]);

  // 会签进度：同一实例同一节点下，已通过数与总数
  const progressPairs = pendingTasks.map((task) => ({ instanceId: task.instanceId, nodeId: task.nodeId }));
  const grouped = progressPairs.length
    ? await prisma.workflowTask.groupBy({
        by: ["instanceId", "nodeId", "status"],
        where: { tenantId: session.tenant.id, OR: progressPairs },
        _count: { _all: true },
      })
    : [];

  const progressOf = (instanceId: string, nodeId: string) => {
    const rows = grouped.filter((row) => row.instanceId === instanceId && row.nodeId === nodeId);
    const total = rows.reduce((sum, row) => sum + row._count._all, 0);
    const approved = rows
      .filter((row) => row.status === "APPROVED")
      .reduce((sum, row) => sum + row._count._all, 0);
    return { approved, total };
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="流程管理"
        description="这里只显示分派给你的待办与已处理的记录。"
        actions={
          <Link
            href="/console/workflow/all"
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            全部申请
          </Link>
        }
      />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">我的待办（{pendingTasks.length}）</h2>
        {pendingTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            暂时没有待办。
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {pendingTasks.map((task) => (
              <article key={task.id} className="rounded-xl border border-line bg-background p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">{task.instance.definition.name}</h3>
                    <p className="mt-1 text-xs text-muted">
                      发起人 {task.instance.initiator.name} · 节点 {task.nodeName}
                    </p>
                    {overdueHours(task.createdAt, now) > 0 ? (
                      <p className="mt-1 text-xs text-amber-600">
                        已等待 {overdueHours(task.createdAt, now)} 小时
                        {task.remindedAt ? " · 已催办" : ""}
                      </p>
                    ) : null}
                  </div>
                  <StatusBadge status={task.instance.status} />
                </div>
                <TaskActions taskId={task.id} progress={progressOf(task.instanceId, task.nodeId)} />
                <Link
                  href={`/console/workflow/${task.instanceId}`}
                  className="mt-3 inline-block text-xs text-brand"
                >
                  查看详情 →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">已处理</h2>
        {handledTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            还没有处理记录。
          </div>
        ) : (
          <div className="divide-y divide-line overflow-x-auto rounded-xl border border-line bg-background">
            {handledTasks.map((task) => (
              <Link
                key={task.id}
                href={`/console/workflow/${task.instanceId}`}
                className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm transition-colors hover:bg-surface"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{task.instance.definition.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {task.nodeName} · {task.instance.initiator.name}
                    {task.comment ? ` · ${task.comment}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {task.status === "APPROVED" ? "已同意" : "已驳回"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function WorkflowPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <WorkflowBoard />
    </Suspense>
  );
}
