import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/merchant/gate-logs —— 核验审计 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const logs = await prisma.gateLog.findMany({ orderBy: { verifyTime: "desc" }, take: 100 });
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
