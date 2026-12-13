import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/admin/channels/{channelId}/topup —— 渠道充值（预付票 + 余额） */
export async function POST(req: NextRequest, ctx: { params: Promise<{ channelId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 9);
    const { channelId } = await ctx.params;
    const body = await readJson<{ tickets?: number; amount?: number }>(req);

    const tickets = Math.trunc(Number(body.tickets ?? 0));
    const amount = Number(body.amount ?? 0);
    if (!Number.isFinite(tickets) || !Number.isFinite(amount) || tickets < 0 || amount < 0) throw badRequest("数量与金额不能为负");
    if (tickets === 0 && amount === 0) throw badRequest("请填写要充值的票数或金额");

    const channel = await prisma.channel.findUnique({ where: { channelId: Number(channelId) } });
    if (!channel) throw notFound("渠道不存在");

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.channel.update({
        where: { channelId: channel.channelId },
        data: {
          prepaidTickets: { increment: tickets },
          balance: { increment: amount },
        },
      });
      const operator = await tx.sysUser.findUnique({ where: { userId: payload.userId } });
      await tx.sysOperationLog.create({
        data: {
          userId: payload.userId,
          userName: operator?.realName ?? operator?.username,
          module: "channel",
          action: `渠道充值：${channel.name}`,
          params: `+¥${amount} / +${tickets} 张`,
          ip: "",
          result: 1,
        },
      });
      return row;
    });

    return ok({
      channelId: updated.channelId,
      balance: Number(updated.balance ?? 0),
      prepaidTickets: updated.prepaidTickets ?? 0,
    });
  });
}
