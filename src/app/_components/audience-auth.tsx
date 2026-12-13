"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, saveSession } from "@/lib/client";
import { Button, Field, inputClass, Toast } from "@/components/ui";
import { LoginForm } from "./login-form";

type Session = { token: string; userId: number; userName: string; userType: number; cinemaId: number | null; roleName: string; phone: string | null };

export function AudienceAuth() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [phone, setPhone] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function register() {
    if (password !== confirm) {
      setError("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<Session>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ phone, password, nickname }),
      });
      saveSession(data.token, {
        userId: data.userId,
        userName: data.userName,
        userType: data.userType,
        cinemaId: data.cinemaId,
        roleName: data.roleName,
        phone: data.phone,
      });
      router.push("/audience");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "注册失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="mx-auto flex w-full max-w-sm gap-2 rounded-2xl border border-line bg-white p-1.5">
        {(["login", "register"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setMode(item);
              setError(null);
            }}
            className={`min-h-10 flex-1 rounded-xl text-sm ${mode === item ? "bg-brand text-white" : "text-muted"}`}
          >
            {item === "login" ? "登录" : "注册"}
          </button>
        ))}
      </div>

      {mode === "login" ? (
        <>
        <div className="text-center text-xs">
          <Link href="/audience/forgot" className="text-brand">忘记密码？</Link>
        </div>
        <LoginForm
          title="观众登录"
          subtitle="登录后可购票、查看电子票与会员权益"
          userType={1}
          redirect="/audience"
          demo={[{ account: "audience", password: "Audience@123" }]}
        />
        </>
      ) : (
        <div className="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-line bg-white p-7 shadow-[0_20px_60px_-30px_rgba(16,24,40,0.35)]">
          <div>
            <h1 className="text-xl font-semibold">注册观众账号</h1>
            <p className="mt-1 text-sm text-muted">手机号即账号，注册后自动登录</p>
          </div>

          <Field label="手机号">
            <input className={inputClass} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="11 位手机号" inputMode="numeric" />
          </Field>
          <Field label="昵称（可选）">
            <input className={inputClass} value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="影迷小张" />
          </Field>
          <Field label="密码" hint="至少 8 位">
            <input type="password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="确认密码">
            <input type="password" className={inputClass} value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>

          <Button onClick={register} disabled={loading}>{loading ? "注册中…" : "注册并登录"}</Button>
          <Toast message={error} tone="error" />
        </div>
      )}
    </div>
  );
}
