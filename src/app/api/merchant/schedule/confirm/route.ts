import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { seatPrice } from "@/lib/rules/pricing";

type SlotInput = { hallId?: number; filmId?: number; startTime?: string; versionName?: string };

/**
 * POST /api/merchant/schedule/confirm —— 排片草案落库
 * 整批排片在同一个事务里校验并写入：任一冲突则整批回滚，不会留下半批场次。
 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requirePerm(req, "merchant:schedule", 2, 9);
    const body = await readJson<{ cinemaId?: number; slots?: SlotInput[] }>(req);
    const cinemaId = Number(body.cinemaId);
    const slots = body.slots ?? [];
    if (!cinemaId || slots.length === 0) throw badRequest("请提供影城与排片明细");
    assertCinema(payload, cinemaId);

    const now = new Date();

    const created = await prisma.$transaction(
      async (tx) => {
        const ids: number[] = [];

        for (const slot of slots) {
          const hallId = Number(slot.hallId);
          const filmId = Number(slot.filmId);
          const startTime = new Date(String(slot.startTime ?? ""));
          if (!hallId || !filmId || Number.isNaN(startTime.getTime())) throw badRequest("排片明细不完整");
          if (startTime <= now) throw badRequest("场次开始时间必须晚于当前时间");

          const hall = await tx.cinemaHall.findFirst({ where: { hallId, cinemaId } });
          if (!hall) throw badRequest("影厅不属于该影城");
          const film = await tx.film.findUnique({ where: { filmId } });
          if (!film) throw badRequest("影片不存在");

          // 版本必须来自影片已启用的版本，未指定时取第一个
          const versions = await tx.filmVersion.findMany({ where: { filmId, status: 1 }, select: { versionName: true, language: true } });
          if (versions.length === 0) throw badRequest(`${film.title} 还没有配置版本，请先在影片库维护`);
          const version = slot.versionName ? versions.find((item) => item.versionName === slot.versionName) : versions[0];
          if (!version) throw badRequest(`${film.title} 不支持 ${slot.versionName}，可选：${versions.map((item) => item.versionName).join("、")}`);

          const endTime = new Date(startTime.getTime() + ((film.duration ?? 120) + 15) * 60_000);

          // 冲突：同影厅且 目标开始 < 已有结束 且 目标结束 > 已有开始
          const clash = await tx.screening.findFirst({
            where: { hallId, startTime: { lt: endTime }, endTime: { gt: startTime } },
          });
          if (clash) throw conflict(`${hall.hallName} 在 ${startTime.toLocaleTimeString("zh-CN", { hour12: false })} 与已有场次冲突`);

          const totalSeat = (hall.rowCount ?? 0) * (hall.colCount ?? 0);
          const seats = await tx.hallSeat.findMany({ where: { hallId } });

          const row = await tx.screening.create({
            data: {
              hallId,
              cinemaId,
              filmId,
              versionName: version.versionName,
              language: version.language ?? "国语",
              startTime,
              endTime,
              basePrice: hall.hallType === 3 ? 68 : hall.hallType === 2 ? 58 : 45,
              totalSeat,
              soldCount: 0,
              status: 1,
            },
          });

          await tx.screeningSeat.createMany({
            data: seats.map((seat) => ({
              screeningId: row.screeningId,
              seatId: seat.seatId,
              seatNo: seat.seatNo,
              seatType: seat.seatType ?? 1,
              price: seatPrice(Number(row.basePrice), seat.seatType ?? 1, startTime),
              saleStatus: 0,
              version: 0,
            })),
          });

          await tx.schedulePlan.create({
            data: { cinemaId, planDate: startTime, algorithm: "手工确认", confirmStatus: 1 },
          });

          ids.push(row.screeningId);
        }

        return ids;
      },
      { timeout: 30_000, maxWait: 5_000 },
    );

    return ok({ created });
  });
}
