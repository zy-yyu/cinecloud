import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";

/** GET /api/admin/channels/{channelId}/statement —— 渠道对账：充值流水与合计 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ channelId: string }> }) {
  return withApi(async () => {
    await requireRole(req, 9);
    const { channelId } = await ctx.params;

    const channel = await prisma.channel.findUnique({ where: { channelId: Number(channelId) } });
    if (!channel) throw notFound("渠道不存在");

    const logs = await prisma.sysOperationLog.findMany({
      where: { module: "channel", action: `渠道充值：${channel.name}` },
      orderBy: { createTime: "desc" },
      take: 50,
    });

    const topups = logs.map((log) => {
      const match = (log.params ?? "").match(/¥([\d.]+)[^\d]+(\d+)/);
      return {
        time: log.createTime,
        amount: match ? Number(match[1]) : 0,
        tickets: match ? Number(match[2]) : 0,
        operator: log.userName ?? "",
      };
    });

    return ok({
      channel: {
        channelId: channel.channelId,
        name: channel.name,
        balance: Number(channel.balance ?? 0),
        prepaidTickets: channel.prepaidTickets ?? 0,
        shareRate: Number(channel.shareRate ?? 0),
      },
      topups,
      totalAmount: Math.round(topups.reduce((sum, row) => sum + row.amount, 0) * 100) / 100,
      totalTickets: topups.reduce((sum, row) => sum + row.tickets, 0),
    });
  });
}
