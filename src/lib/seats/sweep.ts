import { prisma } from "@/lib/db";

/**
 * 释放过期锁座：180 秒内未下单的座位回到空闲。
 * 没有独立定时任务，读座位图与锁座前顺带清理一次（幂等）。
 */
export async function releaseExpiredLocks(now = new Date()): Promise<number> {
  const released = await prisma.$executeRaw`
    UPDATE biz_screening_seat st
       SET sale_status = 0, order_id = NULL, version = version + 1
     WHERE st.sale_status = 1
       AND NOT EXISTS (
         SELECT 1 FROM biz_seat_lock l
          WHERE l.seat_id = st.id AND l.expire_time > ${now}
       )`;

  await prisma.seatLock.deleteMany({ where: { expireTime: { lt: now } } });
  return released;
}
