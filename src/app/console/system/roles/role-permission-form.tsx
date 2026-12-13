"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveRolePermissionsAction } from "./actions";

type PermissionOption = { code: string; name: string };

export function RolePermissionForm({
  roleId,
  roleName,
  permissions,
  selected,
}: {
  roleId: string;
  roleName: string;
  permissions: PermissionOption[];
  selected: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [checked, setChecked] = useState<string[]>(selected);
  const [error, setError] = useState<string | null>(null);

  function toggle(code: string) {
    setChecked((prev) => (prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await saveRolePermissionsAction(roleId, checked);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/system/roles");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">{roleName} 的权限</h2>
        <p className="mt-1 text-xs text-muted">勾选后，属于该角色的账号重新登录即可看到对应菜单。</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {permissions.map((permission) => (
            <label key={permission.code} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={checked.includes(permission.code)}
                onChange={() => toggle(permission.code)}
                className="accent-brand"
              />
              <span className="font-medium">{permission.name}</span>
              <span className="text-xs text-muted">{permission.code}</span>
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存权限"}
        </button>
        <Link
          href="/console/system/roles"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
