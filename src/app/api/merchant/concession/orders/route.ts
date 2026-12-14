import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { paging, queryInt } from "@/lib/api/http";

/** GET /api/merchant/concession/orders?cinemaId=&pickup=0|1 —— 卖品订单与取货状态 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);
    const pickup = queryInt(req, "pickup");
    const refunded = queryInt(req, "refunded");
    const expired = queryInt(req, "expired");
    const from = req.nextUrl.searchParams.get("from")?.trim();
    const to = req.nextUrl.searchParams.get("to")?.trim();
    const range = from || to
      ? {
          ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
          ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
        }
      : undefined;

    const { pageNo, pageSize, skip, take } = paging(req, 20);
    const where = {
      cinemaId,
      ...(pickup !== undefined ? { pickupStatus: pickup } : {}),
      ...(refunded === 1 ? { payStatus: 2 } : {}),
      ...(expired === 1 ? { pickupStatus: 2 } : {}),
      ...(range ? { createTime: range } : {}),
    };
    const [total, orders] = await Promise.all([
      prisma.concessionOrder.count({ where }),
      prisma.concessionOrder.findMany({
        where,
        orderBy: pickup === 1 ? [{ pickupTime: "desc" }, { createTime: "desc" }] : [{ pickupStatus: "asc" }, { createTime: "desc" }],
        skip,
        take,
        include: { items: true },
      }),
    ]);

    const members = await prisma.member.findMany();
    const nameOf = new Map(members.map((member) => [member.memberId, member.nickname]));

    return ok({
      total,
      pageNo,
      pageSize,
      list: orders.map((order) => ({
        coId: order.coId,
        orderNo: order.orderNo,
        pickupCode: order.pickupCode,
        nickname: nameOf.get(order.memberId ?? 0) ?? "",
        totalAmount: Number(order.totalAmount ?? 0),
        pickupStatus: order.pickupStatus,
        pickupTime: order.pickupTime,
        payStatus: order.payStatus,
        createTime: order.createTime,
        items: order.items.map((item) => ({ productName: item.productName, quantity: item.quantity })),
      })),
    });
  });
}
