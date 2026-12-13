import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { formSchemaSchema } from "@/lib/form/schema";
import { FormRenderer } from "@/components/form/form-renderer";
import { collectDictionaryCodes, loadDictionaryOptions } from "@/lib/dictionary";
import { workflowSchemaSchema } from "@/lib/workflow/schema";
import { approvalChain } from "@/lib/workflow/preview";
import { startServiceAction } from "../actions";

export const metadata: Metadata = {
  title: "办理事项",
};

async function ServiceForm({ code }: { code: string }) {
  const session = await requireSession();

  const service = await prisma.serviceItem.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code } },
  });
  if (!service || service.status !== "ACTIVE") notFound();

  const form = await prisma.formDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code: service.formCode } },
  });
  if (!form) notFound();

  const parsed = formSchemaSchema.safeParse(form.schema);
  if (!parsed.success) {
    return (
      <div className="rounded-xl border border-line bg-background p-6">
        <h1 className="text-sm font-semibold">事项配置有误</h1>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-4 text-xs text-red-500">
          {JSON.stringify(parsed.error.issues, null, 2)}
        </pre>
      </div>
    );
  }

  // 只有表单里真的用到人员字段时才查用户，避免每次办事都多一次查询
  const needsUsers = parsed.data.fields.some((field) => field.type === "user");
  const userOptions = needsUsers
    ? (
        await prisma.user.findMany({
          where: { tenantId: session.tenant.id, status: "ACTIVE" },
          orderBy: { name: "asc" },
          take: 200,
          select: { id: true, name: true, department: { select: { name: true } } },
        })
      ).map((user) => ({ id: user.id, name: user.name, department: user.department?.name ?? null }))
    : undefined;

  // 表单引用了数据字典时，把选项一并带下来
  const dictionaryOptions = await loadDictionaryOptions(
    session.tenant.id,
    collectDictionaryCodes(parsed.data.fields),
  );

  // 审批链预览：让申请人提交前就知道会经过谁
  const definition = await prisma.workflowDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code: service.workflowCode } },
    select: { schema: true },
  });
  const parsedFlow = definition ? workflowSchemaSchema.safeParse(definition.schema) : null;

  let chain: { id: string; name: string; assignee: string }[] = [];
  if (parsedFlow?.success) {
    const userAssigneeIds = parsedFlow.data.nodes.flatMap((node) =>
      [...(node.assignees ?? []), ...(node.assignee ? [node.assignee] : [])]
        .filter((assignee) => assignee.type === "user")
        .map((assignee) => assignee.value),
    );

    const [roles, users] = await Promise.all([
      prisma.role.findMany({
        where: { tenantId: session.tenant.id },
        select: { id: true, code: true, name: true },
      }),
      userAssigneeIds.length > 0
        ? prisma.user.findMany({
            where: { tenantId: session.tenant.id, id: { in: [...new Set(userAssigneeIds)] } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    chain = approvalChain(parsedFlow.data.nodes, {
      // 流程里既可能存角色 id，也可能存角色编码，两种都映射上
      roles: new Map(
        roles.flatMap((role) => [
          [role.id, role.name] as [string, string],
          [role.code, role.name] as [string, string],
        ]),
      ),
      users: new Map(users.map((user) => [user.id, user.name])),
    });
  }

  const action = startServiceAction.bind(null, code);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/console/hall" className="text-sm text-muted hover:text-foreground">
          ← 返回办事大厅
        </Link>
        <span className="font-mono text-xs text-muted">{service.code}</span>
      </div>

      <PageHeader title={service.name} description={service.description ?? undefined} />

      {chain.length > 0 ? (
        <section className="rounded-xl border border-line bg-background px-5 py-4">
          <h2 className="text-xs font-medium text-muted">审批流程（提交后依次经过）</h2>
          <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
            <li className="rounded-full bg-surface px-3 py-1 text-xs text-muted">你提交</li>
            {chain.map((step) => (
              <li key={step.id} className="flex items-center gap-2">
                <span className="text-muted">→</span>
                <span className="rounded-full border border-line px-3 py-1">
                  {step.name}
                  <span className="ml-1 text-xs text-muted">{step.assignee}</span>
                </span>
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span className="text-muted">→</span>
              <span className="rounded-full bg-surface px-3 py-1 text-xs text-muted">办结</span>
            </li>
          </ol>
        </section>
      ) : null}

      <FormRenderer
        schema={parsed.data}
        action={action}
        successHref="/console/hall/mine"
        userOptions={userOptions}
        dictionaryOptions={dictionaryOptions}
      />
    </div>
  );
}

export default function ServicePage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <ServiceWrapper params={params} />
    </Suspense>
  );
}

async function ServiceWrapper({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ServiceForm code={code} />;
}
