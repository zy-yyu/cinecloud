import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { quoteChange } from "@/lib/rules/after-sale";
import { seatPrice } from "@/lib/rules/pricing";

/** GET /api/after-sale/change/preview?orderNo=&targetScreeningId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const orderNo = req.nextUrl.searchParams.get("orderNo") ?? "";
    const targetScreeningId = queryInt(req, "targetScreeningId");
    if (!targetScreeningId) throw badRequest("请选择目标场次");

    const member = await memberOf(payload);
    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { screening: true, items: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 2) throw badRequest("只有已出票订单可以改签");

    const target = await prisma.screening.findUnique({ where: { screeningId: targetScreeningId } });
    if (!target) throw notFound("目标场次不存在");

    // 目标场次按原座位数估算金额：取同数量最低价座位
    const targetSeats = await prisma.screeningSeat.findMany({
      where: { screeningId: targetScreeningId, saleStatus: 0 },
      orderBy: { price: "asc" },
      take: order.items.length,
    });
    if (targetSeats.length < order.items.length) throw badRequest("目标场次余座不足");

    const targetAmount = targetSeats.reduce(
      (sum, seat) => sum + seatPrice(Number(target.basePrice), seat.seatType ?? 1, target.startTime),
      0,
    );

    const result = quoteChange(Number(order.payableAmount), order.screening!.startTime, targetAmount);
    return ok({ ...result, target: { screeningId: target.screeningId, startTime: target.startTime, versionName: target.versionName } });
  });
}
