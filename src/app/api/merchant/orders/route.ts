import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/orders?cinemaId=&status= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);
    const status = queryInt(req, "status");
    const channel = req.nextUrl.searchParams.get("channel")?.trim();
    const filmId = queryInt(req, "filmId");
    const hour = queryInt(req, "hour");
    const hourRange =
      hour !== undefined && hour >= 0 && hour < 24
        ? (() => {
            const start = new Date();
            start.setHours(hour, 0, 0, 0);
            const end = new Date(start);
            end.setHours(hour + 1, 0, 0, 0);
            return { gte: start, lt: end };
          })()
        : undefined;
    const from = req.nextUrl.searchParams.get("from")?.trim();
    const to = req.nextUrl.searchParams.get("to")?.trim();
    const range = from || to
      ? {
          ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
          ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
        }
      : undefined;

    const list = await prisma.ticketOrder.findMany({
      where: {
        cinemaId,
        ...(status !== undefined ? { orderStatus: status } : {}),
        ...(channel ? { payChannel: channel } : {}),
        ...(filmId ? { screening: { filmId } } : {}),
        ...(range || hourRange ? { AND: [...(range ? [{ createTime: range }] : []), ...(hourRange ? [{ createTime: hourRange }] : [])] } : {}),
      },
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
        pay_channel: order.payChannel,
        create_time: order.createTime,
        title: order.screening?.film.title ?? "",
      })),
    );
  });
}
