import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { buildDepartmentTree } from "@/lib/department/schema";
import { getDepartmentSubtreeIds } from "@/lib/auth/scope";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { DepartmentForm } from "../department-form";

export const metadata: Metadata = {
  title: "编辑部门",
};

async function EditDepartment({ id }: { id: string }) {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const [department, departments, blocked] = await Promise.all([
    prisma.department.findFirst({ where: { id, tenantId } }),
    prisma.department.findMany({
      where: { tenantId },
      orderBy: [{ sort: "asc" }, { name: "asc" }],
      select: { id: true, name: true, parentId: true, sort: true, code: true },
    }),
    getDepartmentSubtreeIds(tenantId, id),
  ]);

  if (!department) notFound();

  // 自己和自己的下级不能作为上级，否则会形成环
  const options = buildDepartmentTree(departments)
    .filter(({ node }) => !blocked.includes(node.id))
    .map(({ node, depth }) => ({ id: node.id, name: node.name, depth }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="编辑部门" description="{department.name}（{department.code}）" />
      <DepartmentForm
        options={options}
        initial={{
          id: department.id,
          name: department.name,
          code: department.code,
          parentId: department.parentId ?? "",
          sort: department.sort,
        }}
      />
    </div>
  );
}

export default async function EditDepartmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<ListSkeleton />}>
      <EditDepartment id={id} />
    </Suspense>
  );
}
