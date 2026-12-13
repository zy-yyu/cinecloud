import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/console/ui";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "表单管理",
};

async function FormList() {
  const session = await requirePermission("form");

  const forms = await prisma.formDefinition.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="表单管理"
        description="表单由 JSON Schema 描述，渲染器按 Schema 生成界面与校验。改字段不需要改前端代码。"
        actions={
          <>
            <Link
              href="/console/form/import"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              导入表单
            </Link>
            <Link
              href="/console/form/new"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              新建表单
            </Link>
          </>
        }
      />

      {forms.length === 0 ? (
        <EmptyState title="还没有表单定义" description="新建一份表单，或用导出的 JSON 导入。" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {forms.map((form) => (
            <div
              key={form.id}
              className="group flex flex-col rounded-xl border border-line bg-background p-5 transition-colors hover:border-brand/40"
            >
              <Link href={`/console/form/${form.code}`} className="flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold group-hover:text-brand">{form.name}</h2>
                  <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] text-muted">
                    v{form.version}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-muted">{form.code}</p>
                {form.description ? (
                  <p className="mt-3 flex-1 text-sm leading-6 text-muted">{form.description}</p>
                ) : null}
              </Link>
              <div className="mt-4 flex items-center justify-between">
                <Link href={`/console/form/${form.code}`} className="text-xs text-brand">
                  查看并填写 →
                </Link>
                <a
                  href={`/api/forms/${form.code}/export`}
                  className="text-xs text-muted hover:text-foreground"
                >
                  导出
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ConsoleFormPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line/40" />}>
      <FormList />
    </Suspense>
  );
}
