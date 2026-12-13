import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/channels */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const list = await prisma.channel.findMany({ orderBy: { channelId: "asc" } });
    return ok(
      list.map((channel) => ({
        channelId: channel.channelId,
        name: channel.name,
        channelType: channel.channelType,
        shareRate: Number(channel.shareRate ?? 0),
        balance: Number(channel.balance ?? 0),
        prepaidTickets: channel.prepaidTickets ?? 0,
      })),
    );
  });
}
