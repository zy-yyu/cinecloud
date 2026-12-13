import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { requireToken } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { seatPrice, quote } from "@/lib/rules/pricing";
import { memberOf } from "@/lib/api/member";
import { releaseExpiredLocks } from "@/lib/seats/sweep";

const MAX_SEATS = 6;
const LOCK_SECONDS = 180;

/** POST /api/seats/lock —— 条件更新锁座，影响行数不符即整笔回滚 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = requireToken(req);
    const body = await readJson<{ screeningId?: number; seatIds?: number[] }>(req);
    const screeningId = Number(body.screeningId);
    const seatIds = (body.seatIds ?? []).map(Number).filter((n) => Number.isFinite(n));

    if (!screeningId) throw badRequest("screeningId 不能为空");
    if (seatIds.length === 0) throw badRequest("请先选择座位");
    if (seatIds.length > MAX_SEATS) throw badRequest(`单次最多选择 ${MAX_SEATS} 个座位`);

    await releaseExpiredLocks();

    const screening = await prisma.screening.findUnique({ where: { screeningId } });
    if (!screening) throw notFound("场次不存在");

    const member = payload.userType === 1 ? await memberOf(payload) : null;
    const memberId = member?.memberId ?? null;

    const lockToken = randomUUID().replace(/-/g, "");
    const expireAt = new Date(Date.now() + LOCK_SECONDS * 1000);

    await prisma.$transaction(async (tx) => {
      const affected = await tx.$executeRaw`
        UPDATE biz_screening_seat
           SET sale_status = 1, version = version + 1
         WHERE screening_id = ${screeningId}
           AND id = ANY(${seatIds})
           AND sale_status = 0`;

      if (affected !== seatIds.length) {
        throw conflict("座位已被占用，请刷新后重试");
      }

      const seats = await tx.screeningSeat.findMany({ where: { id: { in: seatIds } } });
      for (const seat of seats) {
        await tx.seatLock.create({
          data: { screeningId, seatId: seat.id, lockToken, expireTime: expireAt, memberId },
        });
      }
    });

    const seats = await prisma.screeningSeat.findMany({ where: { id: { in: seatIds } }, orderBy: { seatNo: "asc" } });
    const price = quote({
      seatPrices: seats.map((seat) => seatPrice(Number(screening.basePrice), seat.seatType ?? 1, screening.startTime)),
      startTime: screening.startTime,
      discountRate: 1,
      points: 0,
      usePoints: false,
    });

    return ok({
      lockToken,
      expireAt,
      seatNos: seats.map((seat) => seat.seatNo),
      price: {
        originalAmount: price.originalAmount,
        seatAmount: price.seatAmount,
        memberDiscount: price.memberDiscount,
        couponAmount: price.couponAmount,
        pointsDeduct: price.pointsDeduct,
        payableAmount: price.payableAmount,
      },
    });
  });
}
