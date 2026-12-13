"use client";

import { useActionState } from "react";
import { loginAction } from "@/lib/auth/actions";
import type { LoginState } from "@/lib/auth/actions";

const initialState: LoginState = { error: "" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="w-full max-w-sm space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          邮箱
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={state.email ?? ""}
          placeholder="student@demo.edu"
          className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          密码
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="tenant" className="text-sm font-medium">
          租户编码 <span className="font-normal text-muted">（可选）</span>
        </label>
        <input
          id="tenant"
          name="tenant"
          type="text"
          placeholder="demo"
          className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10"
        />
        <p className="text-xs text-muted">同一邮箱属于多个租户时，用它指定登录到哪个。</p>
      </div>

      {state.error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
      >
        {pending ? "登录中…" : "登录"}
      </button>

      {/* 演示环境才显示账号密码；正式上线时应关掉，避免公开可用凭据 */}
      {process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "1" ? (
        <div className="rounded-lg border border-dashed border-line bg-surface px-3.5 py-3 text-xs leading-6 text-muted">
          <p className="font-medium text-foreground">演示账号</p>
          <p>学生 student@demo.edu / Student@123</p>
          <p>审批人 teacher@demo.edu / Teacher@123</p>
          <p>管理员 admin@demo.edu / Admin@123</p>
        </div>
      ) : null}
    </form>
  );
}
