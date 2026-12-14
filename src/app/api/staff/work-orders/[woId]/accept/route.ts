import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";

/** POST /api/staff/work-orders/{woId}/accept —— 待接单 → 处理中 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ woId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "staff:workorder", 3, 2, 9);
    const { woId } = await ctx.params;

    const order = await prisma.workOrder.findUnique({ where: { woId: Number(woId) } });
    if (!order) throw notFound("工单不存在");

    // 员工接单：只能接本影城且尚未分配给别人的工单，并把工单落到自己名下
    let assigneeId: number | null = null;
    if (payload.userType === 3) {
      const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
      const employee = user?.phone ? await prisma.employee.findFirst({ where: { phone: user.phone } }) : null;
      if (!employee) throw forbidden("当前账号未关联员工档案");
      if (order.cinemaId !== employee.cinemaId) throw forbidden("只能接本影城的工单");
      if (order.assigneeId && order.assigneeId !== employee.empId) throw forbidden("该工单已由其他员工负责");
      assigneeId = employee.empId;
    }

    // 待接单(0) 与已超时(3) 都可以接；补位时把过期计划时间顺延 2 小时，统一按 UTC 墙钟避免时区偏差
    const updated = assigneeId
      ? await prisma.$executeRaw`
          UPDATE biz_work_order
             SET wo_status = 1,
                 assignee_id = ${assigneeId},
                 plan_time = CASE
                   WHEN plan_time IS NULL OR plan_time < (now() AT TIME ZONE 'UTC')
                     THEN (now() AT TIME ZONE 'UTC') + interval '2 hours'
                   ELSE plan_time
                 END
           WHERE wo_id = ${order.woId} AND wo_status IN (0, 3)
             AND (assignee_id IS NULL OR assignee_id = ${assigneeId})`
      : await prisma.$executeRaw`
          UPDATE biz_work_order
             SET wo_status = 1,
                 plan_time = CASE
                   WHEN plan_time IS NULL OR plan_time < (now() AT TIME ZONE 'UTC')
                     THEN (now() AT TIME ZONE 'UTC') + interval '2 hours'
                   ELSE plan_time
                 END
           WHERE wo_id = ${order.woId} AND wo_status IN (0, 3)`;
    if (updated === 0) {
      throw badRequest("工单状态已变化，请刷新");
    }
    return ok(null);
  });
}
