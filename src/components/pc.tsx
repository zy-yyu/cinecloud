"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api, clearSession, getSession, type SessionUser } from "@/lib/client";

export type NavItem = { href: string; label: string };

export function PcShell({ title, items, children }: { title: string; items: NavItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // 登录态来自 localStorage，首屏与 SSR 不一致，挂载后再显示
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const session = mounted ? getSession() : null;

  function logout() {
    void api("/api/auth/logout", { method: "POST" }).catch(() => null);
    clearSession();
    router.push("/");
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-white p-4 md:flex">
        <Link href="/" className="px-2 py-2 text-sm font-semibold text-foreground">
          ← 智影云 · {title}
        </Link>
        <nav className="mt-4 flex flex-col gap-1">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-xl px-3 py-2.5 text-sm ${active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl bg-surface p-3 text-xs text-muted">
          <p className="font-medium text-foreground">{session?.userName ?? "未登录"}</p>
          {session?.roleName && session.roleName !== session.userName ? <p className="mt-0.5">{session.roleName}</p> : null}
          <button type="button" onClick={logout} className="mt-2 text-brand">退出登录</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-white px-5 py-3 md:hidden">
          <span className="text-sm font-semibold">{title}</span>
          <button type="button" onClick={logout} className="text-xs text-brand">退出</button>
        </header>
        <main id="main-content" className="flex-1 p-4 md:p-6">
          <h1 className="sr-only">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}

export function useSessionGuard(loginPath: string, allowTypes: number[]) {
  const router = useRouter();
  const [session, setSession] = useState<SessionUser | null>(null);
  // 依赖用字符串：调用方传的是数组字面量，直接进 deps 会每次渲染都变化
  const allowedKey = allowTypes.join(",");

  useEffect(() => {
    const current = getSession();
    if (!current || !allowedKey.split(",").map(Number).includes(current.userType)) {
      router.replace(loginPath);
      return;
    }
    setSession((prev) => (prev?.userId === current.userId ? prev : current));
  }, [loginPath, allowedKey, router]);

  return session;
}
