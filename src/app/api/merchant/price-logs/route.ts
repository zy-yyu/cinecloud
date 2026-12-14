import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/price-logs?cinemaId= —— 改价记录（最近 20 条） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const screenings = await prisma.screening.findMany({ where: { cinemaId }, select: { screeningId: true, film: { select: { title: true } } } });
    const titleOf = new Map(screenings.map((row) => [row.screeningId, row.film?.title ?? ""]));
    const ids = screenings.map((row) => row.screeningId);

    const logs = await prisma.priceLog.findMany({
      where: { screeningId: { in: ids } },
      orderBy: { createTime: "desc" },
      take: 20,
    });
    const operators = await prisma.sysUser.findMany();
    const nameOf = new Map(operators.map((user) => [user.userId, user.realName ?? user.username]));

    return ok(
      logs.map((log) => ({
        logId: log.logId,
        title: titleOf.get(log.screeningId) ?? "",
        screeningId: log.screeningId,
        oldPrice: Number(log.oldPrice ?? 0),
        newPrice: Number(log.newPrice ?? 0),
        operator: nameOf.get(log.operatorId ?? 0) ?? "",
        createTime: log.createTime,
      })),
    );
  });
}
