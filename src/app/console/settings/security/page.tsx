import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { PasswordForm, SessionList, type SessionRow } from "./security-client";

export const metadata: Metadata = {
  title: "账号安全",
};

async function SecurityPage() {
  const session = await requireSession();

  const sessions = await prisma.session.findMany({
    where: { userId: session.user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const rows: SessionRow[] = sessions.map((item) => ({
    id: item.id,
    ip: item.ip,
    userAgent: item.userAgent,
    createdAt: item.createdAt.toISOString(),
    expiresAt: item.expiresAt.toISOString(),
    current: item.id === session.sessionId,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="账号安全"
        description={`当前账号 ${session.user.email}。密码修改后，其他设备会自动下线。`}
      />

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">修改密码</h2>
        <PasswordForm />
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">登录设备</h2>
          <span className="text-xs text-muted">共 {rows.length} 台</span>
        </div>
        <SessionList sessions={rows} />
      </section>
    </div>
  );
}

export default function SecuritySettingsPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line/40" />}>
      <SecurityPage />
    </Suspense>
  );
}
