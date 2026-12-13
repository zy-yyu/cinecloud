import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/aftersale?cinemaId= —— 退改签监控与异常账户 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");

    const orderIds = (await prisma.ticketOrder.findMany({ where: { cinemaId }, select: { orderId: true } })).map((row) => row.orderId);
    const refunds = await prisma.refund.findMany({ where: { orderId: { in: orderIds } }, orderBy: { applyTime: "desc" } });
    const changes = await prisma.changeOrder.findMany({ where: { orderId: { in: orderIds } } });

    const abnormal = new Map<string, number>();
    const since = new Date(Date.now() - 3600_000);
    for (const refund of refunds) {
      if (refund.applyTime && refund.applyTime > since) {
        abnormal.set(refund.orderNo ?? "", (abnormal.get(refund.orderNo ?? "") ?? 0) + 1);
      }
    }

    return ok({
      refundCount: refunds.length,
      refundFee: Math.round(refunds.reduce((sum, item) => sum + Number(item.refundFee ?? 0), 0) * 100) / 100,
      changeCount: changes.length,
      abnormalAccounts: [...abnormal.entries()].filter(([, count]) => count >= 3).map(([orderNo, count]) => ({ orderNo, count })),
      refunds: refunds.map((refund) => ({
        refundId: refund.refundId,
        auditStatus: refund.auditStatus,
        refundNo: refund.refundNo,
        orderNo: refund.orderNo,
        hoursBefore: Number(refund.hoursBefore ?? 0),
        feeRate: Number(refund.feeRate ?? 0),
        refundFee: Number(refund.refundFee ?? 0),
        refundAmount: Number(refund.refundAmount ?? 0),
        applyTime: refund.applyTime,
      })),
    });
  });
}
