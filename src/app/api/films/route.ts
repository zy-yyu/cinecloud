import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/films —— 按评分倒序；可按影城与关键词过滤 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const keyword = req.nextUrl.searchParams.get("keyword")?.trim();
    const cinemaId = queryInt(req, "cinemaId");

    const list = await prisma.film.findMany({
      where: {
        status: 1,
        ...(keyword ? { title: { contains: keyword } } : {}),
        ...(cinemaId ? { screenings: { some: { cinemaId } } } : {}),
      },
      orderBy: [{ score: "desc" }, { filmId: "asc" }],
      select: {
        filmId: true, title: true, poster: true, category: true, duration: true,
        score: true, actors: true, synopsis: true,
      },
    });
    return ok(list);
  });
}
