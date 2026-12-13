"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

/** 批量导入的统一呈现形状：页面把各自的结果映射成它 */
export type PasteImportRows = {
  ok: boolean;
  error?: string;
  created: { label: string; note?: string }[];
  skipped: { label: string; reason: string }[];
  failed: { line: number; label: string; message: string }[];
};

/**
 * 粘贴文本批量导入的通用界面（用户、部门共用）。
 *
 * 两者只差文案、示例与调用的动作，之前各写了一份 130 行左右的实现。
 */
export function PasteImportForm({
  title,
  hint,
  example,
  backHref,
  backLabel,
  submit,
}: {
  title: string;
  hint: ReactNode;
  example: string;
  backHref: string;
  backLabel: string;
  submit: (text: string) => Promise<PasteImportRows>;
}) {
  const router = useRouter();
  const [text, setText] = useState(example);
  const [result, setResult] = useState<PasteImportRows | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setResult(null);
    startTransition(async () => {
      const summary = await submit(text);
      setResult(summary);
      if (summary.ok && summary.created.length > 0) router.refresh();
    });
  }

  const passwords = result?.created.filter((row) => row.note) ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-background p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button
            type="button"
            onClick={() => setText(example)}
            className="text-xs text-muted hover:text-foreground"
          >
            填入示例
          </button>
        </div>

        <div className="mt-1 text-xs leading-6 text-muted">{hint}</div>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={12}
          spellCheck={false}
          className="mt-3 w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs leading-6 outline-none transition-colors focus:border-brand/60"
        />

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={run}
            disabled={pending || text.trim().length === 0}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "导入中…" : "开始导入"}
          </button>
          <Link
            href={backHref}
            className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            {backLabel}
          </Link>
        </div>
      </section>

      {result ? (
        <section className="rounded-xl border border-line bg-background p-6">
          <h2 className="text-sm font-semibold">导入结果</h2>

          {result.error ? (
            <p className="mt-2 text-sm text-red-600">{result.error}</p>
          ) : (
            <p className="mt-1 text-xs text-muted">
              成功 {result.created.length} 个 · 跳过 {result.skipped.length} 个 · 失败{" "}
              {result.failed.length} 个
            </p>
          )}

          {passwords.length > 0 ? (
            <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="text-xs font-medium text-amber-800">
                以下初始密码只显示这一次，请立即转交本人并提醒登录后修改
              </p>
              <ul className="mt-2 space-y-1 font-mono text-xs text-amber-900">
                {passwords.map((row) => (
                  <li key={row.label}>
                    {row.label} — {row.note}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.created.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs font-medium text-emerald-600">已创建</p>
              <p className="mt-1 text-xs text-muted">
                {result.created.map((row) => row.label).join("、")}
              </p>
            </div>
          ) : null}

          {result.skipped.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs font-medium text-muted">已跳过</p>
              <ul className="mt-1 space-y-0.5 text-xs text-muted">
                {result.skipped.map((row) => (
                  <li key={row.label}>
                    <span className="font-mono">{row.label}</span> — {row.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.failed.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs font-medium text-red-600">未通过</p>
              <ul className="mt-1 space-y-0.5 text-xs text-red-600/90">
                {result.failed.map((row) => (
                  <li key={`${row.line}-${row.label}`}>
                    第 {row.line} 行 · <span className="font-mono">{row.label || "—"}</span> — {row.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
