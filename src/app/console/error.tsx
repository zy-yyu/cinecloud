"use client";

import Link from "next/link";
import { useEffect } from "react";

/** 控制台级错误边界：某个页面出错时，仍保留整体框架可用 */
export default function ConsoleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[console] 页面出错", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-red-200 bg-red-50/60 p-8 text-center">
      <p className="text-sm font-medium text-red-700">这个页面加载失败了</p>
      <p className="text-sm text-red-600/80">
        可能是网络波动或数据异常。可以重试，或返回工作台继续操作。
      </p>
      {error.digest ? <p className="text-xs text-red-500/70">错误编号：{error.digest}</p> : null}
      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
        >
          重试
        </button>
        <Link
          href="/console"
          className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          返回工作台
        </Link>
      </div>
    </div>
  );
}
