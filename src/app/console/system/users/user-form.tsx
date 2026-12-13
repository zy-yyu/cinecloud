"use client";

import { fieldClass as inputClass } from "@/components/console/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveUserAction } from "./actions";

type RoleOption = { code: string; name: string };
type DepartmentOption = { id: string; name: string };

export type UserDraft = {
  id?: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  departmentId: string;
  roleCodes: string[];
  status: "ACTIVE" | "DISABLED";
};

const EMPTY: UserDraft = {
  name: "",
  email: "",
  password: "",
  phone: "",
  departmentId: "",
  roleCodes: [],
  status: "ACTIVE",
};

const labelClass = "mb-1.5 block text-xs font-medium text-muted";

export function UserForm({
  roles,
  departments,
  initial,
}: {
  roles: RoleOption[];
  departments: DepartmentOption[];
  initial?: UserDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<UserDraft>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);

  const editing = Boolean(initial?.id);

  function set<K extends keyof UserDraft>(key: K, value: UserDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function toggleRole(code: string) {
    setDraft((prev) => ({
      ...prev,
      roleCodes: prev.roleCodes.includes(code)
        ? prev.roleCodes.filter((item) => item !== code)
        : [...prev.roleCodes, code],
    }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await saveUserAction(
        {
          name: draft.name,
          email: draft.email,
          password: draft.password || undefined,
          phone: draft.phone,
          departmentId: draft.departmentId,
          roleCodes: draft.roleCodes,
          status: draft.status,
        },
        initial?.id,
      );

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/system/users");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">账号信息</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="name">姓名</label>
            <input id="name" className={inputClass} value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={20} />
          </div>
          <div>
            <label className={labelClass} htmlFor="email">邮箱（登录账号）</label>
            <input id="email" type="email" className={inputClass} value={draft.email} onChange={(e) => set("email", e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="password">
              {editing ? "重置密码（留空则不修改）" : "初始密码"}
            </label>
            <input
              id="password"
              type="password"
              className={inputClass}
              value={draft.password}
              onChange={(e) => set("password", e.target.value)}
              placeholder={editing ? "不修改请留空" : "至少 8 位"}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="phone">手机号（可选）</label>
            <input id="phone" className={inputClass} value={draft.phone} onChange={(e) => set("phone", e.target.value)} maxLength={20} />
          </div>
          <div>
            <label className={labelClass} htmlFor="departmentId">部门（可选）</label>
            <select id="departmentId" className={inputClass} value={draft.departmentId} onChange={(e) => set("departmentId", e.target.value)}>
              <option value="">不指定</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>状态</label>
            <div className="flex items-center gap-5 pt-2">
              {(["ACTIVE", "DISABLED"] as const).map((value) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="status" checked={draft.status === value} onChange={() => set("status", value)} className="accent-brand" />
                  {value === "ACTIVE" ? "启用" : "停用"}
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">角色</h2>
        <p className="mt-1 text-xs text-muted">角色决定这个账号能看到哪些菜单。至少选择一个。</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {roles.map((role) => (
            <label key={role.code} className="flex items-start gap-2 rounded-lg border border-line px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={draft.roleCodes.includes(role.code)}
                onChange={() => toggleRole(role.code)}
                className="mt-0.5 accent-brand"
              />
              <span>
                <span className="font-medium">{role.name}</span>
                <span className="ml-1 text-xs text-muted">{role.code}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60">
          {pending ? "保存中…" : editing ? "保存修改" : "创建账号"}
        </button>
        <Link href="/console/system/users" className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground">
          取消
        </Link>
      </div>
    </form>
  );
}
