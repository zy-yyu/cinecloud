"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inputClass, labelClass } from "@/components/console/ui";
import { saveDepartmentAction } from "./actions";

export type DepartmentDraft = {
  id?: string;
  name: string;
  code: string;
  parentId: string;
  sort: number;
};

export function DepartmentForm({
  options,
  initial,
}: {
  options: { id: string; name: string; depth: number }[];
  initial?: DepartmentDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<DepartmentDraft>(
    initial ?? { name: "", code: "", parentId: "", sort: 0 },
  );
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await saveDepartmentAction(
        {
          name: draft.name,
          code: draft.code,
          parentId: draft.parentId || null,
          sort: draft.sort,
        },
        initial?.id,
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/system/departments");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="name">部门名称</label>
            <input
              id="name"
              className={inputClass}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="例如：教务处"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="code">部门编码</label>
            <input
              id="code"
              className={inputClass}
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toLowerCase() })}
              placeholder="例如：academic-office"
              disabled={Boolean(initial?.id)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="parentId">上级部门</label>
            <select
              id="parentId"
              className={inputClass}
              value={draft.parentId}
              onChange={(e) => setDraft({ ...draft, parentId: e.target.value })}
            >
              <option value="">（顶级部门）</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {"　".repeat(option.depth)}
                  {option.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sort">排序</label>
            <input
              id="sort"
              type="number"
              min={0}
              max={9999}
              className={inputClass}
              value={draft.sort}
              onChange={(e) => setDraft({ ...draft, sort: Number(e.target.value) })}
            />
            <p className="mt-1 text-xs text-muted">数字越小越靠前。</p>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "保存中…" : initial?.id ? "保存部门" : "创建部门"}
        </button>
        <Link
          href="/console/system/departments"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
