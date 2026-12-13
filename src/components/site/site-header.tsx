import Link from "next/link";
import { site } from "@/lib/site";
import { SiteLogo } from "./site-logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <SiteLogo />
        <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
          {site.nav.map((item) =>
            item.href.startsWith("#") ? (
              <a key={item.label} href={item.href} className="transition-colors hover:text-foreground">
                {item.label}
              </a>
            ) : (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden text-sm text-muted transition-colors hover:text-foreground sm:block">
            登录
          </Link>
          <Link
            href="/console"
            className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
          >
            进入控制台
          </Link>
        </div>
      </div>
    </header>
  );
}
