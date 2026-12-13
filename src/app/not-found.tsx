import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-6">
      <div className="w-full max-w-md space-y-4 text-center">
        <p className="text-sm font-medium text-brand">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">这个页面不存在</h1>
        <p className="text-sm text-muted">
          链接可能已失效，或内容已被移除。可以去官网首页，或直接进入控制台。
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-background hover:text-foreground"
          >
            返回官网
          </Link>
          <Link
            href="/console"
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
          >
            进入控制台
          </Link>
        </div>
      </div>
    </main>
  );
}
