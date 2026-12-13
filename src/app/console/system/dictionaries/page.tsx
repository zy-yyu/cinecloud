import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader, fieldClass as inputClass } from "@/components/console/ui";
import { createDictionaryAction } from "./actions";

export const metadata: Metadata = {
  title: "数据字典",
};


async function DictionaryList({ error }: { error?: string }) {
  const session = await requirePermission("system");

  const dictionaries = await prisma.dictionary.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      _count: { select: { items: true } },
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="数据字典"
        description="把「请假类型」「经费科目」这类选项集中维护，多个表单复用同一份，改一处就全生效。"
      />

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">新建字典</h2>
          <p className="mt-1 text-xs text-muted">编码一旦被表单引用就不要改，改编码等于换了一份字典。</p>
        </div>
        <form action={createDictionaryAction} className="grid gap-3 px-5 py-4 sm:grid-cols-3">
          <label className="text-xs text-muted">
            编码
            <input name="code" required placeholder="leave-type" className={`${inputClass} mt-1 font-mono`} />
          </label>
          <label className="text-xs text-muted">
            名称
            <input name="name" required placeholder="请假类型" className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            说明（可选）
            <input name="description" placeholder="用于请假申请的假别" className={`${inputClass} mt-1`} />
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              创建字典
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">已有字典（{dictionaries.length}）</h2>
        {dictionaries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            还没有字典。先建一个「请假类型」试试。
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-background">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">编码</th>
                  <th className="px-4 py-2 font-medium">名称</th>
                  <th className="px-4 py-2 font-medium">选项数</th>
                  <th className="px-4 py-2 font-medium">说明</th>
                  <th className="px-4 py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {dictionaries.map((dictionary) => (
                  <tr key={dictionary.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3 font-mono text-xs">{dictionary.code}</td>
                    <td className="px-4 py-3">{dictionary.name}</td>
                    <td className="px-4 py-3 text-muted">{dictionary._count.items}</td>
                    <td className="px-4 py-3 text-muted">{dictionary.description ?? "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/console/system/dictionaries/${dictionary.id}`}
                        className="text-xs text-brand hover:underline"
                      >
                        编辑选项
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default async function DictionariesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <DictionaryList error={params.error} />
    </Suspense>
  );
}
