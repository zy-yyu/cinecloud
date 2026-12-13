import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { quote, seatPrice } from "@/lib/rules/pricing";

/** POST /api/orders/quote —— 试算不落库 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ screeningId?: number; seatIds?: number[]; couponId?: number; usePoints?: boolean }>(req);
    const screeningId = Number(body.screeningId);
    const seatIds = (body.seatIds ?? []).map(Number);

    if (!screeningId || seatIds.length === 0) throw badRequest("请选择场次与座位");

    const screening = await prisma.screening.findUnique({ where: { screeningId } });
    if (!screening) throw notFound("场次不存在");

    const seats = await prisma.screeningSeat.findMany({ where: { screeningId, id: { in: seatIds } } });
    if (seats.length !== seatIds.length) throw badRequest("座位不属于该场次");

    const member = await memberOf(payload);
    const level = await prisma.memberLevel.findUnique({ where: { levelId: member.levelId ?? 1 } });

    let coupon = null;
    if (body.couponId) {
      const row = await prisma.coupon.findFirst({ where: { couponId: Number(body.couponId), memberId: member.memberId, useStatus: 0 } });
      if (!row) throw badRequest("优惠券不可用");
      coupon = { faceValue: Number(row.faceValue ?? 0), minAmount: Number(row.minAmount ?? 0) };
    }

    const prices = seats.map((seat) => seatPrice(Number(screening.basePrice), seat.seatType ?? 1, screening.startTime));
    const result = quote({
      seatPrices: prices,
      startTime: screening.startTime,
      discountRate: level ? Number(level.discountRate ?? 1) : 1,
      coupon,
      points: member.points ?? 0,
      usePoints: Boolean(body.usePoints),
    });

    return ok({
      ...result,
      lines: seats.map((seat, index) => ({
        seatNo: seat.seatNo,
        seatType: seat.seatType,
        price: prices[index],
      })),
    });
  });
}
