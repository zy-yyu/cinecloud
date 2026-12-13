import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { logStock } from "@/lib/stock";

/** POST /api/merchant/concession/orders/{coId}/refund —— 未取货的卖品订单退款并退回库存 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ coId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const { coId } = await ctx.params;

    const order = await prisma.concessionOrder.findUnique({
      where: { coId: Number(coId) },
      include: { items: true },
    });
    if (!order) throw notFound("卖品订单不存在");
    if (payload.userType !== 9 && order.cinemaId !== payload.cinemaId) throw forbidden("只能退本影城的订单");
    if (order.payStatus !== 1) throw badRequest("该订单已退款或未支付");
    if (order.pickupStatus === 1) throw badRequest("已取货的订单不能退款");

    await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.concessionProduct.update({
          where: { productId: item.productId },
          data: { stock: { increment: item.quantity ?? 0 } },
        });
        await logStock(item.productId, 3, item.quantity ?? 0, order.orderNo, tx);
      }
      await tx.concessionOrder.update({ where: { coId: order.coId }, data: { payStatus: 2 } });
      await tx.sysOperationLog.create({
        data: {
          userId: payload.userId,
          module: "concession",
          action: `卖品退款：${order.orderNo}`,
          params: `¥${Number(order.totalAmount ?? 0)}`,
          ip: "",
          result: 1,
        },
      });
    });

    return ok(null);
  });
}
