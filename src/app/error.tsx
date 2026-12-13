"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] 未捕获错误", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="space-y-2">
        <p className="text-sm font-medium text-red-600">页面出错</p>
        <h1 className="text-2xl font-semibold tracking-tight">这一步没能完成</h1>
        <p className="max-w-md text-sm leading-6 text-muted">
          可能是网络抖动或服务端临时异常。可以重试一次；如果反复出现，请联系管理员并提供下方编号。
        </p>
        {error.digest ? (
          <p className="font-mono text-xs text-muted">错误编号：{error.digest}</p>
        ) : null}
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
        >
          重试
        </button>
        <Link
          href="/"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
