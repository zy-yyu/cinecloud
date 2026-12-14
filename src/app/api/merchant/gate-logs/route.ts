import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/merchant/gate-logs —— 核验审计 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    // 运营端只看本影城闸机或本影城场次的核验日志；管理员可看全部
    let scope;
    if (payload.userType !== 9) {
      const cinemaId = payload.cinemaId ?? -1;
      const [cinemaDevices, cinemaScreenings] = await Promise.all([
        prisma.gateDevice.findMany({ where: { cinemaId }, select: { gateId: true } }),
        prisma.screening.findMany({ where: { cinemaId }, select: { screeningId: true } }),
      ]);
      scope = {
        OR: [
          { gateId: { in: cinemaDevices.map((device) => device.gateId) } },
          { screeningId: { in: cinemaScreenings.map((screening) => screening.screeningId) } },
        ],
      };
    }
    const logs = await prisma.gateLog.findMany({ where: scope, orderBy: { verifyTime: "desc" }, take: 100 });
    const devices = await prisma.gateDevice.findMany();
    const deviceOf = new Map(devices.map((device) => [device.gateId, device.deviceSn]));

    return ok(
      logs.map((log) => ({
        log_id: log.logId,
        ticket_no: log.ticketNo,
        verify_result: log.verifyResult,
        fail_reason: log.failReason,
        verify_time: log.verifyTime,
        device_sn: deviceOf.get(log.gateId ?? 0) ?? "",
      })),
    );
  });
}
