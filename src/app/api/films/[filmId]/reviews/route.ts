import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok } from "@/lib/api/result";
import { maskNickname } from "@/lib/rules/review";

function formatTime(date: Date | null): string {
  if (!date) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** GET /api/films/{filmId}/reviews —— 影片评价与平均分（公开，最多 20 条） */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ filmId: string }> }) {
  return withApi(async () => {
    const { filmId } = await ctx.params;
    const id = Number(filmId);

    const [stat, list] = await Promise.all([
      prisma.review.aggregate({
        where: { filmId: id, auditStatus: 1 },
        _avg: { filmScore: true, serviceScore: true },
        _count: { _all: true },
      }),
      prisma.review.findMany({
        where: { filmId: id, auditStatus: 1 },
        orderBy: { createTime: "desc" },
        take: 20,
        select: { reviewId: true, memberId: true, filmScore: true, serviceScore: true, content: true, createTime: true },
      }),
    ]);

    const members = await prisma.member.findMany({
      where: { memberId: { in: [...new Set(list.map((row) => row.memberId).filter((value): value is number => Boolean(value)))] } },
      select: { memberId: true, nickname: true },
    });
    const nameOf = new Map(members.map((member) => [member.memberId, member.nickname]));

    return ok({
      summary: {
        avgFilmScore: Number((stat._avg.filmScore ?? 0).toFixed(1)),
        avgServiceScore: Number((stat._avg.serviceScore ?? 0).toFixed(1)),
        count: stat._count._all,
      },
      list: list.map((row) => ({
        reviewId: row.reviewId,
        nickname: maskNickname(nameOf.get(row.memberId ?? 0) ?? ""),
        filmScore: row.filmScore,
        serviceScore: row.serviceScore,
        content: row.content,
        createTime: formatTime(row.createTime),
      })),
    });
  });
}
