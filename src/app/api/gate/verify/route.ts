import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

type VerifyOutcome = { pass: boolean; message: string; seatNo?: string | null };

/**
 * POST /api/gate/verify —— 闸机核验（页面「模拟扫码」按钮调用）
 * 每步失败都写 biz_gate_log；第 7 步条件更新是唯一防重复入场的地方。
 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ qrContent?: string; deviceSn?: string }>(req);
    const content = String(body.qrContent ?? "");
    const deviceSn = String(body.deviceSn ?? "");
    const now = new Date();

    const device = deviceSn ? await prisma.gateDevice.findFirst({ where: { deviceSn } }) : null;

    const log = async (ticketNo: string | null, screeningId: number | null, outcome: VerifyOutcome) => {
      await prisma.gateLog.create({
        data: {
          gateId: device?.gateId ?? null,
          screeningId,
          ticketNo: ticketNo ?? content.slice(0, 40),
          verifyResult: outcome.pass ? 1 : 0,
          failReason: outcome.pass ? null : outcome.message,
          verifyTime: now,
        },
      });
    };

    const reject = async (ticketNo: string | null, screeningId: number | null, message: string) => {
      await log(ticketNo, screeningId, { pass: false, message });
      throw badRequest(message);
    };

    // 1) 格式
    const parts = content.split("|");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      await reject(null, null, "二维码格式不正确");
    }
    const [ticketNo, providedMd5] = parts;

    // 2) 查票
    const ticket = await prisma.ticket.findFirst({ where: { ticketNo } });
    if (!ticket) {
      await reject(ticketNo, null, "票号不存在");
      throw badRequest("票号不存在");
    }

    // 3) 校验串
    if (ticket.md5Check !== providedMd5) {
      await reject(ticketNo, ticket.screeningId, "二维码校验失败，可能被篡改");
    }

    // 4) 票状态
    if (ticket.ticketStatus === 1) await reject(ticketNo, ticket.screeningId, "该票已核验，不能重复入场");
    if (ticket.ticketStatus === 2) await reject(ticketNo, ticket.screeningId, "该票已作废");

    // 5) 6) 时间窗
    if (ticket.validFrom && now < ticket.validFrom) {
      await reject(ticketNo, ticket.screeningId, "未到入场时间");
    }
    if (ticket.validTo && now > ticket.validTo) {
      await reject(ticketNo, ticket.screeningId, "已超过核验窗口");
    }

    // 7) 条件更新，防并发重复核验
    const updated = await prisma.$executeRaw`
      UPDATE biz_ticket SET ticket_status = 1, checked_at = ${now}
       WHERE ticket_id = ${ticket.ticketId} AND ticket_status = 0`;
    if (updated === 0) {
      await reject(ticketNo, ticket.screeningId, "该票已核验，不能重复入场");
    }

    await log(ticketNo, ticket.screeningId, { pass: true, message: "核验通过，闸门已开启" });

    return ok({
      ticketNo,
      seatNo: ticket.seatNo,
      gate: deviceSn || "模拟闸机",
      pass: true,
      message: "核验通过，闸门已开启",
    });
  });
}
