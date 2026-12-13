import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";

/** POST /api/admin/settlements/{setlId}/confirm —— 复核后不可修改 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ setlId: string }> }) {
  return withApi(async () => {
    await requirePerm(req, "admin:settlement", 9);
    const { setlId } = await ctx.params;

    const settlement = await prisma.settlement.findUnique({ where: { setlId: Number(setlId) } });
    if (!settlement) throw notFound("结算单不存在");
    if (settlement.auditStatus === 1) throw badRequest("结算单已复核，不可重复操作");

    await prisma.settlement.update({ where: { setlId: settlement.setlId }, data: { auditStatus: 1 } });
    return ok(null);
  });
}
