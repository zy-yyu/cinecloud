import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NOTIFICATION_TYPES, resolveChoice } from "@/lib/notification/preferences";
import { NotificationPreferenceForm } from "./notification-form";

export const metadata: Metadata = {
  title: "通知设置",
};

async function NotificationSettings() {
  const session = await requireSession();

  const rows = await prisma.notificationPreference.findMany({
    where: { userId: session.user.id },
    select: { type: true, inApp: true, email: true },
  });

  const initial = NOTIFICATION_TYPES.map((type) => ({
    type,
    ...resolveChoice(rows, type),
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="通知设置" description="决定哪些消息打扰你——按类型分别控制站内信与邮件。" />

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">提醒方式</h2>
        <NotificationPreferenceForm initial={initial} />
      </section>
    </div>
  );
}

export default function NotificationSettingsPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line/40" />}>
      <NotificationSettings />
    </Suspense>
  );
}
