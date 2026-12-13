import { Suspense } from "react";
import { CONSOLE_NAV } from "@/lib/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { requireSession } from "@/lib/auth/session";
import { SiteLogo } from "@/components/site/site-logo";
import { NavLink } from "./nav-link";
import { NotificationBell } from "./notification-bell";
import { MobileNav } from "./mobile-nav";

export async function ConsoleShell({ children }: { children: React.ReactNode }) {
  // 会话有效性已由 proxy 在渲染前校验，这里取一次用于渲染菜单（同一请求内走缓存）
  const session = await requireSession();
  const granted = new Set(session.permissions);
  const navItems = CONSOLE_NAV.filter((item) => granted.has(item.code));

  // 跨租户管理只对平台管理员开放，不占用租户内的权限码
  if (session.roles.some((role) => role.code === "platform_admin")) {
    navItems.push({
      code: "platform",
      label: "租户管理",
      href: "/console/platform/tenants",
      ready: true,
    });
  }

  return (
    <div className="flex min-h-screen bg-surface">
      {/* 键盘用户第一下 Tab 就能跳过侧边栏直达内容 */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        跳到主要内容
      </a>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-background lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <SiteLogo />
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <NavLink key={item.code} item={item} />
          ))}
        </nav>
        <div className="border-t border-line p-3 text-xs text-muted">
          {session.tenant.name}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-line bg-background px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <MobileNav items={navItems} tenantName={session.tenant.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{session.user.name}</p>
              <p className="truncate text-xs text-muted">{session.tenant.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <form action="/console/search" className="hidden md:block">
              <input
                name="q"
                type="search"
                placeholder="搜索申请、事项、成员…"
                aria-label="搜索"
                className="w-56 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
              />
            </form>
            <Suspense fallback={<span className="h-8 w-8" />}>
              <NotificationBell tenantId={session.tenant.id} userId={session.user.id} />
            </Suspense>
            <span className="hidden rounded-full bg-surface px-3 py-1 text-xs text-muted sm:block">
              {session.roles.map((role) => role.name).join(" · ") || "无角色"}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:bg-surface hover:text-foreground"
              >
                退出登录
              </button>
            </form>
          </div>
        </header>
        <main id="main-content" className="flex-1 p-6">
        {children}
      </main>
      </div>
    </div>
  );
}
