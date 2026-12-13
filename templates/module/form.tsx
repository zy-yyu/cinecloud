"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { save__Model__Action } from "./actions";

export type Draft = {
  id?: string;
  title: string;
  description: string;
  status: "OPEN" | "DONE";
};

const EMPTY: Draft = { title: "", description: "", status: "OPEN" };

const inputClass =
  "w-full rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-brand/60";
const labelClass = "mb-1.5 block text-xs font-medium text-muted";

export function __Model__Form({ initial }: { initial?: Draft }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await save__Model__Action(
        { title: draft.title, description: draft.description, status: draft.status },
        initial?.id,
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/__MOD__");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <div className="grid gap-5">
          <div>
            <label className={labelClass} htmlFor="title">
              标题
            </label>
            <input
              id="title"
              className={inputClass}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              maxLength={60}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="description">
              说明
            </label>
            <textarea
              id="description"
              className={`${inputClass} min-h-24 resize-y`}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              maxLength={500}
            />
          </div>
          <div>
            <label className={labelClass}>状态</label>
            <select
              className={inputClass}
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft["status"] })}
            >
              <option value="OPEN">进行中</option>
              <option value="DONE">已完成</option>
            </select>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "保存中…" : initial?.id ? "保存修改" : "创建"}
        </button>
        <Link
          href="/console/__MOD__"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
