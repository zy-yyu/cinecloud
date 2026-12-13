import { loadServiceItemOptions } from "../options";
import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { ServiceItemForm } from "../service-item-form";

export const metadata: Metadata = {
  title: "编辑事项",
};

async function EditServiceItem({ id }: { id: string }) {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const item = await prisma.serviceItem.findFirst({ where: { id, tenantId } });
  if (!item) notFound();

  const { forms, workflows, categories } = await loadServiceItemOptions(tenantId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="编辑事项" description={`${item.name}（${item.code}）`} />
      <ServiceItemForm
        forms={forms}
        workflows={workflows}
        categories={categories}
        initial={{
          id: item.id,
          code: item.code,
          name: item.name,
          category: item.category ?? "",
          description: item.description ?? "",
          formCode: item.formCode,
          workflowCode: item.workflowCode,
          sort: item.sort,
          status: item.status,
        }}
      />
    </div>
  );
}

export default async function EditServiceItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <EditServiceItem id={id} />
    </Suspense>
  );
}
