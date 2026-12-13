"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  changePasswordAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
} from "./actions";

export type SessionRow = {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};

function formatTime(iso: string) {
  const date = new Date(iso);
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function shortAgent(ua: string | null) {
  if (!ua) return "未知设备";
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/")
      ? "Chrome"
      : ua.includes("Firefox/")
        ? "Firefox"
        : ua.includes("Safari/")
          ? "Safari"
          : "其他浏览器";
  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("Mac OS")
      ? "macOS"
      : ua.includes("Android")
        ? "Android"
        : ua.includes("iPhone") || ua.includes("iPad")
          ? "iOS"
          : ua.includes("Linux")
            ? "Linux"
            : "未知系统";
  return `${browser} · ${os}`;
}

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);

    if (next !== confirm) {
      setMessage({ type: "error", text: "两次输入的新密码不一致" });
      return;
    }

    startTransition(async () => {
      const result = await changePasswordAction({ currentPassword: current, newPassword: next });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      setMessage({ type: "ok", text: "密码已修改，其他设备已自动下线" });
    });
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-muted">
          当前密码
          <input
            type="password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none focus:border-brand/60"
          />
        </label>
        <label className="text-xs text-muted">
          新密码
          <input
            type="password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            autoComplete="new-password"
            className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none focus:border-brand/60"
          />
        </label>
        <label className="text-xs text-muted">
          确认新密码
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            className="mt-1 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none focus:border-brand/60"
          />
        </label>
      </div>

      <p className="text-xs text-muted">
        至少 8 位，需包含字母与数字/符号中的两类，且不能是常见弱口令
      </p>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "提交中…" : "修改密码"}
        </button>
        {message ? (
          <span className={message.type === "ok" ? "text-xs text-emerald-600" : "text-xs text-red-600"}>
            {message.text}
          </span>
        ) : null}
      </div>
    </form>
  );
}

export function SessionList({ sessions }: { sessions: SessionRow[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function revoke(id: string) {
    setMessage("");
    startTransition(async () => {
      const result = await revokeSessionAction(id);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      router.refresh();
    });
  }

  function revokeOthers() {
    setMessage("");
    startTransition(async () => {
      const result = await revokeOtherSessionsAction();
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setMessage(`已下线其他设备 ${result.count ?? 0} 台`);
      router.refresh();
    });
  }

  return (
    <div className="mt-4 space-y-3">
      <ul className="space-y-2">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
          >
            <div className="min-w-0">
              <p className="text-sm">
                {shortAgent(session.userAgent)}
                {session.current ? (
                  <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] text-brand">本机</span>
                ) : null}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {session.ip ?? "未知 IP"} · 登录于 {formatTime(session.createdAt)} · 有效期至{" "}
                {formatTime(session.expiresAt)}
              </p>
            </div>
            {session.current ? (
              <span className="text-xs text-muted">当前设备</span>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => revoke(session.id)}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-red-300 hover:text-red-600 disabled:opacity-60"
              >
                下线
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={revokeOthers}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:text-foreground disabled:opacity-60"
        >
          退出其他所有设备
        </button>
        {message ? <span className="text-xs text-muted">{message}</span> : null}
      </div>
    </div>
  );
}
