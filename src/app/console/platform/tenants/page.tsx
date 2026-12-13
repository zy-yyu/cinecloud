import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { PageHeader, fieldClass as inputClass } from "@/components/console/ui";
import { createTenantAction, toggleTenantAction } from "./actions";

export const metadata: Metadata = {
  title: "租户管理",
};


type Query = {
  error?: string;
  created?: string;
  email?: string;
  password?: string;
};

async function TenantBoard({ query }: { query: Query }) {
  const session = await requireSession();
  if (!session.roles.some((role) => role.code === "platform_admin")) redirect("/console");

  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      plan: true,
      contactName: true,
      createdAt: true,
      _count: { select: { users: true } },
    },
  });

  const created = query.created
    ? {
        code: query.created,
        email: query.email ?? "",
        password: query.password ?? "",
      }
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="租户管理"
        description="每个租户的数据完全隔离。新建租户会同时建好三个默认角色与一个管理员账号。"
      />

      {query.error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {query.error}
        </p>
      ) : null}

      {created ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <p className="font-medium">租户「{created.code}」已创建</p>
          <p className="mt-2">
            管理员账号：<span className="font-mono">{created.email}</span>
          </p>
          <p className="mt-1">
            初始密码：<span className="font-mono font-semibold">{created.password}</span>
          </p>
          <p className="mt-2 text-xs">
            这个密码只显示这一次，请立即转给负责人并提醒他登录后修改。
          </p>
        </div>
      ) : null}

      <section className="rounded-xl border border-line bg-background">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">新建租户</h2>
          <p className="mt-1 text-xs text-muted">
            编码建好后不建议再改；管理员邮箱必须在目标租户内唯一。
          </p>
        </div>
        <form action={createTenantAction} className="grid gap-3 px-5 py-4 sm:grid-cols-2">
          <label className="text-xs text-muted">
            租户编码
            <input name="code" required placeholder="qinglan" className={`${inputClass} mt-1 font-mono`} />
          </label>
          <label className="text-xs text-muted">
            租户名称
            <input name="name" required placeholder="青蓝学院" className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            联系人（可选）
            <input name="contactName" placeholder="王老师" className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            联系电话（可选）
            <input name="contactPhone" placeholder="13800000000" className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            管理员邮箱
            <input
              name="adminEmail"
              type="email"
              required
              placeholder="admin@qinglan.edu"
              className={`${inputClass} mt-1`}
            />
          </label>
          <label className="text-xs text-muted">
            管理员姓名
            <input name="adminName" placeholder="管理员" className={`${inputClass} mt-1`} />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
            >
              创建租户
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-x-auto rounded-xl border border-line bg-background">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">编码</th>
              <th className="px-4 py-2 font-medium">名称</th>
              <th className="px-4 py-2 font-medium">成员</th>
              <th className="px-4 py-2 font-medium">状态</th>
              <th className="px-4 py-2 font-medium">创建时间</th>
              <th className="px-4 py-2 font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {tenants.map((tenant) => (
              <tr key={tenant.id}>
                <td className="px-4 py-3 font-mono text-xs">{tenant.code}</td>
                <td className="px-4 py-3">{tenant.name}</td>
                <td className="px-4 py-3 text-muted">{tenant._count.users}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      tenant.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-surface text-muted"
                    }`}
                  >
                    {tenant.status === "ACTIVE" ? "启用" : "已停用"}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-muted">
                  {new Date(tenant.createdAt).toLocaleDateString("zh-CN")}
                </td>
                <td className="px-4 py-3">
                  {tenant.id === session.tenant.id ? (
                    <span className="text-xs text-muted">当前租户</span>
                  ) : (
                    <form action={toggleTenantAction}>
                      <input type="hidden" name="id" value={tenant.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={tenant.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"}
                      />
                      <button
                        type="submit"
                        className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
                      >
                        {tenant.status === "ACTIVE" ? "停用" : "启用"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;

  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <TenantBoard query={query} />
    </Suspense>
  );
}
