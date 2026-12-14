import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, notFound } from "@/lib/api/result";

/** GET /api/films/{filmId} —— 影片详情 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ filmId: string }> }) {
  return withApi(async () => {
    const { filmId } = await ctx.params;
    const film = await prisma.film.findUnique({
      where: { filmId: Number(filmId) },
      include: { versions: { where: { status: 1 }, select: { versionName: true, language: true } } },
    });
    if (!film) throw notFound("影片不存在");
    const wantCount = await prisma.wantWatch.count({ where: { filmId: film.filmId } });
    const { versions, ...rest } = film;
    return ok({ ...rest, versions: versions.map((version) => ({ versionName: version.versionName, language: version.language })), wantCount });
  });
}
