import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { WorkflowImportForm } from "./import-form";

export const metadata: Metadata = {
  title: "导入流程",
};

async function ImportPage() {
  await requirePermission("system");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="导入流程"
        description="粘贴从其他环境导出的流程 JSON。导入后是草稿，确认无误再发布。"
      />
      <WorkflowImportForm />
    </div>
  );
}

export default function WorkflowImportPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ImportPage />
    </Suspense>
  );
}
