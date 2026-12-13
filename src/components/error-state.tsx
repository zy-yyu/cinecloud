"use client";

import Link from "next/link";
import { Button } from "./ui";

/** 统一错误边界内容：不暴露堆栈，只给人话 + 重试 */
export function ErrorState({ error, reset, area }: { error: Error & { digest?: string }; reset: () => void; area: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-4xl">🎬</p>
      <h1 className="text-base font-semibold">{area}出了点问题</h1>
      <p className="max-w-sm text-xs text-muted">{error.message || "请稍后重试，若持续出现请联系值班经理"}</p>
      <Button onClick={reset}>重新加载</Button>
      <Link href="/" className="text-xs text-brand">返回入口页</Link>
    </div>
  );
}
