import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { ConfigImportForm } from "./import-form";

export const metadata: Metadata = {
  title: "配置搬迁",
};

async function ImportConfigPage() {
  await requirePermission("system");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="配置搬迁"
        description="把一个环境的组织、权限、表单、流程搬到另一个环境。只补不覆盖。"
      />
      <ConfigImportForm />
    </div>
  );
}

export default function ConfigImportRoute() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ImportConfigPage />
    </Suspense>
  );
}
