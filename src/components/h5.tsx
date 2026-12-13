"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const tabs = [
  { href: "/audience", label: "影讯", icon: "🎬" },
  { href: "/audience/orders", label: "订单", icon: "🎟️" },
  { href: "/audience/member", label: "我的", icon: "👤" },
];

export function H5Shell({ children, nav = true }: { children: ReactNode; nav?: boolean }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#f5f6f8] shadow-[0_0_40px_rgba(16,24,40,0.08)]">
      <div className="flex-1 pb-20">{children}</div>

      {nav ? (
        <nav className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-[390px] -translate-x-1/2 border-t border-line bg-white/95 backdrop-blur">
          {tabs.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs ${active ? "text-brand" : "text-muted"}`}
              >
                <span className="text-lg">{tab.icon}</span>
                {tab.label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}

export function H5Header({ title, back, extra }: { title: string; back?: string; extra?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur">
      {back ? (
        <Link href={back} aria-label="返回" className="flex size-8 items-center justify-center rounded-full bg-surface text-sm">
          <span aria-hidden="true">←</span>
        </Link>
      ) : null}
      <h1 className="flex-1 truncate text-base font-semibold">{title}</h1>
      {extra}
    </header>
  );
}
