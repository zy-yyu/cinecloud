import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/overview —— 平台首页概览 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const [cinemaCount, pendingCinemas, memberCount, orderCount, orders, settlements] = await Promise.all([
      prisma.cinema.count({ where: { auditStatus: 1 } }),
      prisma.cinema.findMany({ where: { auditStatus: 0 }, orderBy: { cinemaId: "asc" } }),
      prisma.member.count(),
      prisma.ticketOrder.count(),
      prisma.ticketOrder.findMany({ where: { payStatus: 1, orderStatus: 2 }, select: { payableAmount: true } }),
      prisma.settlement.findMany({ orderBy: { createTime: "desc" }, take: 5 }),
    ]);

    const boxOffice = orders.reduce((sum, order) => sum + Number(order.payableAmount), 0);

    return ok({
      cinemaCount,
      pendingCinemas: pendingCinemas.map((cinema) => ({ cinemaId: cinema.cinemaId, name: cinema.name, address: cinema.address })),
      memberCount,
      orderCount,
      boxOffice: Math.round(boxOffice * 100) / 100,
      settlements: settlements.map((item) => ({
        setlId: item.setlId,
        periodStart: item.periodStart,
        periodEnd: item.periodEnd,
        boxOffice: Number(item.boxOffice ?? 0),
        netAmount: Number(item.netAmount ?? 0),
        payStatus: item.payStatus,
      })),
    });
  });
}
