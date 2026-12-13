import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { formSchemaSchema } from "@/lib/form/schema";
import { FormDesigner } from "@/components/form/form-designer";

export const metadata: Metadata = {
  title: "编辑表单",
};

async function EditForm({ params }: { params: Promise<{ code: string }> }) {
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
        <h1 className="text-sm font-semibold">表单定义有误，无法进入设计器</h1>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-4 text-xs text-red-500">
          {JSON.stringify(parsed.error.issues, null, 2)}
        </pre>
      </div>
    );
  }

  return (
    <FormDesigner
      initial={{
        code: form.code,
        name: form.name,
        description: form.description ?? "",
        fields: parsed.data.fields,
      }}
    />
  );
}

export default function EditFormPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <EditForm params={params} />
    </Suspense>
  );
}
