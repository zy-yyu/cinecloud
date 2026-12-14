import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/schedule?cinemaId=&date= —— 排片时间轴 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const date = req.nextUrl.searchParams.get("date");
    const dayStart = date ? new Date(`${date}T00:00:00`) : new Date();
    if (!date) dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const list = await prisma.screening.findMany({
      where: { cinemaId, startTime: { gte: dayStart, lt: dayEnd } },
      orderBy: [{ hallId: "asc" }, { startTime: "asc" }],
      include: { film: true, hall: true },
    });

    return ok(
      list.map((item) => ({
        screeningId: item.screeningId,
        startTime: item.startTime,
        endTime: item.endTime,
        title: item.film.title,
        hallName: item.hall.hallName,
        versionName: item.versionName,
        basePrice: Number(item.basePrice),
        soldCount: item.soldCount,
        totalSeat: item.totalSeat,
        status: item.status,
      })),
    );
  });
}
