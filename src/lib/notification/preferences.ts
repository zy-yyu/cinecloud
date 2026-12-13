import type { Prisma } from "@/generated/prisma/client";
import type { ChannelChoice, NotificationTypeKey } from "./types";

export {
  DEFAULT_CHOICE,
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABEL,
  resolveChoice,
  type ChannelChoice,
  type NotificationTypeKey,
} from "./types";

type Tx = Prisma.TransactionClient;

/** 事务内读取偏好：通知与业务同生共死，偏好也读同一份数据 */
export async function choiceInTx(tx: Tx, userId: string, type: NotificationTypeKey): Promise<ChannelChoice> {
  const row = await tx.notificationPreference.findUnique({
    where: { userId_type: { userId, type } },
    select: { inApp: true, email: true },
  });
  return row ? { inApp: row.inApp, email: row.email } : { inApp: true, email: true };
}
