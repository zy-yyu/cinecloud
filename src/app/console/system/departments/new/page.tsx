import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { buildDepartmentTree } from "@/lib/department/schema";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { DepartmentForm } from "../department-form";

export const metadata: Metadata = {
  title: "新建部门",
};

async function NewDepartment() {
  const session = await requirePermission("system");
  const departments = await prisma.department.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parentId: true, sort: true, code: true },
  });

  const options = buildDepartmentTree(departments).map(({ node, depth }) => ({
    id: node.id,
    name: node.name,
    depth,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="新建部门" description="编码创建后不可修改，用于程序内引用。" />
      <DepartmentForm options={options} />
    </div>
  );
}

export default function NewDepartmentPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <NewDepartment />
    </Suspense>
  );
}
