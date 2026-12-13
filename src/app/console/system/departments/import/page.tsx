import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { DepartmentImportForm } from "./import-form";

export const metadata: Metadata = {
  title: "批量导入部门",
};

async function ImportPage() {
  await requirePermission("system");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="批量导入部门"
        description="一次建好整棵组织树。已存在的编码会被跳过，不会覆盖原有数据。"
      />
      <DepartmentImportForm />
    </div>
  );
}

export default function DepartmentImportPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ImportPage />
    </Suspense>
  );
}
