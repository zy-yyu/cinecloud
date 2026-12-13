import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";
import { qrContent } from "@/lib/rules/ticket";

/** GET /api/tickets/by-order/{orderNo} —— 电子票列表 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ orderNo: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const { orderNo } = await ctx.params;
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({ where: { orderNo, memberId: member.memberId } });
    if (!order) throw notFound("订单不存在");

    const tickets = await prisma.ticket.findMany({ where: { orderNo }, orderBy: { ticketNo: "asc" } });
    return ok(
      tickets.map((ticket) => ({
        ticketNo: ticket.ticketNo,
        qrUuid: ticket.qrUuid,
        md5Check: ticket.md5Check,
        qrContent: qrContent(ticket.ticketNo, ticket.md5Check ?? ""),
        validFrom: ticket.validFrom,
        validTo: ticket.validTo,
        ticketStatus: ticket.ticketStatus,
        seatNo: ticket.seatNo,
      })),
    );
  });
}
