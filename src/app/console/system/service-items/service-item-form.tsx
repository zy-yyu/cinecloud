"use client";

import { fieldClass as inputClass } from "@/components/console/ui";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useTransition } from "react";
import { saveServiceItemAction } from "./actions";

type Option = { code: string; name: string; status: string };

export type ServiceItemDraft = {
  id?: string;
  code: string;
  name: string;
  category: string;
  description: string;
  formCode: string;
  workflowCode: string;
  sort: number;
  status: "ACTIVE" | "INACTIVE";
};

const EMPTY: ServiceItemDraft = {
  code: "",
  name: "",
  category: "",
  description: "",
  formCode: "",
  workflowCode: "",
  sort: 0,
  status: "ACTIVE",
};

const labelClass = "mb-1.5 block text-xs font-medium text-muted";

export function ServiceItemForm({
  forms,
  workflows,
  categories,
  initial,
}: {
  forms: Option[];
  workflows: Option[];
  categories: string[];
  initial?: ServiceItemDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<ServiceItemDraft>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);

  const editing = Boolean(initial?.id);

  function set<K extends keyof ServiceItemDraft>(key: K, value: ServiceItemDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await saveServiceItemAction(
        {
          code: draft.code,
          name: draft.name,
          category: draft.category,
          description: draft.description,
          formCode: draft.formCode,
          workflowCode: draft.workflowCode,
          sort: Number(draft.sort) || 0,
          status: draft.status,
        },
        initial?.id,
      );

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/system/service-items");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">基本信息</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="name">
              事项名称
            </label>
            <input
              id="name"
              className={inputClass}
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="例如：物业报修"
              maxLength={40}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="code">
              事项编码
            </label>
            <input
              id="code"
              className={inputClass}
              value={draft.code}
              onChange={(e) => set("code", e.target.value.toLowerCase())}
              placeholder="例如：repair"
              maxLength={32}
              disabled={editing}
            />
            <p className="mt-1 text-xs text-muted">小写字母开头，仅含小写字母、数字与短横线，保存后不可修改</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="category">
              分类
            </label>
            <input
              id="category"
              className={inputClass}
              value={draft.category}
              onChange={(e) => set("category", e.target.value)}
              placeholder="例如：后勤服务"
              list="service-categories"
              maxLength={20}
            />
            <datalist id="service-categories">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-muted">相同分类的事项会在办事大厅归为一组</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="sort">
              排序
            </label>
            <input
              id="sort"
              type="number"
              className={inputClass}
              value={draft.sort}
              onChange={(e) => set("sort", Number(e.target.value))}
              min={0}
              max={9999}
            />
            <p className="mt-1 text-xs text-muted">数字越小越靠前</p>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="description">
              说明
            </label>
            <textarea
              id="description"
              className={`${inputClass} min-h-24 resize-y`}
              value={draft.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="一句话说明这个事项办什么，会显示在大厅卡片上"
              maxLength={200}
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">绑定表单与流程</h2>
        <p className="mt-1 text-xs text-muted">用户提交表单后，系统按这条流程创建实例并分派审批。</p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="formCode">
              表单
            </label>
            <select
              id="formCode"
              className={inputClass}
              value={draft.formCode}
              onChange={(e) => set("formCode", e.target.value)}
            >
              <option value="">请选择表单</option>
              {forms.map((form) => (
                <option key={form.code} value={form.code}>
                  {form.name}（{form.code}）{form.status !== "PUBLISHED" ? " · 未发布" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="workflowCode">
              流程
            </label>
            <select
              id="workflowCode"
              className={inputClass}
              value={draft.workflowCode}
              onChange={(e) => set("workflowCode", e.target.value)}
            >
              <option value="">请选择流程</option>
              {workflows.map((workflow) => (
                <option key={workflow.code} value={workflow.code}>
                  {workflow.name}（{workflow.code}）{workflow.status !== "PUBLISHED" ? " · 未发布" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">状态</h2>
        <div className="mt-3 flex gap-6">
          {(["ACTIVE", "INACTIVE"] as const).map((value) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="status"
                checked={draft.status === value}
                onChange={() => set("status", value)}
                className="accent-brand"
              />
              {value === "ACTIVE" ? "启用（大厅可见）" : "停用（大厅隐藏）"}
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
          {pending ? "保存中…" : editing ? "保存修改" : "创建事项"}
        </button>
        <Link
          href="/console/system/service-items"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
