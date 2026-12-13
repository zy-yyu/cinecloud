import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { FormDesigner } from "@/components/form/form-designer";

export const metadata: Metadata = {
  title: "新建表单",
};

async function NewForm() {
  await requirePermission("form");
  return <FormDesigner />;
}

export default function NewFormPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <NewForm />
    </Suspense>
  );
}
