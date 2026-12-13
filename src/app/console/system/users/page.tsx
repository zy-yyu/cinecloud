import { PAGE_SIZE, parsePage } from "@/lib/paging";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { scopedUserIds } from "@/lib/auth/scope";
import { EmptyState, ListSkeleton, PageHeader, Pagination, TableShell, Th, inputClass } from "@/components/console/ui";
import { UserRowActions } from "./user-row-actions";
import { BulkSelectAll } from "./bulk-select-all";
import { bulkSetUserStatusAction } from "./actions";

export const metadata: Metadata = {
  title: "用户管理",
};


type Filters = { q?: string; status?: string; page?: string };

function buildWhere(
  tenantId: string,
  filters: Filters,
  allowedUserIds: string[] | null,
): Prisma.UserWhereInput {
  const { q, status } = filters;
  return {
    tenantId,
    // 数据范围受限的管理员只能看到范围内的成员
    ...(allowedUserIds ? { id: { in: allowedUserIds } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(status === "ACTIVE" || status === "DISABLED" ? { status } : {}),
  };
}

async function UserList({ filters }: { filters: Filters }) {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;
  const allowedUserIds = await scopedUserIds(session);
  const where = buildWhere(tenantId, filters, allowedUserIds);

  const page = parsePage(filters.page);

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        department: { select: { name: true } },
        roles: { include: { role: { select: { name: true, code: true } } } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="用户管理"
        description={`共 ${total} 个账号`}
        actions={
          <div className="flex items-center gap-2">
            <a
              href="/api/export/users"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              导出 CSV
            </a>
            <Link
              href="/console/system/users/import"
              className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              批量导入
            </Link>
            <Link
              href="/console/system/users/new"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              新建账号
            </Link>
          </div>
        }
      />

      <form className="flex flex-wrap items-center gap-3" action="/console/system/users">
        <input name="q" defaultValue={filters.q ?? ""} placeholder="搜索姓名或邮箱" className={`${inputClass} w-56`} />
        <select name="status" defaultValue={filters.status ?? ""} className={inputClass}>
          <option value="">全部状态</option>
          <option value="ACTIVE">启用</option>
          <option value="DISABLED">停用</option>
        </select>
        <button
          type="submit"
          className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          筛选
        </button>
      </form>

      {users.length === 0 ? (
        <EmptyState title="没有符合条件的账号" description="换个关键词试试，或直接新建一个账号。" />
      ) : (
        <>
          <form action={bulkSetUserStatusAction}>
            <TableShell>
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-xs text-muted">
                <tr>
                  <Th>
                    <BulkSelectAll />
                  </Th>
                  <Th>账号</Th>
                  <Th>部门</Th>
                  <Th>角色</Th>
                  <Th>状态</Th>
                  <Th>最后登录</Th>
                  <Th>操作</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-surface/60">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        name="ids"
                        value={user.id}
                        aria-label={`选择 ${user.name}`}
                        className="size-4 accent-[var(--brand)]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/console/system/users/${user.id}`}
                        className="font-medium transition-colors hover:text-brand"
                      >
                        {user.name}
                      </Link>
                      <div className="text-xs text-muted">{user.email}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{user.department?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">
                      {user.roles.length ? user.roles.map((entry) => entry.role.name).join("、") : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {user.status === "ACTIVE" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-600">启用</span>
                      ) : (
                        <span className="rounded-full bg-line/60 px-2 py-0.5 text-xs text-muted">停用</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {user.lastLoginAt
                        ? new Date(user.lastLoginAt).toLocaleString("zh-CN", { hour12: false })
                        : "从未登录"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <UserRowActions id={user.id} status={user.status === "ACTIVE" ? "ACTIVE" : "DISABLED"} />
                        <Link href={`/console/system/users/${user.id}`} className="text-xs text-brand hover:underline">
                          编辑
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </TableShell>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-background px-4 py-3 text-sm">
              <span className="text-xs text-muted">对选中的账号：</span>
              <select name="status" defaultValue="DISABLED" className={inputClass}>
                <option value="DISABLED">停用</option>
                <option value="ACTIVE">启用</option>
              </select>
              <button
                type="submit"
                className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:border-red-300 hover:text-red-600"
              >
                批量执行
              </button>
              <span className="text-xs text-muted">停用会立即让目标账号的登录失效</span>
            </div>
          </form>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            basePath="/console/system/users"
            params={{ q: filters.q, status: filters.status }}
          />
        </>
      )}
    </div>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  return (
    <Suspense fallback={<ListSkeleton />}>
      <UserList filters={filters} />
    </Suspense>
  );
}
