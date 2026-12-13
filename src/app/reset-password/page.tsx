import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteLogo } from "@/components/site/site-logo";
import { ResetForm } from "./reset-form";
import { findResetToken } from "@/lib/auth/reset-token";

export const metadata: Metadata = {
  title: "重置密码",
};

// searchParams 必须在 Suspense 内部等待，否则整页无法预渲染
async function ResetBody({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const found = token ? await findResetToken(token) : { ok: false as const, error: "链接不完整" };

  if (!found.ok) {
    return (
      <>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">链接不可用</h1>
          <p className="text-sm text-muted">{found.error}</p>
        </div>
        <Link
          href="/forgot-password"
          className="inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
        >
          重新申请
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">设置新密码</h1>
        <p className="text-sm text-muted">设置成功后，该账号在所有设备上的登录都会失效。</p>
      </div>
      <ResetForm token={token} />
    </>
  );
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-6 py-16">
      <div className="w-full max-w-sm space-y-7">
        <SiteLogo />
        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line/40" />}>
          <ResetBody searchParams={searchParams} />
        </Suspense>
        <p className="text-center text-xs text-muted">
          <Link href="/login" className="hover:text-foreground">
            返回登录
          </Link>
        </p>
      </div>
    </main>
  );
}
