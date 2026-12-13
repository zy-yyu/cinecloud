import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { notify } from "@/lib/messages";

/** POST /api/merchant/refunds/{refundId}/audit —— 退票复核：通过则真正退款，驳回则原样保留 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ refundId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "merchant:aftersale", 2, 9);
    const { refundId } = await ctx.params;
    const body = await readJson<{ pass?: boolean }>(req);
    const pass = Boolean(body.pass);

    const refund = await prisma.refund.findUnique({ where: { refundId: Number(refundId) } });
    if (!refund) throw notFound("退票单不存在");
    if (refund.auditStatus !== 0) throw badRequest("该退票单已处理");

    const order = await prisma.ticketOrder.findUnique({
      where: { orderId: refund.orderId },
      include: { items: true, screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (payload.userType !== 9 && order.cinemaId !== payload.cinemaId) throw forbidden("只能处理本影城的退票");

    if (!pass) {
      await prisma.refund.update({
        where: { refundId: refund.refundId },
        data: { auditStatus: 2, auditUserId: payload.userId, auditTime: new Date() },
      });
      if (order.memberId) await notify(order.memberId, 1, "退票申请被驳回", `订单 ${order.orderNo} 的退票申请未通过，如有疑问请联系影城。`);
      return ok({ status: "已驳回" });
    }

    const seatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);

    await prisma.$transaction(async (tx) => {
      await tx.refund.update({
        where: { refundId: refund.refundId },
        data: { auditStatus: 1, auditUserId: payload.userId, auditTime: new Date() },
      });
      await tx.ticket.updateMany({ where: { orderNo: order.orderNo }, data: { ticketStatus: 2 } });
      await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 0, order_id = NULL, version = version + 1
         WHERE id = ANY(${seatIds})`;
      await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 4 } });
      await tx.screening.update({ where: { screeningId: order.screeningId! }, data: { soldCount: { decrement: seatIds.length } } });

      if (order.payChannel === "BALANCE") {
        await tx.member.update({ where: { memberId: order.memberId! }, data: { balance: { increment: Number(refund.refundAmount ?? 0) } } });
        await tx.balanceLog.create({
          data: { memberId: order.memberId!, changeType: 3, amount: Number(refund.refundAmount ?? 0), bizNo: order.orderNo, remark: "退票退回（复核）" },
        });
      }

      await tx.sysOperationLog.create({
        data: { userId: payload.userId, module: "refund", action: `退票复核通过：${refund.refundNo}`, params: String(refund.refundAmount), ip: "", result: 1 },
      });
    });

    if (order.memberId) await notify(order.memberId, 1, "退票已到账", `订单 ${order.orderNo} 已退款 ¥${Number(refund.refundAmount ?? 0)}，退款单 ${refund.refundNo}。`);

    return ok({ status: "已退款" });
  });
}
