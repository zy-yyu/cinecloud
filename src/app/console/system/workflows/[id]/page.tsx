import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { ListSkeleton, PageHeader } from "@/components/console/ui";
import { WorkflowEditor } from "../workflow-editor";
import { fromWorkflowSchema } from "../builder";
import { loadEditorContext } from "../context";
import { workflowSchemaSchema } from "@/lib/workflow/schema";
import { WorkflowDiagram } from "@/components/workflow/workflow-diagram";

export const metadata: Metadata = {
  title: "编辑流程",
};

async function EditWorkflow({ id }: { id: string }) {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const flow = await prisma.workflowDefinition.findFirst({ where: { id, tenantId } });
  if (!flow) notFound();

  const context = await loadEditorContext(tenantId);
  const draft = fromWorkflowSchema(flow.schema as { nodes?: []; edges?: [] });

  const parsedFlow = workflowSchemaSchema.safeParse(flow.schema);
  const diagram = parsedFlow.success
    ? {
        nodes: parsedFlow.data.nodes.map((node) => ({ id: node.id, type: node.type, name: node.name })),
        edges: parsedFlow.data.edges.map((edge) => ({
          from: edge.from,
          to: edge.to,
          condition: edge.condition
            ? `${edge.condition.field} ${edge.condition.op} ${edge.condition.value}`
            : null,
        })),
      }
    : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="编辑流程" description={`${flow.name}（${flow.code}）· 当前 v${flow.version}`} />
      {diagram ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">流程结构</h2>
          <WorkflowDiagram nodes={diagram.nodes} edges={diagram.edges} />
        </section>
      ) : null}

      <WorkflowEditor
        roles={context.roles}
        fieldOptions={context.fieldOptions}
        initial={{
          id: flow.id,
          code: flow.code,
          name: flow.name,
          description: flow.description ?? "",
          status: flow.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          nodes: draft.nodes,
          edges: draft.edges,
        }}
      />
    </div>
  );
}

export default async function EditWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<ListSkeleton />}>
      <EditWorkflow id={id} />
    </Suspense>
  );
}
