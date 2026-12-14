import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/gates?cinemaId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const list = await prisma.gateDevice.findMany({ where: { cinemaId }, orderBy: { gateId: "asc" } });
    const halls = await prisma.cinemaHall.findMany({ where: { cinemaId } });
    const hallName = new Map(halls.map((hall) => [hall.hallId, hall.hallName]));

    return ok(
      list.map((gate) => ({
        gateId: gate.gateId,
        deviceSn: gate.deviceSn,
        ipAddress: gate.ipAddress,
        onlineStatus: gate.onlineStatus,
        hallName: hallName.get(gate.hallId ?? 0) ?? "",
      })),
    );
  });
}
