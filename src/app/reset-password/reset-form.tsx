"use client";

import { useActionState } from "react";
import { completeResetAction, type ResetState } from "./actions";

const initial: ResetState = {};

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(completeResetAction, initial);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-medium text-muted">
          新密码
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className="w-full rounded-lg border border-line bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand/60"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirm" className="text-xs font-medium text-muted">
          确认新密码
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          className="w-full rounded-lg border border-line bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand/60"
        />
      </div>

      <p className="text-xs text-muted">至少 8 位，需包含字母与数字/符号中的两类</p>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
      >
        {pending ? "提交中…" : "设置新密码"}
      </button>

      {state.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
    </form>
  );
}
