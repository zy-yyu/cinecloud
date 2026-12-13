import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/schedule/draft —— 按影厅与影片热度生成排片草案（不落库） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");

    const halls = await prisma.cinemaHall.findMany({ where: { cinemaId, status: 1 }, orderBy: { hallId: "asc" } });
    const films = await prisma.film.findMany({ where: { status: 1 }, orderBy: { score: "desc" }, take: 6 });

    const slots = [10, 13, 16, 19, 21];
    const suggestion: { hallId: number; hallName: string; slots: { hour: number; film: string; filmId: number }[] }[] = [];
    for (const [index, hall] of halls.entries()) {
      const row = { hallId: hall.hallId, hallName: hall.hallName, slots: [] as { hour: number; film: string; filmId: number }[] };
      for (const [slotIndex, hour] of slots.entries()) {
        const film = films[(index + slotIndex) % Math.max(1, films.length)];
        row.slots.push({ hour, film: film?.title ?? "待定", filmId: film?.filmId ?? 0 });
      }
      suggestion.push(row);
    }

    return ok({
      planDate: new Date().toISOString().slice(0, 10),
      algorithm: "按影厅轮转 + 影片评分优先",
      halls: halls.map((hall) => ({ hallId: hall.hallId, hallName: hall.hallName, rowCount: hall.rowCount, colCount: hall.colCount })),
      planDateValue: new Date().toISOString().slice(0, 10),
      suggestion,
      slots,
    });
  });
}
