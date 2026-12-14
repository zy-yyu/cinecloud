import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";

/** POST /api/staff/work-orders/{woId}/accept —— 待接单 → 处理中 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ woId: string }> }) {
  return withApi(async () => {
    await requirePerm(req, "staff:workorder", 3, 2, 9);
    const { woId } = await ctx.params;

    // 待接单(0) 与已超时(3) 都可以接：超时工单允许共享员工补位。
    // 补位时把已过期的计划时间顺延 2 小时，否则下一轮超时扫描会立刻把它重新标成超时。
    // plan_time 是 timestamp，Prisma 按 UTC 读写；统一用 UTC 墙钟避免数据库会话时区（如 +08）造成的 8 小时偏差。
    const updated = await prisma.$executeRaw`
      UPDATE biz_work_order
         SET wo_status = 1,
             plan_time = CASE
               WHEN plan_time IS NULL OR plan_time < (now() AT TIME ZONE 'UTC')
                 THEN (now() AT TIME ZONE 'UTC') + interval '2 hours'
               ELSE plan_time
             END
       WHERE wo_id = ${Number(woId)} AND wo_status IN (0, 3)`;
    if (updated === 0) {
      const exists = await prisma.workOrder.findUnique({ where: { woId: Number(woId) } });
      if (!exists) throw notFound("工单不存在");
      throw badRequest("工单状态已变化，请刷新");
    }
    return ok(null);
  });
}
