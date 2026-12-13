import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notification";
import { dispatchNotificationEmails } from "@/lib/mail/dispatch";

/** 超过多少小时未处理算「超时」 */
export function reminderThresholdHours(): number {
  const raw = Number(process.env.TASK_REMIND_HOURS ?? "24");
  return Number.isFinite(raw) && raw > 0 ? raw : 24;
}

/** 同一待办两次催办的最小间隔 */
export function reminderIntervalHours(): number {
  const raw = Number(process.env.TASK_REMIND_INTERVAL_HOURS ?? "24");
  return Number.isFinite(raw) && raw > 0 ? raw : 24;
}

/**
 * 是否该催办（纯函数，便于单测）。
 * 规则：挂起时间超过阈值，且距上次催办已超过间隔。
 */
export function isDueForReminder(
  task: { createdAt: Date; remindedAt: Date | null },
  now: Date,
  thresholdHours: number,
  intervalHours: number,
): boolean {
  const ageHours = (now.getTime() - task.createdAt.getTime()) / 3_600_000;
  if (ageHours < thresholdHours) return false;
  if (!task.remindedAt) return true;

  const sinceLast = (now.getTime() - task.remindedAt.getTime()) / 3_600_000;
  return sinceLast >= intervalHours;
}

export type ReminderSummary = { scanned: number; reminded: number };

/**
 * 扫描超时待办并催办。
 * 用 remindedAt 去重，避免同一个待办每天刷屏。
 */
export async function runTaskReminders(limit = 200): Promise<ReminderSummary> {
  const now = new Date();
  const threshold = reminderThresholdHours();
  const interval = reminderIntervalHours();

  const since = new Date(now.getTime() - threshold * 3_600_000);

  const tasks = await prisma.workflowTask.findMany({
    where: {
      status: "PENDING",
      createdAt: { lte: since },
      OR: [{ remindedAt: null }, { remindedAt: { lte: new Date(now.getTime() - interval * 3_600_000) } }],
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: {
      instance: { select: { id: true, definition: { select: { name: true } } } },
    },
  });

  const due = tasks.filter((task) => isDueForReminder(task, now, threshold, interval));
  const emailIds: string[] = [];

  for (const task of due) {
    await prisma.$transaction(async (tx) => {
      const created = await createNotification(tx, {
        tenantId: task.tenantId,
        userId: task.assigneeId,
        type: "TASK_ASSIGNED",
        title: `催办：${task.nodeName} 已等待超过 ${threshold} 小时`,
        body: `「${task.instance.definition.name}」有一条待办挂在你名下，请尽快处理`,
        link: `/console/workflow/${task.instanceId}`,
        instanceId: task.instanceId,
      });

      if (created) emailIds.push(created.id);

      await tx.workflowTask.update({ where: { id: task.id }, data: { remindedAt: now } });
    });
  }

  if (emailIds.length > 0) void dispatchNotificationEmails(emailIds);

  return { scanned: tasks.length, reminded: due.length };
}
