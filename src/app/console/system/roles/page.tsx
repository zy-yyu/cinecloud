import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/console/ui";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "角色权限",
};

async function RoleList() {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const roles = await prisma.role.findMany({
    where: { tenantId },
    orderBy: { code: "asc" },
    include: {
      _count: { select: { users: true, permissions: true } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="角色权限"
        description="角色决定账号能看到哪些菜单。点击角色调整它包含的权限码。"
      />

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">角色</th>
              <th className="px-4 py-3 font-medium">数据范围</th>
              <th className="px-4 py-3 font-medium">账号数</th>
              <th className="px-4 py-3 font-medium">权限数</th>
              <th className="px-4 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {roles.map((role) => (
              <tr key={role.id} className="transition-colors hover:bg-surface/60">
                <td className="px-4 py-3">
                  <div className="font-medium">{role.name}</div>
                  <div className="text-xs text-muted">
                    {role.code}
                    {role.isSystem ? " · 内置" : ""}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-muted">{role.dataScope}</td>
                <td className="px-4 py-3 text-muted">{role._count.users}</td>
                <td className="px-4 py-3 text-muted">{role._count.permissions}</td>
                <td className="px-4 py-3">
                  <Link href={`/console/system/roles/${role.id}`} className="text-xs text-brand hover:underline">
                    配置权限
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-6 text-muted">
        说明：内置角色与种子数据保持一致，修改权限会立即影响该角色下的所有账号（重新登录后生效）。
        新建角色的能力尚未开放，当前通过种子数据维护。
      </p>
    </div>
  );
}

export default function RolesPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <RoleList />
    </Suspense>
  );
}
