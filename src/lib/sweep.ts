import { prisma } from "@/lib/db";

/** 超时未支付的订单关闭：释放座位、退还优惠券、订单置为已关闭 */
export async function closeExpiredOrders(now = new Date()): Promise<number> {
  const expired = await prisma.ticketOrder.findMany({
    where: { orderStatus: 0, lockExpireTime: { lt: now } },
    include: { items: true },
  });

  for (const order of expired) {
    const seatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);
    await prisma.$transaction(async (tx) => {
      if (seatIds.length > 0) {
        await tx.$executeRaw`
          UPDATE biz_screening_seat
             SET sale_status = 0, order_id = NULL, version = version + 1
           WHERE id = ANY(${seatIds}) AND sale_status = 1`;
      }
      await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 5, lockExpireTime: null } });
      if (order.couponId) {
        await tx.coupon.update({ where: { couponId: order.couponId }, data: { useStatus: 0 } });
      }
    });
  }

  return expired.length;
}

/** 释放过期锁座：180 秒内未下单的座位回到空闲 */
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

/** 超过计划时间还没闭环的工单置为「已超时」（0/1 → 3），可被其他人补位接单 */
export async function markOverdueWorkOrders(now = new Date()): Promise<number> {
  return prisma.$executeRaw`
    UPDATE biz_work_order
       SET wo_status = 3
     WHERE wo_status IN (0, 1)
       AND plan_time IS NOT NULL
       AND plan_time < ${now}`;
}

/** 读座位图、锁座前顺带清理一次，幂等 */
export async function sweepExpired(now = new Date()): Promise<{ closed: number; released: number; overdue: number }> {
  const closed = await closeExpiredOrders(now);
  const released = await releaseExpiredLocks(now);
  const overdue = await markOverdueWorkOrders(now);
  return { closed, released, overdue };
}
