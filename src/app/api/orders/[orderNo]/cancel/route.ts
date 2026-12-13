import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";

/** POST /api/orders/{orderNo}/cancel —— 未支付订单取消并释放座位 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ orderNo: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const { orderNo } = await ctx.params;
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { items: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 0) throw badRequest("只有待支付订单可以取消");

    const seatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 0, order_id = NULL, version = version + 1
         WHERE id = ANY(${seatIds}) AND sale_status = 1`;
      await tx.seatLock.deleteMany({ where: { screeningId: order.screeningId!, memberId: member.memberId } });
      await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 5, lockExpireTime: null } });
      if (order.couponId) {
        await tx.coupon.update({ where: { couponId: order.couponId }, data: { useStatus: 0 } });
      }
    });

    return ok(null);
  });
}
