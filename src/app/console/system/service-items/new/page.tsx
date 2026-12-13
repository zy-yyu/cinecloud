import { loadServiceItemOptions } from "../options";
import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { ServiceItemForm } from "../service-item-form";

export const metadata: Metadata = {
  title: "新建事项",
};

async function NewServiceItem() {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const { forms, workflows, categories } = await loadServiceItemOptions(tenantId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="新建事项" description="选择一个表单和一条流程，它们会组合成大厅里的一个办理入口。" />
      <ServiceItemForm forms={forms} workflows={workflows} categories={categories} />
    </div>
  );
}

export default function NewServiceItemPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <NewServiceItem />
    </Suspense>
  );
}
