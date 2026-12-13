"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { NOTIFICATION_TYPES, type NotificationTypeKey } from "@/lib/notification/types";

export type PreferenceResult = { ok: true } | { ok: false; error: string };

export async function saveNotificationPreferencesAction(
  choices: { type: NotificationTypeKey; inApp: boolean; email: boolean }[],
): Promise<PreferenceResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  const valid = choices.filter((item) => NOTIFICATION_TYPES.includes(item.type));
  if (valid.length === 0) return { ok: false, error: "没有可保存的设置" };

  await prisma.$transaction(
    valid.map((item) =>
      prisma.notificationPreference.upsert({
        where: { userId_type: { userId: session.user.id, type: item.type } },
        create: { userId: session.user.id, type: item.type, inApp: item.inApp, email: item.email },
        update: { inApp: item.inApp, email: item.email },
      }),
    ),
  );

  revalidatePath("/console/settings/notifications");
  return { ok: true };
}
