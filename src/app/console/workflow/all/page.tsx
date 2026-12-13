import { PAGE_SIZE, parsePage } from "@/lib/paging";
import { STATUS_LABEL } from "@/lib/workflow/status";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { describeScope, instanceScopeWhere, resolveScopeLevel } from "@/lib/auth/scope";
import { EmptyState, ListSkeleton, PageHeader, Pagination, TableShell, Th } from "@/components/console/ui";

export const metadata: Metadata = {
  title: "全部申请",
};


async function InstanceList({ page }: { page: number }) {
  const session = await requirePermission("workflow");
  const where = await instanceScopeWhere(session);
  const level = resolveScopeLevel(session.roles);

  const [total, instances] = await Promise.all([
    prisma.workflowInstance.count({ where }),
    prisma.workflowInstance.findMany({
      where,
      orderBy: { startedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        initiator: { select: { name: true, email: true } },
        definition: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="全部申请"
        description={`当前数据范围：${describeScope(session)} · 共 ${total} 条`}
        actions={
          <Link
            href="/console/workflow"
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            返回我的待办
          </Link>
        }
      />

      {level !== "ALL" ? (
        <p className="rounded-lg border border-line bg-surface/60 px-4 py-3 text-xs leading-6 text-muted">
          你能看到的范围由角色决定：{describeScope(session)}。如需查看全租户数据，需要把角色数据范围调整为「全部」。
        </p>
      ) : null}

      {instances.length === 0 ? (
        <EmptyState title="没有可见的申请" description="当前数据范围内还没有流程实例。" />
      ) : (
        <TableShell>
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <Th>流程</Th>
                <Th>发起人</Th>
                <Th>状态</Th>
                <Th>当前节点</Th>
                <Th>发起时间</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {instances.map((instance) => (
                <tr key={instance.id} className="transition-colors hover:bg-surface/60">
                  <td className="px-4 py-3">
                    <Link href={`/console/workflow/${instance.id}`} className="font-medium hover:text-brand">
                      {instance.definition.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{instance.initiator.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        instance.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-600"
                          : instance.status === "REJECTED"
                            ? "bg-red-50 text-red-600"
                            : "bg-brand-soft text-brand"
                      }`}
                    >
                      {STATUS_LABEL[instance.status] ?? instance.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted">{instance.currentNodeId ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {new Date(instance.startedAt).toLocaleString("zh-CN", { hour12: false })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      {total > PAGE_SIZE ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          basePath="/console/workflow/all"
        />
      ) : null}
    </div>
  );
}

export default async function AllInstancesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);

  return (
    <Suspense fallback={<ListSkeleton />}>
      <InstanceList page={page} />
    </Suspense>
  );
}
