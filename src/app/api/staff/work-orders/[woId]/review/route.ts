import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/staff/work-orders/{woId}/review —— 待审核 → 已闭环；驳回退回处理中 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ woId: string }> }) {
  return withApi(async () => {
    await requirePerm(req, "staff:workorder", 2, 9);
    const { woId } = await ctx.params;
    const body = await readJson<{ pass?: boolean }>(req);
    const target = body.pass ? 4 : 1;

    const updated = await prisma.$executeRaw`
      UPDATE biz_work_order SET wo_status = ${target} WHERE wo_id = ${Number(woId)} AND wo_status = 2`;
    if (updated === 0) {
      const exists = await prisma.workOrder.findUnique({ where: { woId: Number(woId) } });
      if (!exists) throw notFound("工单不存在");
      throw badRequest("只有待审核工单可以复核");
    }
    return ok(null);
  });
}
