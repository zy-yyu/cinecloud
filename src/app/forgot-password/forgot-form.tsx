"use client";

import { useActionState } from "react";
import { requestResetAction, type ForgotState } from "./actions";

const initial: ForgotState = {};

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestResetAction, initial);

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-medium text-muted">
          登录邮箱
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-lg border border-line bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand/60"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
      >
        {pending ? "发送中…" : "发送重置链接"}
      </button>

      {state.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      {state.done ? (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs leading-6 text-muted">{state.message}</p>
      ) : null}
    </form>
  );
}
