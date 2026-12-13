import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/merchant/films/{filmId} —— 上/下线（下线前若有未开场场次则拒绝） */
export async function POST(req: NextRequest, ctx: { params: Promise<{ filmId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const { filmId } = await ctx.params;
    const body = await readJson<{ status?: number }>(req);
    const status = Number(body.status);

    if (status !== 0 && status !== 1) throw badRequest("状态只能是 0 或 1");
    const film = await prisma.film.findUnique({ where: { filmId: Number(filmId) } });
    if (!film) throw notFound("影片不存在");

    if (status === 0) {
      const upcoming = await prisma.screening.count({ where: { filmId: film.filmId, startTime: { gt: new Date() }, status: 1 } });
      if (upcoming > 0) throw badRequest(`还有 ${upcoming} 场未开场，请先取消排片`);
    }

    await prisma.film.update({ where: { filmId: film.filmId }, data: { status } });
    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    await prisma.sysOperationLog.create({
      data: { userId: payload.userId, userName: operator?.realName ?? operator?.username, module: "film", action: `${status === 1 ? "上线" : "下线"}影片：${film.title}`, ip: "", result: 1 },
    });

    return ok(null);
  });
}
