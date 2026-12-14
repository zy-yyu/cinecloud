import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/screenings?filmId=&date= —— 某影片某天的场次 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const filmId = queryInt(req, "filmId");
    if (!filmId) throw badRequest("filmId 不能为空");
    const cinemaId = queryInt(req, "cinemaId");
    const date = req.nextUrl.searchParams.get("date");

    const dayStart = date ? new Date(`${date}T00:00:00`) : new Date();
    if (!date) dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const list = await prisma.screening.findMany({
      where: { filmId, status: 1, ...(cinemaId ? { cinemaId } : {}), startTime: { gte: dayStart, lt: dayEnd } },
      orderBy: { startTime: "asc" },
      select: {
        screeningId: true, startTime: true, endTime: true, versionName: true,
        basePrice: true, totalSeat: true, soldCount: true, cinemaId: true, hallId: true,
        hall: { select: { hallName: true } },
      },
    });

    return ok(
      list.map(({ hall, ...item }) => ({
        ...item,
        hallName: hall?.hallName ?? "",
        basePrice: Number(item.basePrice),
        remain: (item.totalSeat ?? 0) - (item.soldCount ?? 0),
      })),
    );
  });
}
