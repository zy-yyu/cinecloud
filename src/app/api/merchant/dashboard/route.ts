import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/dashboard?cinemaId= —— 销控看板主接口 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const screenings = await prisma.screening.findMany({
      where: { cinemaId, startTime: { gte: dayStart, lt: dayEnd } },
      orderBy: { startTime: "asc" },
      include: { film: true, hall: true },
    });

    const totalSeats = screenings.reduce((sum, item) => sum + (item.totalSeat ?? 0), 0);
    const soldSeats = screenings.reduce((sum, item) => sum + (item.soldCount ?? 0), 0);

    const orders = await prisma.ticketOrder.findMany({
      where: { cinemaId, payStatus: 1, createTime: { gte: dayStart, lt: dayEnd } },
      orderBy: { createTime: "desc" },
    });
    const boxOffice = orders.reduce((sum, order) => sum + Number(order.payableAmount), 0);

    const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, amount: 0 }));
    for (const order of orders) {
      const hour = order.createTime!.getHours();
      hourly[hour].orders += 1;
      hourly[hour].amount = Math.round((hourly[hour].amount + Number(order.payableAmount)) * 100) / 100;
    }

    const stockAlerts = await prisma.concessionProduct.findMany({ where: { cinemaId, status: 1 } });
    const lowStock = stockAlerts
      .filter((product) => (product.stock ?? 0) <= (product.warnThreshold ?? 0))
      .map((product) => ({ productId: product.productId, name: product.name, stock: product.stock, warnThreshold: product.warnThreshold }));

    const [pendingWorkOrders, overdueWorkOrders, reviewWorkOrders] = await Promise.all([
      prisma.workOrder.count({ where: { cinemaId, woStatus: { in: [0, 1, 2] } } }),
      prisma.workOrder.count({ where: { cinemaId, woStatus: 3 } }),
      prisma.workOrder.count({ where: { cinemaId, woStatus: 2 } }),
    ]);
    const cinemaOrderIds = (await prisma.ticketOrder.findMany({ where: { cinemaId }, select: { orderId: true } })).map((row) => row.orderId);
    const pendingRefunds = await prisma.refund.count({ where: { auditStatus: 0, orderId: { in: cinemaOrderIds } } });

    const abnormalRefunds = await prisma.refund.count({
      where: { applyTime: { gte: new Date(Date.now() - 3600_000) } },
    });

    // 最近 N 天票房（含今天），给看板画趋势线
    const days = Math.min(30, Math.max(7, queryInt(req, "days") ?? 7));
    const weekStart = new Date(dayStart);
    weekStart.setDate(weekStart.getDate() - (days - 1));
    const weekOrders = await prisma.ticketOrder.findMany({
      where: { cinemaId, payStatus: 1, createTime: { gte: weekStart } },
      select: { createTime: true, payableAmount: true },
    });
    const weeklyMap = new Map<string, number>();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      weeklyMap.set(`${d.getMonth() + 1}/${d.getDate()}`, 0);
    }
    for (const order of weekOrders) {
      const key = `${order.createTime!.getMonth() + 1}/${order.createTime!.getDate()}`;
      weeklyMap.set(key, Math.round(((weeklyMap.get(key) ?? 0) + Number(order.payableAmount ?? 0)) * 100) / 100);
    }
    const weekly = [...weeklyMap.entries()].map(([date, amount]) => ({ date, amount }));

    return ok({
      todayScreenings: screenings.length,
      soldSeats,
      totalSeats,
      occupancy: totalSeats === 0 ? 0 : Math.round((soldSeats / totalSeats) * 1000) / 10,
      boxOffice: Math.round(boxOffice * 100) / 100,
      weekly,
      weeklyDays: days,
      pendingWorkOrders,
      overdueWorkOrders,
      reviewWorkOrders,
      pendingRefunds,
      abnormalOrders: abnormalRefunds,
      screenings: screenings.map((item) => ({
        screeningId: item.screeningId,
        title: item.film.title,
        hallName: item.hall.hallName,
        startTime: item.startTime,
        soldCount: item.soldCount,
        totalSeat: item.totalSeat,
        status: item.status,
      })),
      hourly,
      recentOrders: orders.slice(0, 10).map((order) => ({
        orderNo: order.orderNo,
        amount: Number(order.payableAmount),
        payChannel: order.payChannel,
        createTime: order.createTime,
      })),
      stockAlerts: lowStock,
    });
  });
}
