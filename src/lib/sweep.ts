import { prisma } from "@/lib/db";
import { logStock } from "@/lib/stock";
import { notify } from "@/lib/messages";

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

/**
 * 卖品取货超时：超过参数 concession.pickup.expire.hours 未取货的订单自动退款并退回库存。
 * 参数缺省 24 小时；设为 0 表示关闭该策略。
 */
export async function closeExpiredPickups(now = new Date()): Promise<number> {
  const param = await prisma.sysParam.findFirst({ where: { paramKey: "concession.pickup.expire.hours" } });
  const hours = Number(param?.paramValue ?? 24);
  if (!Number.isFinite(hours) || hours <= 0) return 0;

  const deadline = new Date(now.getTime() - hours * 3_600_000);
  const expired = await prisma.concessionOrder.findMany({
    where: { payStatus: 1, pickupStatus: 0, createTime: { lt: deadline } },
    include: { items: true },
  });

  for (const order of expired) {
    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.concessionProduct.update({ where: { productId: item.productId }, data: { stock: { increment: item.quantity ?? 0 } } });
        await logStock(item.productId, 3, item.quantity ?? 0, order.orderNo, tx);
      }
      await tx.concessionOrder.update({ where: { coId: order.coId }, data: { payStatus: 2, pickupStatus: 2 } });
      if (order.memberId) await notify(order.memberId, 2, "卖品取货超时已退款", `订单 ${order.orderNo} 超过 ${hours} 小时未取货，已自动退款并退回库存。`);
    });
  }

  return expired.length;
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
export async function sweepExpired(now = new Date()): Promise<{ closed: number; released: number; overdue: number; pickups: number }> {
  const closed = await closeExpiredOrders(now);
  const released = await releaseExpiredLocks(now);
  const overdue = await markOverdueWorkOrders(now);
  const pickups = await closeExpiredPickups(now);
  return { closed, released, overdue, pickups };
}
