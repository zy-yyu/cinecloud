import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { EmptyState, ListSkeleton, PageHeader, TableShell, Th } from "@/components/console/ui";
import { WorkflowRowActions } from "./row-actions";

export const metadata: Metadata = {
  title: "流程设计",
};

async function WorkflowList() {
  const session = await requirePermission("system");

  const workflows = await prisma.workflowDefinition.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { instances: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="流程设计"
        description="用节点与连线描述审批流程。发布后即可被事项引用。"
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/console/system/workflows/import"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              导入流程
            </Link>
            <Link
              href="/console/system/workflows/new"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              新建流程
            </Link>
          </div>
        }
      />

      {workflows.length === 0 ? (
        <EmptyState title="还没有流程" description="新建一条流程，配置节点与连线后发布。" />
      ) : (
        <TableShell>
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <Th>流程</Th>
                <Th>状态</Th>
                <Th>版本</Th>
                <Th>节点 / 连线</Th>
                <Th>实例数</Th>
                <Th>操作</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {workflows.map((flow) => {
                const schema = flow.schema as { nodes?: unknown[]; edges?: unknown[] } | null;
                return (
                  <tr key={flow.id} className="transition-colors hover:bg-surface/60">
                    <td className="px-4 py-3">
                      <Link href={`/console/system/workflows/${flow.id}`} className="font-medium hover:text-brand">
                        {flow.name}
                      </Link>
                      <div className="text-xs text-muted">{flow.code}</div>
                    </td>
                    <td className="px-4 py-3">
                      {flow.status === "PUBLISHED" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-600">已发布</span>
                      ) : (
                        <span className="rounded-full bg-line/60 px-2 py-0.5 text-xs text-muted">草稿</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">v{flow.version}</td>
                    <td className="px-4 py-3 text-muted">
                      {(schema?.nodes?.length ?? 0)} / {(schema?.edges?.length ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-muted">{flow._count.instances}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <WorkflowRowActions id={flow.id} status={flow.status} />
                        <Link href={`/console/system/workflows/${flow.id}`} className="text-xs text-brand hover:underline">
                          编辑
                        </Link>
                        <a
                          href={`/api/workflows/${flow.id}/export`}
                          className="text-xs text-muted hover:text-foreground"
                        >
                          导出
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}

export default function WorkflowsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <WorkflowList />
    </Suspense>
  );
}
