import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { UserImportForm } from "./import-form";

export const metadata: Metadata = {
  title: "批量导入用户",
};

async function ImportPage() {
  const session = await requirePermission("system");

  const roles = await prisma.role.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { name: "asc" },
    select: { code: true },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="批量导入用户"
        description="一次建好一批账号。已存在的邮箱会被跳过，初始密码只显示一次。"
      />
      <UserImportForm roleCodes={roles.map((role) => role.code)} />
    </div>
  );
}

export default function UserImportPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ImportPage />
    </Suspense>
  );
}
