import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/settlements/{setlId}/items —— 逐项公式可追溯 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ setlId: string }> }) {
  return withApi(async () => {
    await requireRole(req, 9);
    const { setlId } = await ctx.params;
    const items = await prisma.settlementItem.findMany({ where: { setlId: Number(setlId) } });
    return ok(items.map((item) => ({ itemName: item.itemName, formula: item.formula, amount: Number(item.amount ?? 0) })));
  });
}
