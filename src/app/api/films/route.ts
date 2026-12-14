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
        // 指定影城时：本影城有排片的已上映影片 + 尚未上映的影片都返回
        ...(cinemaId
          ? {
              OR: [
                { screenings: { some: { cinemaId } } },
                { releaseDate: { gt: new Date() } },
              ],
            }
          : {}),
      },
      orderBy: [{ score: "desc" }, { filmId: "asc" }],
      select: {
        filmId: true, title: true, poster: true, category: true, duration: true,
        score: true, actors: true, synopsis: true, releaseDate: true,
      },
    });
    return ok(list);
  });
}
