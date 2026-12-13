/**
 * 通知类型的纯常量与纯函数。
 * 这个文件会被客户端组件引用，**不能 import prisma 或任何 Node 内置模块**，
 * 否则 Turbopack 会把服务端依赖打进浏览器包（构建时报 Can't resolve 'fs'）。
 */
export const NOTIFICATION_TYPES = ["TASK_ASSIGNED", "INSTANCE_FINISHED", "INSTANCE_REJECTED"] as const;
export type NotificationTypeKey = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABEL: Record<NotificationTypeKey, string> = {
  TASK_ASSIGNED: "有新待办",
  INSTANCE_FINISHED: "申请办结",
  INSTANCE_REJECTED: "申请被驳回",
};

export type ChannelChoice = { inApp: boolean; email: boolean };

export const DEFAULT_CHOICE: ChannelChoice = { inApp: true, email: true };

/**
 * 计算某个用户对某类通知的偏好。
 * 没有记录 = 默认全开，这样新用户不用配置就有完整提醒。
 */
export function resolveChoice(
  rows: { type: string; inApp: boolean; email: boolean }[],
  type: NotificationTypeKey,
): ChannelChoice {
  const row = rows.find((item) => item.type === type);
  return row ? { inApp: row.inApp, email: row.email } : DEFAULT_CHOICE;
}
