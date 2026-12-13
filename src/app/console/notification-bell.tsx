import Link from "next/link";
import { prisma } from "@/lib/db";

/** 顶栏铃铛：显示未读通知数 */
export async function NotificationBell({ tenantId, userId }: { tenantId: string; userId: string }) {
  const unread = await prisma.notification.count({
    where: { tenantId, userId, readAt: null },
  });

  return (
    <Link
      href="/console/notifications"
      className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-foreground"
      aria-label={unread > 0 ? `${unread} 条未读消息` : "消息"}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
        <path d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 19a2 2 0 0 0 4 0" strokeLinecap="round" />
      </svg>
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 min-w-[16px] rounded-full bg-brand px-1 text-center text-[10px] font-medium leading-4 text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
