"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Button, Card, Field, Toast, inputClass } from "@/components/ui";

export default function ForgotPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  async function sendCode() {
    setLoading(true);
    try {
      const result = await api<{ code?: string; expiresIn: number }>("/api/auth/code", { method: "POST", body: JSON.stringify({ phone }) });
      setSent(true);
      setToast(result.code ? `演示环境验证码：${result.code}（5 分钟内有效）` : "验证码已发送，请查收短信（5 分钟内有效）");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "发送失败");
    } finally {
      setLoading(false);
    }
  }

  async function reset() {
    setLoading(true);
    try {
      await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ phone, code, password }) });
      setToast("密码已重置，请用新密码登录");
      setTimeout(() => router.push("/audience/login"), 900);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "重置失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title="找回密码" back="/audience/login" />

      <div className="space-y-3 p-4">
        <Card className="space-y-3">
          <Field label="手机号">
            <input className={inputClass} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="11 位手机号" inputMode="numeric" />
          </Field>
          <Button onClick={sendCode} disabled={loading || phone.length !== 11}>{sent ? "重新获取验证码" : "获取验证码"}</Button>

          <Field label="验证码" hint="演示环境会在提示里直接显示">
            <input className={inputClass} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} maxLength={6} placeholder="6 位数字" inputMode="numeric" />
          </Field>
          <Field label="新密码" hint="至少 8 位">
            <input type="password" className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>

          <Button onClick={reset} disabled={loading || code.length !== 6 || password.length < 8}>重置密码</Button>
        </Card>

        <p className="text-center text-xs text-muted">
          想起来了？<Link href="/audience/login" className="text-brand">返回登录</Link>
        </p>
      </div>

      <Toast message={toast} />
    </H5Shell>
  );
}
