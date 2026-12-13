import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";
import { quoteRefund } from "@/lib/rules/after-sale";

/** GET /api/after-sale/refund/preview?orderNo= —— 退票试算 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const orderNo = req.nextUrl.searchParams.get("orderNo") ?? "";
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 2) throw badRequest("只有已出票订单可以退票");

    const result = quoteRefund(Number(order.payableAmount), order.screening!.startTime);
    return ok({ ...result, arrivalDays: result.allowed ? result.arrivalDays : "" });
  });
}
