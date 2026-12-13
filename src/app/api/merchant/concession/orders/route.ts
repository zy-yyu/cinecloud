import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/concession/orders?cinemaId=&pickup=0|1 —— 卖品订单与取货状态 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    const pickup = queryInt(req, "pickup");

    const orders = await prisma.concessionOrder.findMany({
      where: { cinemaId, ...(pickup !== undefined ? { pickupStatus: pickup } : {}) },
      orderBy: { createTime: "desc" },
      take: 100,
      include: { items: true },
    });

    const members = await prisma.member.findMany();
    const nameOf = new Map(members.map((member) => [member.memberId, member.nickname]));

    return ok(
      orders.map((order) => ({
        coId: order.coId,
        orderNo: order.orderNo,
        pickupCode: order.pickupCode,
        nickname: nameOf.get(order.memberId ?? 0) ?? "",
        totalAmount: Number(order.totalAmount ?? 0),
        pickupStatus: order.pickupStatus,
        payStatus: order.payStatus,
        createTime: order.createTime,
        items: order.items.map((item) => ({ productName: item.productName, quantity: item.quantity })),
      })),
    );
  });
}
