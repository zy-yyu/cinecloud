import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";
import { qrContent } from "@/lib/rules/ticket";

/** GET /api/orders/{orderNo} —— 订单详情（含票） */
export async function GET(req: NextRequest, ctx: { params: Promise<{ orderNo: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const { orderNo } = await ctx.params;
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { items: true, tickets: true, screening: { include: { film: true, hall: true, cinema: true } } },
    });
    if (!order) throw notFound("订单不存在");

    return ok({
      order: {
        orderNo: order.orderNo,
        orderStatus: order.orderStatus,
        payStatus: order.payStatus,
        payChannel: order.payChannel,
        totalAmount: Number(order.totalAmount),
        discountAmount: Number(order.discountAmount),
        payableAmount: Number(order.payableAmount),
        createTime: order.createTime,
        payTime: order.payTime,
        lockExpireTime: order.lockExpireTime,
      },
      items: order.items.map((item) => ({
        seatNo: item.seatNo,
        seatType: item.seatType,
        unitPrice: Number(item.unitPrice ?? 0),
      })),
      tickets: order.tickets.map((ticket) => ({
        ticketNo: ticket.ticketNo,
        qrUuid: ticket.qrUuid,
        md5Check: ticket.md5Check,
        qrContent: qrContent(ticket.ticketNo, ticket.md5Check ?? ""),
        ticketStatus: ticket.ticketStatus,
        validFrom: ticket.validFrom,
        validTo: ticket.validTo,
        seatNo: ticket.seatNo,
      })),
      filmTitle: order.screening?.film.title ?? "",
      hallName: order.screening?.hall.hallName ?? "",
      cinemaName: order.screening?.cinema.name ?? "",
      cinemaAddress: order.screening?.cinema.address ?? "",
      cinemaPhone: order.screening?.cinema.contactPhone ?? "",
      startTime: order.screening?.startTime ?? null,
      versionName: order.screening?.versionName ?? "",
    });
  });
}
