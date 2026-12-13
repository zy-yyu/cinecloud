import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader, fieldClass as inputClass } from "@/components/console/ui";
import { formatDateTime } from "@/lib/format/date";
import { searchKnowledge } from "@/lib/ai/retrieval";
import { deleteKnowledgeDocumentAction, saveKnowledgeDocumentAction } from "./actions";

export const metadata: Metadata = {
  title: "知识库",
};


async function KnowledgeBase({
  ok,
  error,
  editingId,
  queryProbe,
}: {
  ok?: string;
  error?: string;
  editingId?: string;
  queryProbe?: string;
}) {
  const session = await requirePermission("system");

  const documents = await prisma.knowledgeDocument.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      category: true,
      updatedAt: true,
      _count: { select: { chunks: true } },
    },
  });

  const probe = queryProbe?.trim() ?? "";
  const hits = probe ? await searchKnowledge(session.tenant.id, probe, 3) : [];
  const editing = editingId
    ? await prisma.knowledgeDocument.findFirst({
        where: { id: editingId, tenantId: session.tenant.id },
        select: { id: true, title: true, category: true, content: true },
      })
    : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="知识库"
        description="把制度文件贴进来，智能助手就会按段落引用作答；没有命中的问题它会直说不知道。"
      />

      {ok ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{ok}</p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">{editing ? "编辑文档" : "录入文档"}</h2>
          <p className="mt-1 text-xs text-muted">正文会按句子切成若干段，检索以段为单位，所以段落别太长。</p>
        </div>
        <form action={saveKnowledgeDocumentAction} className="space-y-3 px-5 py-4">
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">
              标题
              <input name="title" required defaultValue={editing?.title ?? ""} placeholder="学生请假管理办法" className={`${inputClass} mt-1`} />
            </label>
            <label className="text-xs text-muted">
              分类（可选）
              <input name="category" defaultValue={editing?.category ?? ""} placeholder="学籍管理" className={`${inputClass} mt-1`} />
            </label>
          </div>
          <label className="block text-xs text-muted">
            正文
            <textarea
              name="content"
              required
              rows={8}
              defaultValue={editing?.content ?? ""}
              placeholder="粘贴制度原文，至少 20 个字。"
              className={`${inputClass} mt-1 leading-6`}
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
          >
            {editing ? "保存修改" : "入库"}
          </button>
        </form>
          {editing ? (
            <Link href="/console/system/knowledge" className="ml-3 text-xs text-muted hover:text-foreground">
              取消编辑
            </Link>
          ) : null}
      </section>

      <section className="rounded-xl border border-line bg-background">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">试问一句</h2>
          <p className="mt-1 text-xs text-muted">
            看看助手会检索到哪几段——分太低说明正文写得不够具体，或者该补充文档了。
          </p>
        </div>
        <form method="get" className="flex flex-col gap-2 px-5 py-4 sm:flex-row">
          <input
            name="probe"
            defaultValue={probe}
            placeholder="例如：办在读证明要多久？"
            aria-label="检索试跑问题"
            className={`${inputClass} sm:flex-1`}
          />
          <button
            type="submit"
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            试一下
          </button>
        </form>
        {probe ? (
          <div className="space-y-3 border-t border-line px-5 py-4">
            {hits.length === 0 ? (
              <p className="text-sm text-muted">没有命中任何段落。助手遇到这种问题会直接说「知识库里没有检索到」。</p>
            ) : (
              hits.map((hit) => (
                <div key={hit.chunkId} className="rounded-lg border border-line px-4 py-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-muted">
                    <span className="truncate">{hit.documentTitle}</span>
                    <span className="shrink-0">匹配度 {hit.score.toFixed(2)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-6">{hit.content}</p>
                </div>
              ))
            )}
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-line bg-background">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">已入库文档</h2>
          <span className="text-xs text-muted">
            {documents.length} 篇 · {documents.reduce((sum, doc) => sum + doc._count.chunks, 0)} 段
          </span>
        </div>

        {documents.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">
            还没有文档。贴一篇制度进来，助手就能引用它回答问题。
          </p>
        ) : (
          <div className="divide-y divide-line">
            {documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{doc.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {doc.category ?? "未分类"} · {doc._count.chunks} 段 · 更新于 {formatDateTime(doc.updatedAt)}
                  </p>
                </div>
                <Link
                  href={`/console/system/knowledge?edit=${doc.id}`}
                  className="text-xs text-muted transition-colors hover:text-foreground"
                >
                  编辑
                </Link>
                <form action={deleteKnowledgeDocumentAction}>
                  <input type="hidden" name="id" value={doc.id} />
                  <button type="submit" className="text-xs text-muted transition-colors hover:text-red-600">
                    删除
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default async function KnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; edit?: string; probe?: string }>;
}) {
  const params = await searchParams;
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <KnowledgeBase ok={params.ok} error={params.error} editingId={params.edit} queryProbe={params.probe} />
    </Suspense>
  );
}