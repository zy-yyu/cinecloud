"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { JsonImportResult } from "@/lib/import/result";

/**
 * 粘贴 JSON 导入的通用界面（表单定义与流程定义共用）。
 *
 * 两者除了文案、返回地址与调用的动作之外完全一致，所以只保留这一份实现。
 */
export function JsonImportForm({
  heading,
  hint,
  placeholder,
  backHref,
  backLabel,
  listHref,
  listLabel,
  action,
}: {
  heading: string;
  hint: string;
  placeholder: string;
  backHref: string;
  backLabel: string;
  listHref: string;
  listLabel: string;
  action: (text: string) => Promise<JsonImportResult>;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [result, setResult] = useState<JsonImportResult | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setResult(null);
    startTransition(async () => {
      const summary = await action(text);
      setResult(summary);
      if (summary.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">{heading}</h2>
        <p className="mt-1 text-xs leading-6 text-muted">{hint}</p>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={14}
          spellCheck={false}
          placeholder={placeholder}
          className="mt-3 w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs leading-6 outline-none transition-colors focus:border-brand/60"
        />

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={submit}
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
          {result.ok && result.code ? (
            <div className="mt-2 text-sm">
              <p className="text-emerald-600">
                已创建草稿：{result.name}（<span className="font-mono">{result.code}</span>）
              </p>
              {result.renamed ? (
                <p className="mt-1 text-xs text-amber-600">原编码已存在，已自动改为上面的新编码</p>
              ) : null}
              <Link href={listHref} className="mt-3 inline-block text-xs text-brand hover:underline">
                {listLabel}
              </Link>
            </div>
          ) : (
            <p className="mt-2 text-sm text-red-600">{result.error ?? "导入失败"}</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
