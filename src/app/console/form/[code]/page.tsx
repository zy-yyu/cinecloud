import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { formSchemaSchema } from "@/lib/form/schema";
import { FormRenderer } from "@/components/form/form-renderer";
import { validateFormSubmission } from "./actions";

export const metadata: Metadata = {
  title: "填写表单",
};

async function FormDetail({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const session = await requirePermission("form");

  const form = await prisma.formDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code } },
  });

  if (!form) notFound();

  const parsed = formSchemaSchema.safeParse(form.schema);
  if (!parsed.success) {
    return (
      <div className="rounded-xl border border-line bg-background p-6">
        <h1 className="text-sm font-semibold">表单定义有误</h1>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-4 text-xs text-red-500">
          {JSON.stringify(parsed.error.issues, null, 2)}
        </pre>
      </div>
    );
  }

  const action = validateFormSubmission.bind(null, code);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/console/form" className="text-sm text-muted hover:text-foreground">
          ← 返回表单列表
        </Link>
        <div className="flex items-center gap-4">
          <span className="font-mono text-xs text-muted">
            {form.code} · v{form.version}
          </span>
          <Link
            href={`/console/form/${form.code}/edit`}
            className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            编辑设计
          </Link>
        </div>
      </div>

      <FormRenderer schema={parsed.data} action={action} />
    </div>
  );
}

export default function ConsoleFormDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <FormDetail params={params} />
    </Suspense>
  );
}
