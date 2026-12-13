"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

/** 把当前用户的通知全部标记为已读 */
export async function markAllReadAction(): Promise<void> {
  const session = await getSession();
  if (!session) return;

  await prisma.notification.updateMany({
    where: { tenantId: session.tenant.id, userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/console/notifications");
  revalidatePath("/console");
}

/** 标记单条已读：只允许操作自己的通知 */
export async function markReadAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) return;

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await prisma.notification.updateMany({
    where: { id, tenantId: session.tenant.id, userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/console/notifications");
  revalidatePath("/console");
}
