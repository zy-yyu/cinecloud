import { prisma } from "@/lib/db";
import { readSmtpConfig, sendMail } from "./smtp";

/**
 * 把通知以邮件形式发出去。
 *
 * 调用时机必须在**事务提交之后**：SMTP 是外部慢操作，
 * 放进事务会把数据库连接一直占着，且邮件发出却回滚会造成误导。
 *
 * 失败只记日志，不影响主流程——邮件是附加能力，不是业务前提。
 */
export async function dispatchNotificationEmails(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  if (!readSmtpConfig()) return; // 未配置 SMTP 时静默跳过

  const notifications = await prisma.notification.findMany({
    where: { id: { in: notificationIds } },
    include: { user: { select: { id: true, email: true, name: true } } },
  });

  // 用户关掉了某类通知的邮件，就别发：一次查出所有相关偏好
  const preferences = await prisma.notificationPreference.findMany({
    where: { userId: { in: [...new Set(notifications.map((item) => item.user.id))] }, email: false },
    select: { userId: true, type: true },
  });
  const mutedEmails = new Set(preferences.map((row) => `${row.userId}:${row.type}`));

  // 演示/测试环境常有一个"总收件箱"：把所有外发邮件转投到固定地址，
  // 既能验证链路，又避免向不存在的演示邮箱发送造成退信
  const redirectTo = process.env.MAIL_REDIRECT_TO?.trim();

  for (const notification of notifications) {
    const originalTo = notification.user.email;
    if (!originalTo) continue;
    if (mutedEmails.has(`${notification.user.id}:${notification.type}`)) continue;

    const to = redirectTo || originalTo;
    const subject = redirectTo ? `[→ ${originalTo}] ${notification.title}` : notification.title;

    try {
      await sendMail({
        from: "",
        to,
        subject,
        text: [notification.body ?? "", notification.link ?? ""].filter(Boolean).join("\n\n"),
      });
    } catch (error) {
      console.error("[mail] 发送失败", notification.id, (error as Error).message);
    }
  }
}
