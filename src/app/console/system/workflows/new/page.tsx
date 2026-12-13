import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { WorkflowEditor } from "../workflow-editor";
import { loadEditorContext } from "../context";

export const metadata: Metadata = {
  title: "新建流程",
};

async function NewWorkflow() {
  const session = await requirePermission("system");
  const context = await loadEditorContext(session.tenant.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="新建流程" description="开始节点自动创建；审批节点需要指定处理人角色；连线决定流转顺序。" />
      <WorkflowEditor roles={context.roles} fieldOptions={context.fieldOptions} />
    </div>
  );
}

export default function NewWorkflowPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <NewWorkflow />
    </Suspense>
  );
}
