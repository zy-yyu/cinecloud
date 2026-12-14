import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict, notFound } from "@/lib/api/result";
import { readJson, queryInt, formatDateTime } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { sweepExpired } from "@/lib/sweep";
import { quote } from "@/lib/rules/pricing";
import { orderNo as makeOrderNo } from "@/lib/rules/ticket";

const ORDER_TTL_MINUTES = 15;

/** POST /api/orders —— 下单（占用已锁座位，15 分钟内有效） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ screeningId?: number; seatIds?: number[]; couponId?: number; usePoints?: boolean }>(req);
    const screeningId = Number(body.screeningId);
    const seatIds = (body.seatIds ?? []).map(Number);

    if (!screeningId || seatIds.length === 0) throw badRequest("请选择场次与座位");

    const screening = await prisma.screening.findUnique({ where: { screeningId } });
    if (!screening) throw notFound("场次不存在");

    const member = await memberOf(payload);
    const now = new Date();

    // 座位必须已由本人锁定且未过期
    const locks = await prisma.seatLock.findMany({
      where: { screeningId, seatId: { in: seatIds }, memberId: member.memberId, expireTime: { gt: now } },
    });
    if (locks.length !== seatIds.length) throw conflict("座位锁已过期，请重新选座");

    const seats = await prisma.screeningSeat.findMany({ where: { id: { in: seatIds }, screeningId } });
    if (seats.length !== seatIds.length) throw badRequest("座位不属于该场次");
    if (seats.some((seat) => seat.saleStatus !== 1)) throw conflict("座位状态已变化，请重新选座");

    const level = await prisma.memberLevel.findUnique({ where: { levelId: member.levelId ?? 1 } });

    let couponRow = null;
    if (body.couponId) {
      couponRow = await prisma.coupon.findFirst({ where: { couponId: Number(body.couponId), memberId: member.memberId, useStatus: 0 } });
      if (!couponRow) throw badRequest("优惠券不可用");
    }

    const prices = seats.map((seat) => Number(seat.price));
    const result = quote({
      seatPrices: prices,
      startTime: screening.startTime,
      discountRate: level ? Number(level.discountRate ?? 1) : 1,
      coupon: couponRow ? { faceValue: Number(couponRow.faceValue ?? 0), minAmount: Number(couponRow.minAmount ?? 0) } : null,
      points: member.points ?? 0,
      usePoints: Boolean(body.usePoints),
    });

    const lockExpireTime = new Date(Math.min(now.getTime() + ORDER_TTL_MINUTES * 60_000, locks[0].expireTime.getTime()));
    const orderNoValue = makeOrderNo(now);

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.ticketOrder.create({
        data: {
          orderNo: orderNoValue,
          memberId: member.memberId,
          cinemaId: screening.cinemaId,
          screeningId,
          ticketCount: seats.length,
          totalAmount: result.seatAmount,
          discountAmount: result.memberDiscount + result.couponAmount + result.pointsDeduct,
          payableAmount: result.payableAmount,
          payChannel: null,
          payStatus: 0,
          orderStatus: 0,
          lockExpireTime,
          createTime: now,
        },
      });

      await tx.orderItem.createMany({
        data: seats.map((seat, index) => ({
          orderId: created.orderId,
          seatId: seat.id,
          seatNo: seat.seatNo,
          seatType: seat.seatType,
          unitPrice: prices[index],
        })),
      });

      await tx.screeningSeat.updateMany({ where: { id: { in: seatIds } }, data: { orderId: created.orderId } });

      // 下单即占用优惠券，避免并发重复使用
      if (couponRow) {
        await tx.coupon.update({ where: { couponId: couponRow.couponId }, data: { useStatus: 1 } });
      }

      return created;
    }).catch((err: unknown) => {
      // 订单号唯一约束兜底：并发撞号时让用户重新提交，不返回 500
      if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
        throw badRequest("下单人数较多，请重新提交");
      }
      throw err;
    });

    return ok({
      orderNo: order.orderNo,
      payableAmount: Number(order.payableAmount),
      seatCount: seats.length,
      lockExpireTime: formatDateTime(order.lockExpireTime),
      price: result,
    });
  });
}

/** GET /api/orders?status= —— 我的订单 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const status = queryInt(req, "status");

    // 列表页读取前顺带清理超时未支付订单，避免倒计时归零后状态还是「待支付」
    await sweepExpired();

    const list = await prisma.ticketOrder.findMany({
      where: { memberId: member.memberId, ...(status !== undefined ? { orderStatus: status } : {}) },
      orderBy: { createTime: "desc" },
      include: { screening: { include: { film: true } } },
    });

    const verifiedOrders = new Set(
      (
        await prisma.ticket.findMany({
          where: { orderId: { in: list.map((row) => row.orderId) }, ticketStatus: 1 },
          select: { orderId: true },
          distinct: ["orderId"],
        })
      ).map((row) => row.orderId),
    );

    const reviewedOrders = new Set(
      (
        await prisma.review.findMany({
          where: { memberId: member.memberId, orderNo: { in: list.map((order) => order.orderNo) } },
          select: { orderNo: true },
        })
      ).map((row) => row.orderNo),
    );

    const pendingRefunds = new Set(
      (
        await prisma.refund.findMany({
          where: { auditStatus: 0, orderId: { in: list.map((row) => row.orderId) } },
          select: { orderId: true },
        })
      ).map((row) => row.orderId),
    );

    return ok(
      list.map((order) => ({
        order: {
          orderNo: order.orderNo,
          orderStatus: order.orderStatus,
          payStatus: order.payStatus,
          payableAmount: Number(order.payableAmount),
          createTime: order.createTime,
          lockExpireTime: order.lockExpireTime,
        },
        pendingRefund: pendingRefunds.has(order.orderId),
        verified: verifiedOrders.has(order.orderId),
        hasReview: reviewedOrders.has(order.orderNo),
        filmId: order.screening?.filmId ?? 0,
        filmTitle: order.screening?.film.title ?? "",
        poster: order.screening?.film.poster ?? "",
        startTime: order.screening?.startTime ?? null,
        versionName: order.screening?.versionName ?? "",
      })),
    );
  });
}
