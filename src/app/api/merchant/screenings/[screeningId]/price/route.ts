import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { seatPrice } from "@/lib/rules/pricing";

/**
 * POST /api/merchant/screenings/{screeningId}/price —— 场次改价
 * 只调整尚未售出的座位；已售/已锁座位保持原价，已下单的订单金额不变。
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ screeningId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "merchant:schedule", 2, 9);
    const { screeningId } = await ctx.params;
    const body = await readJson<{ basePrice?: number }>(req);
    const basePrice = Number(body.basePrice);

    if (!Number.isFinite(basePrice) || basePrice <= 0 || basePrice > 999) throw badRequest("基础价需在 0–999 元之间");

    const screening = await prisma.screening.findUnique({ where: { screeningId: Number(screeningId) } });
    if (!screening) throw notFound("场次不存在");
    if (payload.userType !== 9 && screening.cinemaId !== payload.cinemaId) throw forbidden("只能调整本影城的场次");
    if (screening.status !== 1) throw badRequest("已取消的场次不能改价");
    if (screening.startTime.getTime() <= Date.now()) throw badRequest("已开场的场次不能改价");

    const seats = await prisma.screeningSeat.findMany({
      where: { screeningId: screening.screeningId, saleStatus: 0 },
    });

    await prisma.$transaction(async (tx) => {
      await tx.screening.update({ where: { screeningId: screening.screeningId }, data: { basePrice } });
      for (const seat of seats) {
        await tx.screeningSeat.update({
          where: { id: seat.id },
          data: { price: seatPrice(basePrice, seat.seatType ?? 1, screening.startTime) },
        });
      }
      await tx.priceLog.create({
        data: {
          screeningId: screening.screeningId,
          oldPrice: screening.basePrice ?? 0,
          newPrice: basePrice,
          operatorId: payload.userId,
        },
      });
      const operator = await tx.sysUser.findUnique({ where: { userId: payload.userId } });
      await tx.sysOperationLog.create({
        data: {
          userId: payload.userId,
          userName: operator?.realName ?? operator?.username,
          module: "screening",
          action: `场次改价：${screening.screeningId} → ¥${basePrice}`,
          params: `原价 ¥${screening.basePrice}`,
          ip: "",
          result: 1,
        },
      });
    });

    return ok({ screeningId: screening.screeningId, basePrice, updatedSeats: seats.length });
  });
}
