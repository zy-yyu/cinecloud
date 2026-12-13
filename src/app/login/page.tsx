import type { Metadata } from "next";
import Link from "next/link";
import { SiteLogo } from "@/components/site/site-logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "登录",
};

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#060c19] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 hero-glow" />
        <div className="pointer-events-none absolute inset-0 hero-grid" />
        <div className="relative">
          <SiteLogo tone="dark" />
        </div>
        <div className="relative max-w-md space-y-6">
          <h1 className="text-3xl font-semibold leading-snug tracking-tight">
            一套底座，
            <br />
            跑通每一个场景
          </h1>
          <p className="text-sm leading-7 text-white/60">
            身份、权限、表单、流程与 AI 能力已经就位。登录后看到的菜单，取决于你在这个租户里的角色。
          </p>
          <ul className="space-y-2 text-sm text-white/50">
            <li>· 学生只能看到办事大厅</li>
            <li>· 审批人额外看到流程管理</li>
            <li>· 管理员进入系统管理</li>
          </ul>
        </div>
        <p className="relative text-xs text-white/30">© 2026 智影云 CineCloud</p>
      </aside>

      <main className="flex flex-col items-center justify-center gap-8 px-6 py-16">
        <div className="w-full max-w-sm space-y-7">
          <div className="space-y-2">
            <div className="lg:hidden">
              <SiteLogo />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">登录控制台</h2>
            <p className="text-sm text-muted">使用学校邮箱登录，账号由租户管理员分配。</p>
          </div>

          <LoginForm />

          <p className="flex items-center justify-center gap-3 text-center text-xs text-muted">
            <Link href="/forgot-password" className="hover:text-foreground">
              忘记密码
            </Link>
            <span className="text-line">|</span>
            <Link href="/" className="hover:text-foreground">
              返回官网
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
