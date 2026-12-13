import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { quoteChange } from "@/lib/rules/after-sale";
import { md5Check, orderNo as makeOrderNo, qrUuid, ticketNoOf, validWindow } from "@/lib/rules/ticket";

/** POST /api/after-sale/change —— 原票作废、释放原座位、生成新订单与新票 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ orderNo?: string; targetScreeningId?: number; seatIds?: number[]; reason?: string }>(req);
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo: String(body.orderNo ?? ""), memberId: member.memberId },
      include: { items: true, screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 2) throw badRequest("只有已出票订单可以改签");

    const targetScreeningId = Number(body.targetScreeningId);
    const target = await prisma.screening.findUnique({ where: { screeningId: targetScreeningId } });
    if (!target) throw notFound("目标场次不存在");

    const seatIds = (body.seatIds ?? []).map(Number);
    if (seatIds.length !== order.items.length) throw badRequest("请选择与原件相同数量的座位");

    const targetSeats = await prisma.screeningSeat.findMany({ where: { id: { in: seatIds }, screeningId: targetScreeningId } });
    if (targetSeats.length !== seatIds.length) throw badRequest("座位不属于目标场次");

    const targetAmount = targetSeats.reduce((sum, seat) => sum + Number(seat.price), 0);
    const quote = quoteChange(Number(order.payableAmount), order.screening!.startTime, targetAmount);
    if (!quote.allowed) throw badRequest(quote.reason);

    const newOrderNo = makeOrderNo();
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const oldSeatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);
      await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 0, order_id = NULL, version = version + 1
         WHERE id = ANY(${oldSeatIds})`;
      await tx.ticket.updateMany({ where: { orderNo: order.orderNo }, data: { ticketStatus: 2 } });
      await tx.ticketOrder.update({ where: { orderId: order.orderId }, data: { orderStatus: 6 } });

      const newOrder = await tx.ticketOrder.create({
        data: {
          orderNo: newOrderNo,
          memberId: member.memberId,
          cinemaId: target.cinemaId,
          screeningId: targetScreeningId,
          ticketCount: seatIds.length,
          totalAmount: targetAmount,
          discountAmount: order.discountAmount,
          payableAmount: quote.payAmount,
          payChannel: "CHANGE",
          payStatus: 1,
          orderStatus: 2,
          createTime: now,
          payTime: now,
        },
      });

      await tx.orderItem.createMany({
        data: targetSeats.map((seat) => ({ orderId: newOrder.orderId, seatId: seat.id, seatNo: seat.seatNo, seatType: seat.seatType, unitPrice: seat.price })),
      });

      // 目标座位置为已售并绑定新订单，保证「已售座位必有订单」
      const occupied = await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 2, order_id = ${newOrder.orderId}, version = version + 1
         WHERE screening_id = ${targetScreeningId} AND id = ANY(${seatIds}) AND sale_status = 0`;
      if (occupied !== seatIds.length) throw conflict("目标座位已被占用，请重新选择");

      const { validFrom, validTo } = validWindow(target.startTime, target.endTime);
      for (const [index, seat] of targetSeats.entries()) {
        await tx.ticket.create({
          data: {
            ticketNo: ticketNoOf(newOrderNo, index),
            orderId: newOrder.orderId,
            orderNo: newOrderNo,
            screeningId: targetScreeningId,
            seatNo: seat.seatNo,
            qrUuid: qrUuid(),
            md5Check: md5Check(member.memberId, newOrderNo, targetScreeningId, now.getTime() + index),
            validFrom,
            validTo,
            ticketStatus: 0,
            createTime: now,
          },
        });
      }

      await tx.changeOrder.create({
        data: {
          orderId: order.orderId,
          orderNo: order.orderNo,
          sourceScreeningId: order.screeningId,
          targetScreeningId,
          changeFee: quote.changeFee,
          priceDiff: quote.priceDiff,
          payAmount: quote.payAmount,
          changeStatus: 1,
        },
      });

      await tx.screening.update({ where: { screeningId: targetScreeningId }, data: { soldCount: { increment: seatIds.length } } });
      await tx.screening.update({ where: { screeningId: order.screeningId! }, data: { soldCount: { decrement: oldSeatIds.length } } });
    });

    return ok({ newOrderNo, payAmount: quote.payAmount, status: "改签成功" });
  });
}
