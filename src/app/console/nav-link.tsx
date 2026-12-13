"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/navigation";

export function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = pathname === item.href;

  const className = [
    "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
    active
      ? "bg-brand-soft font-medium text-brand"
      : item.ready
        ? "text-muted hover:bg-surface hover:text-foreground"
        : "cursor-not-allowed text-muted/50",
  ].join(" ");

  if (!item.ready) {
    return (
      <span className={className} aria-disabled="true">
        {item.label}
        <span className="text-[10px] tracking-wide text-muted/50">待建</span>
      </span>
    );
  }

  return (
    <Link href={item.href} className={className} aria-current={active ? "page" : undefined}>
      {item.label}
    </Link>
  );
}
