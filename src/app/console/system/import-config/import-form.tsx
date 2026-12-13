"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importConfigBundleAction, type ImportConfigResult } from "./actions";

export function ConfigImportForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [result, setResult] = useState<ImportConfigResult | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setResult(null);
    startTransition(async () => {
      const summary = await importConfigBundleAction(text);
      setResult(summary);
      if (summary.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-background p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">导出</h2>
            <p className="mt-1 text-xs text-muted">
              打包组织架构、角色权限、表单、流程与事项。不含用户账号与业务数据。
            </p>
          </div>
          <a
            href="/api/export/config"
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
          >
            下载配置包
          </a>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">导入</h2>
        <p className="mt-1 text-xs leading-6 text-muted">
          粘贴配置包 JSON。**只补不覆盖**：同编码的对象一律跳过，现有配置不会被改动。
          导入的表单与流程会以草稿状态创建，确认无误后再发布。
        </p>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={12}
          spellCheck={false}
          placeholder='{"version":1,"tenant":{...},"departments":[...]}'
          className="mt-3 w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs leading-6 outline-none transition-colors focus:border-brand/60"
        />

        <div className="mt-4">
          <button
            type="button"
            onClick={submit}
            disabled={pending || text.trim().length === 0}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "导入中…" : "开始导入"}
          </button>
        </div>
      </section>

      {result ? (
        <section className="rounded-xl border border-line bg-background p-6">
          <h2 className="text-sm font-semibold">导入结果</h2>

          {result.error ? (
            <p className="mt-2 text-sm text-red-600">{result.error}</p>
          ) : (
            <p className="mt-1 text-xs text-muted">跳过 {result.skipped ?? 0} 个已存在的对象</p>
          )}

          {result.counts ? (
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">
              {[
                ["部门", result.counts.departments],
                ["角色", result.counts.roles],
                ["表单", result.counts.forms],
                ["流程", result.counts.workflows],
                ["事项", result.counts.serviceItems],
              ].map(([label, value]) => (
                <li key={label as string} className="rounded-lg bg-surface px-3 py-2">
                  <p className="text-xs text-muted">{label}</p>
                  <p className="mt-0.5 text-lg font-semibold">{value}</p>
                </li>
              ))}
            </ul>
          ) : null}

          {result.issues && result.issues.length > 0 ? (
            <ul className="mt-3 space-y-0.5 text-xs text-red-600/90">
              {result.issues.map((issue) => (
                <li key={issue}>· {issue}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
