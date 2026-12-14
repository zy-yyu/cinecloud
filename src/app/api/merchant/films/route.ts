import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson, requireString } from "@/lib/api/http";

/** GET /api/merchant/films —— 影片库（含下线影片） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const list = await prisma.film.findMany({
      orderBy: [{ status: "desc" }, { score: "desc" }],
      include: { versions: { select: { versionName: true, language: true, status: true } } },
    });
    const wants = await prisma.wantWatch.groupBy({ by: ["filmId"], _count: { _all: true } });
    const wantOf = new Map(wants.map((row) => [row.filmId, row._count._all]));
    return ok(
      list.map((film) => ({
        filmId: film.filmId,
        title: film.title,
        category: film.category,
        duration: film.duration,
        score: Number(film.score ?? 0),
        director: film.director,
        actors: film.actors,
        poster: film.poster,
        status: film.status,
        releaseDate: film.releaseDate,
        wantCount: wantOf.get(film.filmId) ?? 0,
        versions: film.versions.map((version) => `${version.versionName}|${version.language}`),
      })),
    );
  });
}

/** POST /api/merchant/films —— 新增影片 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const body = await readJson<{
      title?: string;
      category?: string;
      duration?: number;
      score?: number;
      director?: string;
      actors?: string;
      synopsis?: string;
      poster?: string;
      versions?: string[];
    }>(req);

    const title = requireString(body.title, "影片名称");
    const duration = Number(body.duration ?? 0);
    if (!Number.isFinite(duration) || duration < 30 || duration > 300) throw badRequest("片长需在 30–300 分钟之间");

    const versions = (body.versions ?? [])
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((item) => {
        const [versionName, language] = item.split("|").map((part) => part.trim());
        return { versionName: versionName || "2D", language: language || "国语" };
      });

    const film = await prisma.film.create({
      data: {
        title,
        category: body.category?.trim() || "剧情",
        duration,
        score: Number(body.score ?? 0) || 0,
        director: body.director?.trim() || "",
        actors: body.actors?.trim() || "",
        synopsis: body.synopsis?.trim() || "",
        poster: body.poster?.trim() || "/posters/film-1.svg",
        releaseDate: new Date(),
        status: 1,
        versions: versions.length > 0 ? { create: versions } : undefined,
      },
    });

    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    await prisma.sysOperationLog.create({
      data: { userId: payload.userId, userName: operator?.realName ?? operator?.username, module: "film", action: `新增影片：${title}`, ip: "", result: 1 },
    });

    return ok({ filmId: film.filmId });
  });
}
