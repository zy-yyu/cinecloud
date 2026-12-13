"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, saveSession } from "@/lib/client";
import { Button, Field, inputClass, Toast } from "@/components/ui";

type Props = {
  title: string;
  subtitle: string;
  userType: number;
  redirect: string;
  demo: { account: string; password: string }[];
};

export function LoginForm({ title, subtitle, userType, redirect, demo }: Props) {
  const router = useRouter();
  const [account, setAccount] = useState(demo[0]?.account ?? "");
  const [password, setPassword] = useState(demo[0]?.password ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ token: string; userId: number; userName: string; userType: number; cinemaId: number | null; roleName: string; phone: string | null }>(
        "/api/auth/login",
        { method: "POST", body: JSON.stringify({ account, password, userType }) },
      );
      saveSession(data.token, {
        userId: data.userId,
        userName: data.userName,
        userType: data.userType,
        cinemaId: data.cinemaId,
        roleName: data.roleName,
        phone: data.phone,
      });
      router.push(redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-5 rounded-3xl border border-line bg-white p-7 shadow-[0_20px_60px_-30px_rgba(16,24,40,0.35)]">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>

      <Field label="账号">
        <input className={inputClass} value={account} onChange={(event) => setAccount(event.target.value)} autoComplete="username" />
      </Field>
      <Field label="密码">
        <input type="password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
      </Field>

      <Button onClick={submit} disabled={loading}>
        {loading ? "登录中…" : "登录"}
      </Button>

      <div className="rounded-xl bg-surface px-3 py-2 text-xs leading-6 text-muted">
        演示账号：
        {demo.map((item) => (
          <button
            key={item.account}
            type="button"
            className="mx-1 underline decoration-dotted"
            onClick={() => {
              setAccount(item.account);
              setPassword(item.password);
            }}
          >
            {item.account}
          </button>
        ))}
      </div>

      <Toast message={error} tone="error" />
    </div>
  );
}
