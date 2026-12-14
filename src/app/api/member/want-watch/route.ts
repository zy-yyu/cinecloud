import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson, queryInt } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/want-watch?filmId= —— 是否已想看 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const filmId = queryInt(req, "filmId");

    // 不传 filmId 时返回「我的想看」影片列表
    if (!filmId) {
      const rows = await prisma.wantWatch.findMany({ where: { memberId: member.memberId }, orderBy: { createTime: "desc" } });
      const films = await prisma.film.findMany({ where: { filmId: { in: rows.map((row) => row.filmId) } } });
      const filmOf = new Map(films.map((film) => [film.filmId, film]));
      return ok({
        list: rows
          .map((row) => filmOf.get(row.filmId))
          .filter((film): film is NonNullable<typeof film> => Boolean(film))
          .map((film) => ({ filmId: film.filmId, title: film.title, poster: film.poster, releaseDate: film.releaseDate })),
        wanted: false,
        wantCount: 0,
      });
    }

    const [row, wantCount] = await Promise.all([
      prisma.wantWatch.findUnique({ where: { filmId_memberId: { filmId, memberId: member.memberId } } }),
      prisma.wantWatch.count({ where: { filmId } }),
    ]);
    return ok({ list: [], wanted: Boolean(row), wantCount });
  });
}

/** POST /api/member/want-watch —— 切换想看 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const body = await readJson<{ filmId?: number }>(req);
    const filmId = Number(body.filmId ?? 0);
    if (!filmId) throw badRequest("filmId 不能为空");

    const existing = await prisma.wantWatch.findUnique({ where: { filmId_memberId: { filmId, memberId: member.memberId } } });
    if (existing) {
      await prisma.wantWatch.delete({ where: { id: existing.id } });
    } else {
      await prisma.wantWatch.create({ data: { filmId, memberId: member.memberId } });
    }

    const wantCount = await prisma.wantWatch.count({ where: { filmId } });
    return ok({ wanted: !existing, wantCount });
  });
}
