import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { quoteRefund, serialNo } from "@/lib/rules/after-sale";

/** POST /api/after-sale/refund —— 生成退票单、作废电子票、释放座位 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ orderNo?: string; reason?: string }>(req);
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo: String(body.orderNo ?? ""), memberId: member.memberId },
      include: { items: true, screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 2) throw badRequest("只有已出票订单可以退票");

    const pendingRefund = await prisma.refund.findFirst({ where: { orderId: order.orderId, auditStatus: 0 } });
    if (pendingRefund) throw badRequest("该订单已有待复核的退票申请，请勿重复提交");

    const quote = quoteRefund(Number(order.payableAmount), order.screening!.startTime);
    if (!quote.allowed) throw badRequest(quote.reason);

    const refundNo = serialNo("TP");
    const seatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);

    // 是否走运营复核：参数表开关，默认直接退
    const auditParam = await prisma.sysParam.findFirst({ where: { paramKey: "refund.audit.required" } });
    const needAudit = auditParam?.paramValue === "1";

    await prisma.$transaction(async (tx) => {
      await tx.refund.create({
        data: {
          refundNo,
          orderId: order.orderId,
          orderNo: order.orderNo,
          hoursBefore: quote.hoursBefore,
          feeRate: quote.feeRate,
          refundFee: quote.refundFee,
          refundAmount: quote.refundAmount,
          applyReason: body.reason ?? "观众申请退票",
          auditStatus: needAudit ? 0 : 1,
        },
      });

      if (needAudit) return;

      await tx.ticket.updateMany({ where: { orderNo: order.orderNo }, data: { ticketStatus: 2 } });
      await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 0, order_id = NULL, version = version + 1
         WHERE id = ANY(${seatIds})`;
      await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 4 } });
      if (order.payChannel === "BALANCE") {
        await tx.member.update({ where: { memberId: member.memberId }, data: { balance: { increment: quote.refundAmount } } });
        await tx.balanceLog.create({
          data: { memberId: member.memberId, changeType: 3, amount: quote.refundAmount, bizNo: order.orderNo, remark: "退票退回" },
        });
      }
      await tx.screening.update({ where: { screeningId: order.screeningId! }, data: { soldCount: { decrement: seatIds.length } } });
    });

    return ok({
      refundNo,
      refundAmount: quote.refundAmount,
      status: needAudit ? "待运营复核" : "已退款",
    });
  });
}
