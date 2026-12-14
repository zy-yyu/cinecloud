import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { paging, queryInt } from "@/lib/api/http";

/** GET /api/merchant/work-orders?cinemaId= —— 本影城工单（含待审核） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const status = queryInt(req, "status");
    const from = req.nextUrl.searchParams.get("from")?.trim();
    const to = req.nextUrl.searchParams.get("to")?.trim();
    const range =
      from || to
        ? {
            ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
          }
        : undefined;
    const where = { cinemaId, ...(status !== undefined ? { woStatus: status } : {}), ...(range ? { createTime: range } : {}) };
    const { pageNo, pageSize, skip, take } = paging(req, 20);
    const [total, orders] = await Promise.all([
      prisma.workOrder.count({ where }),
      prisma.workOrder.findMany({ where, orderBy: [{ woStatus: "asc" }, { createTime: "desc" }], skip, take }),
    ]);
    const employees = await prisma.employee.findMany();
    const nameOf = new Map(employees.map((employee) => [employee.empId, employee.name]));

    return ok({
      total,
      pageNo,
      pageSize,
      list: orders.map((order) => ({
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
        durationHours:
          order.finishTime && order.createTime
            ? Math.round(((order.finishTime.getTime() - order.createTime.getTime()) / 3600_000) * 10) / 10
            : null,
      })),
    });
  });
}
