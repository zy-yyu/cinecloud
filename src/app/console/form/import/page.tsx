import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { FormImportForm } from "./import-form";

export const metadata: Metadata = {
  title: "导入表单",
};

async function ImportPage() {
  await requirePermission("form");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="导入表单" description="粘贴从其他环境导出的表单 JSON。导入后是草稿。" />
      <FormImportForm />
    </div>
  );
}

export default function FormImportPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted">加载中…</div>}>
      <ImportPage />
    </Suspense>
  );
}
