import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/console/ui";
import { runIntegrityChecks } from "@/lib/system/integrity";

export const metadata: Metadata = {
  title: "数据自检",
};

async function IntegrityBoard() {
  const session = await requirePermission("system");
  const checks = await runIntegrityChecks(session.tenant.id);
  const problems = checks.filter((check) => check.count > 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="数据自检"
        description="查「结构上不该出现」的状态。每次打开页面实时查询，不需要定时任务。"
      />

      <p
        className={`rounded-xl border px-4 py-3 text-sm ${
          problems.length === 0
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-800"
        }`}
      >
        {problems.length === 0
          ? "全部检查项通过，没有发现异常数据。"
          : `发现 ${problems.length} 类异常，共 ${problems.reduce((sum, item) => sum + item.count, 0)} 条记录。`}
      </p>

      <div className="space-y-3">
        {checks.map((check) => (
          <section
            key={check.key}
            className={`rounded-xl border p-5 ${
              check.count > 0 ? "border-amber-300 bg-background" : "border-line bg-background"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">{check.label}</h2>
                <p className="mt-1 text-xs text-muted">{check.hint}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs ${
                  check.count > 0 ? "bg-amber-100 text-amber-800" : "bg-surface text-muted"
                }`}
              >
                {check.count > 0 ? `${check.count} 条` : "正常"}
              </span>
            </div>

            {check.samples.length > 0 ? (
              <ul className="mt-3 space-y-1 rounded-lg bg-surface px-3 py-2 text-xs text-muted">
                {check.samples.map((sample) => (
                  <li key={sample} className="font-mono">
                    {sample}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

export default function IntegrityPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <IntegrityBoard />
    </Suspense>
  );
}
