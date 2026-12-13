import type { Metadata } from "next";
import Link from "next/link";
import { SiteLogo } from "@/components/site/site-logo";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = {
  title: "找回密码",
};

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-6 py-16">
      <div className="w-full max-w-sm space-y-7">
        <SiteLogo />
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">找回密码</h1>
          <p className="text-sm text-muted">
            填写你的登录邮箱，我们会发送一封重置链接。链接 30 分钟内有效，且只能使用一次。
          </p>
        </div>

        <ForgotForm />

        <p className="text-center text-xs text-muted">
          <Link href="/login" className="hover:text-foreground">
            返回登录
          </Link>
        </p>
      </div>
    </main>
  );
}
