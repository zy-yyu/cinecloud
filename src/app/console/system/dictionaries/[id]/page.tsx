import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader, fieldClass as inputClass } from "@/components/console/ui";
import { deleteDictionaryAction, saveDictionaryItemsAction } from "../actions";

export const metadata: Metadata = {
  title: "编辑字典",
};


async function DictionaryEditor({
  id,
  error,
  saved,
}: {
  id: string;
  error?: string;
  saved?: string;
}) {
  const session = await requirePermission("system");

  const dictionary = await prisma.dictionary.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: { items: { orderBy: [{ sort: "asc" }, { label: "asc" }] } },
  });
  if (!dictionary) notFound();

  const initialText = dictionary.items
    .map((item) => (item.value === item.label ? item.label : `${item.label}|${item.value}`))
    .join("\n");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/console/system/dictionaries" className="text-sm text-muted hover:text-foreground">
        ← 返回字典列表
      </Link>

      <PageHeader
        title={dictionary.name}
        description={`编码 ${dictionary.code} · 共 ${dictionary.items.length} 个选项`}
      />

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}
      {saved ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          已保存
        </p>
      ) : null}

      <form action={saveDictionaryItemsAction} className="space-y-3 rounded-xl border border-line bg-background p-5">
        <input type="hidden" name="id" value={dictionary.id} />
        <label className="block text-xs text-muted">
          选项（每行一个，格式：显示名|值；只写显示名时值与显示名相同）
          <textarea
            name="items"
            rows={Math.max(6, dictionary.items.length + 2)}
            defaultValue={initialText}
            placeholder={"事假\n病假\n年假"}
            className={`${inputClass} mt-1 font-mono`}
          />
        </label>
        <p className="text-xs text-muted">
          保存会整体替换现有选项。已经在用的值是历史数据，删除某个选项不会改动已提交的申请。
        </p>
        <button
          type="submit"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
        >
          保存选项
        </button>
      </form>

      <form action={deleteDictionaryAction} className="rounded-xl border border-line bg-background p-5">
        <input type="hidden" name="id" value={dictionary.id} />
        <h2 className="text-sm font-semibold">删除字典</h2>
        <p className="mt-1 text-xs text-muted">
          引用了这个字典的表单会出现选项为空，删除前请先确认没有表单在用。
        </p>
        <button
          type="submit"
          className="mt-3 rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:border-red-300 hover:text-red-600"
        >
          删除
        </button>
      </form>
    </div>
  );
}

export default async function DictionaryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <DictionaryEditor id={id} error={query.error} saved={query.saved} />
    </Suspense>
  );
}
