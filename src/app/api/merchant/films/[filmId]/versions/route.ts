import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** PUT /api/merchant/films/{filmId}/versions —— 覆盖式维护影片版本 */
export async function PUT(req: NextRequest, ctx: { params: Promise<{ filmId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const { filmId } = await ctx.params;
    const body = await readJson<{ versions?: string[] }>(req);

    const film = await prisma.film.findUnique({ where: { filmId: Number(filmId) } });
    if (!film) throw notFound("影片不存在");

    const versions = (body.versions ?? [])
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((item) => {
        const [versionName, language] = item.split("|").map((part) => part.trim());
        return { filmId: film.filmId, versionName: versionName || "2D", language: language || "国语", status: 1 };
      });
    if (versions.length === 0) throw badRequest("至少保留一个版本");

    const hasScreening = await prisma.screening.count({ where: { filmId: film.filmId, startTime: { gt: new Date() }, status: 1 } });
    if (hasScreening > 0) {
      throw badRequest(`还有 ${hasScreening} 场未开场，请先取消排片再调整版本`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.filmVersion.deleteMany({ where: { filmId: film.filmId } });
      await tx.filmVersion.createMany({ data: versions });
    });

    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    await prisma.sysOperationLog.create({
      data: {
        userId: payload.userId,
        userName: operator?.realName ?? operator?.username,
        module: "film",
        action: `调整影片版本：${film.title} → ${versions.map((version) => `${version.versionName}|${version.language}`).join(", ")}`,
        ip: "",
        result: 1,
      },
    });

    return ok({ versions: versions.map((version) => `${version.versionName}|${version.language}`) });
  });
}
