import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { serialNo } from "@/lib/rules/after-sale";

/**
 * POST /api/merchant/screenings/{screeningId}/cancel —— 取消场次
 * 全额退票（不收手续费）、作废电子票、座位全部释放，并写操作日志。
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ screeningId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "merchant:schedule", 2, 9);
    const { screeningId } = await ctx.params;
    const body = await readJson<{ reason?: string }>(req);

    const screening = await prisma.screening.findUnique({
      where: { screeningId: Number(screeningId) },
      include: { film: true, hall: true },
    });
    if (!screening) throw notFound("场次不存在");
    if (payload.userType !== 9 && screening.cinemaId !== payload.cinemaId) throw forbidden("只能取消本影城的场次");
    if (screening.status !== 1) throw badRequest("该场次已取消");
    if (screening.startTime.getTime() <= Date.now()) throw badRequest("已开场的场次不能取消");

    const orders = await prisma.ticketOrder.findMany({
      where: { screeningId: screening.screeningId, orderStatus: 2 },
      include: { items: true },
    });

    const reason = body.reason?.trim() || "影院原因取消场次";

    await prisma.$transaction(async (tx) => {
      await tx.screening.update({ where: { screeningId: screening.screeningId }, data: { status: 0 } });

      for (const order of orders) {
        await tx.refund.create({
          data: {
            refundNo: serialNo("TP"),
            orderId: order.orderId,
            orderNo: order.orderNo,
            hoursBefore: Math.round(((screening.startTime.getTime() - Date.now()) / 3_600_000) * 100) / 100,
            feeRate: 0,
            refundFee: 0,
            refundAmount: order.payableAmount,
            applyReason: reason,
            auditStatus: 1,
          },
        });
        await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 4 } });
        await tx.ticket.updateMany({ where: { orderNo: order.orderNo }, data: { ticketStatus: 2 } });
      }

      // 整场座位回到空闲，未支付订单一并关闭
      await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 0, order_id = NULL, version = version + 1
         WHERE screening_id = ${screening.screeningId}`;
      await tx.ticketOrder.updateMany({
        where: { screeningId: screening.screeningId, orderStatus: 0 },
        data: { orderStatus: 5, lockExpireTime: null },
      });
      await tx.seatLock.deleteMany({ where: { screeningId: screening.screeningId } });
      await tx.screening.update({ where: { screeningId: screening.screeningId }, data: { soldCount: 0 } });

      const operator = await tx.sysUser.findUnique({ where: { userId: payload.userId } });
      await tx.sysOperationLog.create({
        data: {
          userId: payload.userId,
          userName: operator?.realName ?? operator?.username,
          module: "screening",
          action: `取消场次：${screening.film.title} ${screening.startTime.toISOString().slice(0, 16).replace("T", " ")}`,
          params: reason,
          ip: "",
          result: 1,
        },
      });
    });

    const refundAmount = orders.reduce((sum, order) => sum + Number(order.payableAmount ?? 0), 0);

    return ok({
      cancelled: screening.screeningId,
      refunded: orders.length,
      refundAmount: Math.round(refundAmount * 100) / 100,
    });
  });
}
