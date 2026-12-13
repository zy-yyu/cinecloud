import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { md5Check, qrUuid, ticketNoOf, validWindow } from "@/lib/rules/ticket";
import { earnedPoints } from "@/lib/rules/pricing";
import { levelIndexForSpend } from "@/lib/rules/member";

/** POST /api/orders/{orderNo}/pay —— 模拟支付成功，同事务出票 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ orderNo: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const { orderNo } = await ctx.params;
    const body = await readJson<{ payChannel?: string }>(req);
    const member = await memberOf(payload);

    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { items: true, screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 0) throw badRequest("订单当前状态不允许支付");
    if (order.lockExpireTime && order.lockExpireTime.getTime() < Date.now()) {
      throw badRequest("订单已超时，请重新选座");
    }

    const seatIds = order.items.map((item) => item.seatId).filter((id): id is number => id !== null);
    const now = new Date();

    const payChannel = body.payChannel ?? "WECHAT";

    const result = await prisma.$transaction(async (tx) => {
      // 储值卡余额支付：条件扣减，余额不足直接失败
      if (payChannel === "BALANCE") {
        const amount = Number(order.payableAmount ?? 0);
        const deducted = await tx.$executeRaw`
          UPDATE biz_member SET balance = balance - ${amount}
           WHERE member_id = ${member.memberId} AND balance >= ${amount}`;
        if (deducted === 0) throw badRequest("储值卡余额不足，请换一种支付方式");
        await tx.balanceLog.create({
          data: { memberId: member.memberId, changeType: 2, amount: -amount, bizNo: orderNo, remark: "购票消费" },
        });
      }
      const occupied = await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 2, order_id = ${order.orderId}, version = version + 1
         WHERE screening_id = ${order.screeningId}
           AND id = ANY(${seatIds})
           AND sale_status = 1`;
      if (occupied !== seatIds.length) throw conflict("座位状态已变化，支付失败，请重新选座");

      await tx.ticketOrder.update({
        where: { orderId: order.orderId },
        data: { payStatus: 1, orderStatus: 2, payChannel, payTime: now },
      });

      await tx.payment.create({
        data: {
          orderNo,
          payChannel,
          tradeNo: `TRADE${Date.now()}`,
          amount: order.payableAmount,
          payStatus: 1,
          payTime: now,
        },
      });

      // 积分扣减必须是条件更新
      if ((order.pointsUsed ?? 0) > 0) {
        const deducted = await tx.$executeRaw`
          UPDATE biz_member SET points = points - ${order.pointsUsed}
           WHERE member_id = ${member.memberId} AND points >= ${order.pointsUsed}`;
        if (deducted === 0) throw badRequest("积分不足，请调整抵扣后重新下单");
        await tx.pointLog.create({
          data: { memberId: member.memberId, changeType: 2, points: -(order.pointsUsed ?? 0), bizNo: orderNo, remark: "下单抵扣" },
        });
      }

      // 出票
      const { validFrom, validTo } = validWindow(order.screening!.startTime, order.screening!.endTime);
      for (const [index, item] of order.items.entries()) {
        const ticketNo = ticketNoOf(orderNo, index);
        const check = md5Check(member.memberId, orderNo, order.screeningId!, now.getTime() + index);
        await tx.ticket.create({
          data: {
            ticketNo,
            orderId: order.orderId,
            orderNo,
            screeningId: order.screeningId,
            seatNo: item.seatNo,
            qrUuid: qrUuid(),
            md5Check: check,
            validFrom,
            validTo,
            ticketStatus: 0,
            createTime: now,
          },
        });
      }

      await tx.seatLock.deleteMany({ where: { screeningId: order.screeningId!, memberId: member.memberId } });
      await tx.screening.update({ where: { screeningId: order.screeningId! }, data: { soldCount: { increment: seatIds.length } } });

      // 消费积分与累计消费
      const level = await tx.memberLevel.findUnique({ where: { levelId: member.levelId ?? 1 } });
      const points = earnedPoints(Number(level?.pointsRatio ?? 1), Number(order.payableAmount));
      if (points > 0) {
        await tx.member.update({
          where: { memberId: member.memberId },
          data: { points: { increment: points }, totalSpend: { increment: Number(order.payableAmount ?? 0) } },
        });
        await tx.pointLog.create({
          data: { memberId: member.memberId, changeType: 1, points, bizNo: orderNo, remark: "购票获得" },
        });
      } else {
        await tx.member.update({ where: { memberId: member.memberId }, data: { totalSpend: { increment: Number(order.payableAmount ?? 0) } } });
      }

      // 累计消费达标自动升级（只升不降）
      const newSpend = Number(member.totalSpend ?? 0) + Number(order.payableAmount ?? 0);
      const levels = await tx.memberLevel.findMany({ orderBy: { levelId: "asc" } });
      const targetLevel = levels[levelIndexForSpend(newSpend)];
      if (targetLevel && targetLevel.levelId !== member.levelId) {
        await tx.member.update({ where: { memberId: member.memberId }, data: { levelId: targetLevel.levelId } });
        await tx.pointLog.create({
          data: { memberId: member.memberId, changeType: 3, points: 0, bizNo: orderNo, remark: `升级为${targetLevel.levelName}` },
        });
      }

      return { payChannel, payTime: now };
    });

    return ok({ orderNo, orderStatus: 2, payChannel: result.payChannel, payTime: result.payTime });
  });
}
