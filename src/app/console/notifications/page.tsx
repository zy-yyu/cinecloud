import { PAGE_SIZE, parsePage } from "@/lib/paging";
import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { markAllReadAction, markReadAction } from "./actions";

export const metadata: Metadata = {
  title: "消息",
};

const TYPE_LABEL: Record<string, string> = {
  TASK_ASSIGNED: "待办",
  INSTANCE_FINISHED: "办结",
  INSTANCE_REJECTED: "驳回",
};


type Filters = { filter?: string; type?: string; page?: string };

function buildWhere(tenantId: string, userId: string, filters: Filters): Prisma.NotificationWhereInput {
  return {
    tenantId,
    userId,
    ...(filters.filter === "unread" ? { readAt: null } : {}),
    ...(filters.type && TYPE_LABEL[filters.type]
      ? { type: filters.type as Prisma.NotificationWhereInput["type"] }
      : {}),
  };
}

async function NotificationList({ filters }: { filters: Filters }) {
  const session = await requireSession();
  const where = buildWhere(session.tenant.id, session.user.id, filters);
  const page = parsePage(filters.page);

  const [total, items, unreadTotal] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.notification.count({ where: { tenantId: session.tenant.id, userId: session.user.id, readAt: null } }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = (patch: Partial<Filters>) => {
    const params = new URLSearchParams();
    const merged = { ...filters, ...patch };
    if (merged.filter) params.set("filter", merged.filter);
    if (merged.type) params.set("type", merged.type);
    if (merged.page && merged.page !== "1") params.set("page", merged.page);
    const text = params.toString();
    return text ? `/console/notifications?${text}` : "/console/notifications";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="消息"
        description={`共 ${total} 条${unreadTotal > 0 ? `，其中 ${unreadTotal} 条未读` : ""}`}
        actions={
          unreadTotal > 0 ? (
            <form action={markAllReadAction}>
              <button
                type="submit"
                className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
              >
                全部标记已读
              </button>
            </form>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link
          href={query({ filter: undefined, page: "1" })}
          className={`rounded-full px-3 py-1.5 ${!filters.filter && !filters.type ? "bg-brand text-white" : "border border-line text-muted hover:bg-surface"}`}
        >
          全部
        </Link>
        <Link
          href={query({ filter: "unread", page: "1" })}
          className={`rounded-full px-3 py-1.5 ${filters.filter === "unread" ? "bg-brand text-white" : "border border-line text-muted hover:bg-surface"}`}
        >
          未读
        </Link>
        {Object.entries(TYPE_LABEL).map(([code, label]) => (
          <Link
            key={code}
            href={query({ type: code, filter: undefined, page: "1" })}
            className={`rounded-full px-3 py-1.5 ${filters.type === code ? "bg-brand text-white" : "border border-line text-muted hover:bg-surface"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
          {filters.filter === "unread" || filters.type ? "当前筛选下没有消息。" : "有新的待办或流程办结时，消息会出现在这里。"}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-xl border p-4 transition-colors ${
                item.readAt ? "border-line bg-background" : "border-brand/30 bg-brand-soft/40"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
                      {TYPE_LABEL[item.type] ?? item.type}
                    </span>
                    <span className="truncate text-sm font-medium">{item.title}</span>
                  </div>
                  {item.body ? <p className="mt-1 text-sm text-muted">{item.body}</p> : null}
                </div>
                <time className="shrink-0 text-xs text-muted">
                  {new Date(item.createdAt).toLocaleString("zh-CN", { hour12: false })}
                </time>
              </div>

              <div className="mt-2 flex items-center gap-4">
                {item.link ? (
                  <Link href={item.link} className="text-xs text-brand hover:underline">
                    查看详情 →
                  </Link>
                ) : null}
                {!item.readAt ? (
                  <form action={markReadAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className="text-xs text-muted hover:text-foreground">
                      标记已读
                    </button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            第 {page} / {pages} 页
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link href={query({ page: String(page - 1) })} className="rounded-lg border border-line px-3 py-1.5 hover:bg-surface">
                上一页
              </Link>
            ) : null}
            {page < pages ? (
              <Link href={query({ page: String(page + 1) })} className="rounded-lg border border-line px-3 py-1.5 hover:bg-surface">
                下一页
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const filters = await searchParams;

  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <NotificationList filters={filters} />
    </Suspense>
  );
}
