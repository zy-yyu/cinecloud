import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "__CN__",
};

async function List() {
  const session = await requireSession();

  const items = await prisma.__MOD__.findMany({
    where: { tenantId: session.tenant.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">__CN__</h1>
          <p className="mt-1 text-sm text-muted">共 {items.length} 条记录</p>
        </div>
        <Link
          href="/console/__MOD__/new"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
        >
          新建__CN__
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          还没有记录。
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">标题</th>
                <th className="px-4 py-3 font-medium">状态</th>
                <th className="px-4 py-3 font-medium">创建时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-surface/60">
                  <td className="px-4 py-3">
                    <Link href={`/console/__MOD__/${item.id}`} className="font-medium hover:text-brand">
                      {item.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{item.status}</td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {new Date(item.createdAt).toLocaleString("zh-CN", { hour12: false })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <List />
    </Suspense>
  );
}
