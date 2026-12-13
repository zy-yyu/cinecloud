import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, notFound } from "@/lib/api/result";
import { seatPrice } from "@/lib/rules/pricing";
import { releaseExpiredLocks } from "@/lib/seats/sweep";

/** GET /api/screenings/{id}/seats —— 座位图（含价格与状态） */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return withApi(async () => {
    const { id } = await ctx.params;
    const screeningId = Number(id);

    await releaseExpiredLocks();

    const screening = await prisma.screening.findUnique({
      where: { screeningId },
      include: { film: true, hall: true },
    });
    if (!screening) throw notFound("场次不存在");

    const seats = await prisma.screeningSeat.findMany({
      where: { screeningId },
      orderBy: [{ seatNo: "asc" }],
    });
    const hallSeats = await prisma.hallSeat.findMany({ where: { hallId: screening.hallId } });
    const seatMeta = new Map(hallSeats.map((seat) => [seat.seatId, seat]));

    const rows = hallSeats.map((seat) => seat.rowNo ?? 0);
    const cols = hallSeats.map((seat) => seat.colNo ?? 0);

    return ok({
      filmTitle: screening.film.title,
      hallName: screening.hall.hallName,
      versionName: screening.versionName,
      startTime: screening.startTime,
      basePrice: Number(screening.basePrice),
      rowCount: Math.max(...rows, 0),
      colCount: Math.max(...cols, 0),
      seats: seats.map((seat) => {
        const meta = seatMeta.get(seat.seatId);
        return {
          id: seat.id,
          seatId: seat.seatId,
          seatNo: seat.seatNo,
          rowNo: meta?.rowNo ?? 0,
          colNo: meta?.colNo ?? 0,
          seatType: seat.seatType,
          saleStatus: seat.saleStatus,
          price: seatPrice(Number(screening.basePrice), seat.seatType ?? 1, screening.startTime),
        };
      }),
    });
  });
}
