import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/staff/work-orders/{woId}/submit —— 处理中 → 待审核 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ woId: string }> }) {
  return withApi(async () => {
    await requirePerm(req, "staff:workorder", 3, 2, 9);
    const { woId } = await ctx.params;
    const body = await readJson<{ evidence?: string; score?: number }>(req);

    const updated = await prisma.$executeRaw`
      UPDATE biz_work_order
         SET wo_status = 2, finish_time = NOW(), evidence = ${body.evidence ?? ""}, score = ${Number(body.score ?? 0)}
       WHERE wo_id = ${Number(woId)} AND wo_status = 1`;
    if (updated === 0) {
      const exists = await prisma.workOrder.findUnique({ where: { woId: Number(woId) } });
      if (!exists) throw notFound("工单不存在");
      throw badRequest("只有处理中的工单可以提交");
    }
    return ok(null);
  });
}
