import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { localDate } from "@/lib/time";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/admin/analytics?days=7 —— 统计口径：已支付未退款 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const days = Math.min(90, Math.max(1, queryInt(req, "days") ?? 7));
    const since = new Date();
    since.setDate(since.getDate() - days + 1);
    since.setHours(0, 0, 0, 0);

    const orders = await prisma.ticketOrder.findMany({
      where: { payStatus: 1, orderStatus: 2, createTime: { gte: since } },
      include: { screening: { include: { film: true } } },
    });

    const dailyMap = new Map<string, { orders: number; amount: number }>();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(since);
      d.setDate(d.getDate() + i);
      dailyMap.set(localDate(d), { orders: 0, amount: 0 });
    }

    const filmMap = new Map<string, { tickets: number; amount: number }>();
    const channelMap = new Map<string, { orders: number; amount: number }>();

    for (const order of orders) {
      const key = localDate(order.createTime!);
      const row = dailyMap.get(key) ?? { orders: 0, amount: 0 };
      row.orders += 1;
      row.amount = Math.round((row.amount + Number(order.payableAmount)) * 100) / 100;
      dailyMap.set(key, row);

      const title = order.screening?.film.title ?? "未知影片";
      const film = filmMap.get(title) ?? { tickets: 0, amount: 0 };
      film.tickets += order.ticketCount ?? 0;
      film.amount = Math.round((film.amount + Number(order.payableAmount)) * 100) / 100;
      filmMap.set(title, film);

      const channel = order.payChannel ?? "UNKNOWN";
      const ch = channelMap.get(channel) ?? { orders: 0, amount: 0 };
      ch.orders += 1;
      ch.amount = Math.round((ch.amount + Number(order.payableAmount)) * 100) / 100;
      channelMap.set(channel, ch);
    }

    const screenings = await prisma.screening.findMany({ where: { startTime: { gte: since } } });
    const occupancy = screenings.map((item) => ({
      screeningId: item.screeningId,
      occupancy: (item.totalSeat ?? 0) === 0 ? 0 : Math.round(((item.soldCount ?? 0) / (item.totalSeat ?? 1)) * 1000) / 10,
    }));

    return ok({
      daily: [...dailyMap.entries()].map(([date, row]) => ({ date, ...row })),
      films: [...filmMap.entries()].map(([title, row]) => ({ title, ...row })).sort((a, b) => b.amount - a.amount),
      channels: [...channelMap.entries()].map(([channel, row]) => ({ channel, ...row })),
      occupancy: {
        average: occupancy.length === 0 ? 0 : Math.round((occupancy.reduce((sum, row) => sum + row.occupancy, 0) / occupancy.length) * 10) / 10,
        list: occupancy.slice(0, 20),
      },
    });
  });
}
