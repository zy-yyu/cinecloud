import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { buildDepartmentTree } from "@/lib/department/schema";
import { EmptyState, ListSkeleton, PageHeader, TableShell, Th } from "@/components/console/ui";
import { DepartmentRowActions } from "./row-actions";

export const metadata: Metadata = {
  title: "部门管理",
};

async function DepartmentList() {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const departments = await prisma.department.findMany({
    where: { tenantId },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    include: { _count: { select: { users: true, children: true } } },
  });

  const rows = buildDepartmentTree(departments);

  return (
    <div className="space-y-6">
      <PageHeader
        title="部门管理"
        description="部门决定数据范围：角色设为「本部门」时，只能看到本部门成员发起的数据。"
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/console/system/departments/import"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              批量导入
            </Link>
            <Link
              href="/console/system/departments/new"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              新建部门
            </Link>
          </div>
        }
      />

      {departments.length === 0 ? (
        <EmptyState title="还没有部门" description="新建部门后，可以在用户管理中把成员分配过去。" />
      ) : (
        <TableShell>
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <Th>部门</Th>
                <Th>编码</Th>
                <Th>成员</Th>
                <Th>子部门</Th>
                <Th>排序</Th>
                <Th>操作</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ node, depth }) => (
                <tr key={node.id} className="transition-colors hover:bg-surface/60">
                  <td className="px-4 py-3">
                    <span style={{ paddingLeft: `${depth * 20}px` }}>
                      {depth > 0 ? <span className="text-muted">└ </span> : null}
                      <Link href={`/console/system/departments/${node.id}`} className="font-medium hover:text-brand">
                        {node.name}
                      </Link>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{node.code}</td>
                  <td className="px-4 py-3 text-muted">{node._count.users}</td>
                  <td className="px-4 py-3 text-muted">{node._count.children}</td>
                  <td className="px-4 py-3 text-muted">{node.sort}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link href={`/console/system/departments/${node.id}`} className="text-xs text-brand hover:underline">
                        编辑
                      </Link>
                      <DepartmentRowActions id={node.id} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}

export default function DepartmentsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <DepartmentList />
    </Suspense>
  );
}
