"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavItem } from "@/lib/navigation";

/**
 * 小屏导航抽屉。
 * 桌面端侧边栏在 lg 以下隐藏，没有它就等于手机上无法切换模块。
 */
export function MobileNav({ items, tenantName }: { items: NavItem[]; tenantName: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="打开导航菜单"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-foreground lg:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="关闭导航菜单"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/30"
          />
          <nav
            aria-label="主导航"
            className="absolute left-0 top-0 flex h-full w-64 flex-col border-r border-line bg-background shadow-xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <span className="text-sm font-semibold">导航</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭"
                className="text-sm text-muted hover:text-foreground"
              >
                关闭
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              {items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-lg px-3 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-brand-soft font-medium text-brand"
                        : "text-muted hover:bg-surface hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="border-t border-line p-3 text-xs text-muted">{tenantName}</div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
