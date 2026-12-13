import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/orders?cinemaId=&status= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    const status = queryInt(req, "status");

    const list = await prisma.ticketOrder.findMany({
      where: { cinemaId, ...(status !== undefined ? { orderStatus: status } : {}) },
      orderBy: { createTime: "desc" },
      take: 100,
      include: { member: true, screening: { include: { film: true } } },
    });

    return ok(
      list.map((order) => ({
        order_no: order.orderNo,
        nickname: order.member?.nickname ?? "",
        payable_amount: Number(order.payableAmount),
        order_status: order.orderStatus,
        create_time: order.createTime,
        title: order.screening?.film.title ?? "",
      })),
    );
  });
}
