import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/work-orders?cinemaId= —— 本影城工单（含待审核） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");

    const orders = await prisma.workOrder.findMany({ where: { cinemaId }, orderBy: [{ woStatus: "asc" }, { createTime: "desc" }] });
    const employees = await prisma.employee.findMany();
    const nameOf = new Map(employees.map((employee) => [employee.empId, employee.name]));

    return ok(
      orders.map((order) => ({
        woId: order.woId,
        title: order.title,
        orderType: order.orderType,
        areaDesc: order.areaDesc,
        assignee: nameOf.get(order.assigneeId ?? 0) ?? "",
        woStatus: order.woStatus,
        planTime: order.planTime,
        finishTime: order.finishTime,
        evidence: order.evidence,
        score: order.score,
        createTime: order.createTime,
      })),
    );
  });
}
