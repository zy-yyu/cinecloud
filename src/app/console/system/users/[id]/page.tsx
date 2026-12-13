import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { UserForm } from "../user-form";

export const metadata: Metadata = {
  title: "编辑账号",
};

async function EditUser({ id }: { id: string }) {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const user = await prisma.user.findFirst({
    where: { id, tenantId },
    include: { roles: { include: { role: { select: { code: true } } } } },
  });
  if (!user) notFound();

  const [roles, departments] = await Promise.all([
    prisma.role.findMany({ where: { tenantId }, orderBy: { code: "asc" }, select: { code: true, name: true } }),
    prisma.department.findMany({ where: { tenantId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="编辑账号" description="{user.email}" />
      <UserForm
        roles={roles}
        departments={departments}
        initial={{
          id: user.id,
          name: user.name,
          email: user.email,
          password: "",
          phone: user.phone ?? "",
          departmentId: user.departmentId ?? "",
          roleCodes: user.roles.map((entry) => entry.role.code),
          status: user.status === "ACTIVE" ? "ACTIVE" : "DISABLED",
        }}
      />
    </div>
  );
}

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <EditUser id={id} />
    </Suspense>
  );
}
