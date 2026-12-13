import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { __Model__Form } from "../__MOD__-form";

export const metadata: Metadata = {
  title: "编辑__CN__",
};

async function Edit({ id }: { id: string }) {
  const session = await requireSession();

  const item = await prisma.__MOD__.findFirst({
    where: { id, tenantId: session.tenant.id },
  });
  if (!item) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">编辑__CN__</h1>
        <p className="mt-1 text-sm text-muted">{item.title}</p>
      </div>
      <__Model__Form
        initial={{
          id: item.id,
          title: item.title,
          description: item.description ?? "",
          status: item.status,
        }}
      />
    </div>
  );
}

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <Edit id={id} />
    </Suspense>
  );
}
