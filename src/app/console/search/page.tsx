import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/console/ui";
import { STATUS_LABEL } from "@/lib/workflow/status";

export const metadata: Metadata = {
  title: "搜索",
};

async function SearchResults({ q }: { q: string }) {
  const session = await requireSession();
  const tenantId = session.tenant.id;
  const keyword = q.trim();

  if (!keyword) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <PageHeader title="搜索" description="找申请、事项、表单、流程或同事。" />
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          在上方输入关键词，回车开始搜索。
        </div>
      </div>
    );
  }

  const contains = { contains: keyword, mode: "insensitive" as const };
  const canSystem = session.permissions.includes("system");
  const canWorkflow = session.permissions.includes("workflow");

  const [instances, serviceItems, forms, workflows, users] = await Promise.all([
    // 申请：按流程名、发起人、编号搜索；普通成员只看自己发起或参与的
    prisma.workflowInstance.findMany({
      where: {
        tenantId,
        // 关键词条件与权限范围是「并且」关系：
        // 早先两个 OR 平铺会互相覆盖，普通成员就搜不到按名称命中的申请了
        AND: [
          {
            OR: [
              { id: { startsWith: keyword } },
              { definition: { name: contains } },
              { initiator: { OR: [{ name: contains }, { email: contains }] } },
            ],
          },
          ...(canWorkflow
            ? []
            : [
                {
                  OR: [
                    { initiatorId: session.user.id },
                    { tasks: { some: { assigneeId: session.user.id } } },
                  ],
                },
              ]),
        ],
      },
      orderBy: { startedAt: "desc" },
      take: 10,
      select: {
        id: true,
        status: true,
        startedAt: true,
        definition: { select: { name: true } },
        initiator: { select: { name: true } },
      },
    }),
    prisma.serviceItem.findMany({
      where: { tenantId, status: "ACTIVE", OR: [{ name: contains }, { code: contains }] },
      take: 5,
      select: { code: true, name: true, category: true },
    }),
    canSystem
      ? prisma.formDefinition.findMany({
          where: { tenantId, OR: [{ name: contains }, { code: contains }] },
          take: 5,
          select: { id: true, code: true, name: true },
        })
      : Promise.resolve([]),
    canSystem
      ? prisma.workflowDefinition.findMany({
          where: { tenantId, OR: [{ name: contains }, { code: contains }] },
          take: 5,
          select: { id: true, code: true, name: true },
        })
      : Promise.resolve([]),
    canSystem
      ? prisma.user.findMany({
          where: { tenantId, OR: [{ name: contains }, { email: contains }] },
          take: 5,
          select: { id: true, name: true, email: true },
        })
      : Promise.resolve([]),
  ]);

  const total =
    instances.length + serviceItems.length + forms.length + workflows.length + users.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={`搜索「${keyword}」`}
        description={total === 0 ? "没有找到匹配的内容" : `共 ${total} 条结果`}
      />

      {instances.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">申请（{instances.length}）</h2>
          <ul className="divide-y divide-line overflow-x-auto rounded-xl border border-line bg-background">
            {instances.map((item) => (
              <li key={item.id}>
                <Link href={`/console/workflow/${item.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                  <span className="min-w-0">
                    <span className="text-sm">{item.definition.name}</span>
                    <span className="ml-2 text-xs text-muted">{item.initiator.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {STATUS_LABEL[item.status] ?? item.status} ·{" "}
                    {new Date(item.startedAt).toLocaleDateString("zh-CN")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {serviceItems.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">办事事项（{serviceItems.length}）</h2>
          <ul className="divide-y divide-line overflow-x-auto rounded-xl border border-line bg-background">
            {serviceItems.map((item) => (
              <li key={item.code}>
                <Link href={`/console/hall/${item.code}`} className="flex items-center justify-between px-4 py-3 hover:bg-surface">
                  <span className="text-sm">{item.name}</span>
                  <span className="text-xs text-muted">{item.category ?? ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {forms.length > 0 || workflows.length > 0 || users.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">配置与成员</h2>
          <ul className="divide-y divide-line overflow-x-auto rounded-xl border border-line bg-background">
            {forms.map((item) => (
              <li key={item.id}>
                <Link href={`/console/form/${item.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-surface">
                  <span className="text-sm">表单 · {item.name}</span>
                  <span className="font-mono text-xs text-muted">{item.code}</span>
                </Link>
              </li>
            ))}
            {workflows.map((item) => (
              <li key={item.id}>
                <Link href={`/console/system/workflows/${item.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-surface">
                  <span className="text-sm">流程 · {item.name}</span>
                  <span className="font-mono text-xs text-muted">{item.code}</span>
                </Link>
              </li>
            ))}
            {users.map((item) => (
              <li key={item.id}>
                <Link href={`/console/system/users/${item.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-surface">
                  <span className="text-sm">成员 · {item.name}</span>
                  <span className="text-xs text-muted">{item.email}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {total === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          换个关键词试试，或检查一下权限范围——普通成员只能搜到自己参与过的申请。
        </div>
      ) : null}
    </div>
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <SearchResults q={params.q ?? ""} />
    </Suspense>
  );
}
