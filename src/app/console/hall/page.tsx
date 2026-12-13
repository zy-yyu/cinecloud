import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "办事大厅",
};

async function ServiceDirectory() {
  const session = await requireSession();

  const services = await prisma.serviceItem.findMany({
    where: { tenantId: session.tenant.id, status: "ACTIVE" },
    orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
  });

  const grouped = new Map<string, typeof services>();
  for (const service of services) {
    const key = service.category ?? "其他";
    grouped.set(key, [...(grouped.get(key) ?? []), service]);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="办事大厅"
        description="选择一个事项，填写表单后自动进入审批流程。"
        actions={
          <Link
            href="/console/hall/mine"
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            我的申请
          </Link>
        }
      />

      {services.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          还没有可办理的事项。
        </div>
      ) : (
        [...grouped.entries()].map(([category, items]) => (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-semibold text-muted">{category}</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((service) => (
                <Link
                  key={service.id}
                  href={`/console/hall/${service.code}`}
                  className="group flex flex-col rounded-xl border border-line bg-background p-5 transition-colors hover:border-brand/40"
                >
                  <h3 className="text-sm font-semibold group-hover:text-brand">{service.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted">{service.description}</p>
                  <span className="mt-4 text-xs text-brand">去办理 →</span>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

export default function HallPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <ServiceDirectory />
    </Suspense>
  );
}
