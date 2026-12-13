import Link from "next/link";
import type { ReactNode } from "react";

/** 表单控件统一样式，避免每个页面各写一份 */
export const inputClass =
  "rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-brand/60";

export const labelClass = "mb-1.5 block text-xs font-medium text-muted";

/** 表单里的整行输入框：占满一行、白底、聚焦时有一圈柔和光晕 */
export const fieldClass =
  "w-full rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10";

/** 页面标题区：标题 + 说明 + 右侧操作 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
    </div>
  );
}

/** 空状态：列表没有数据时统一呈现 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line p-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** 列表加载骨架，替代各个页面各写一句"加载中…" */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-xl border border-line bg-surface/60" />
      ))}
    </div>
  );
}

/** 表头单元格 */
export function Th({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <th className={`px-4 py-3 font-medium ${className}`}>{children}</th>;
}

/** 表格外框，统一边框与圆角 */
export function TableShell({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-xl border border-line">{children}</div>;
}

/** 生成分页链接：保留筛选参数，第 1 页不带 page 参数 */
export function pageHref(options: {
  basePath: string;
  target: number;
  params?: Record<string, string | undefined>;
}): string {
  const { basePath, target, params = {} } = options;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  if (target > 1) search.set("page", String(target));
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/**
 * 分页：只负责渲染链接，不做数据查询。
 * 传递其它查询参数时保留原有筛选条件。
 */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  params = {},
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const href = (target: number) => pageHref({ basePath, target, params });

  const linkClass =
    "rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:bg-surface hover:text-foreground";
  const disabledClass = "rounded-lg border border-line px-3 py-1.5 text-xs text-muted/40";

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-muted">
        共 {total} 条，第 {page} / {totalPages} 页
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={linkClass}>
            上一页
          </Link>
        ) : (
          <span className={disabledClass}>上一页</span>
        )}
        {page < totalPages ? (
          <Link href={href(page + 1)} className={linkClass}>
            下一页
          </Link>
        ) : (
          <span className={disabledClass}>下一页</span>
        )}
      </div>
    </div>
  );
}
