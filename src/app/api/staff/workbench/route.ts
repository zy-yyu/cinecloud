import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertSelfEmployee, requirePerm } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/staff/workbench?empId= —— 员工首页 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requirePerm(req, "staff:workorder", 3, 2, 9);
    const empId = queryInt(req, "empId");
    if (!empId) throw notFound("缺少员工编号");
    await assertSelfEmployee(payload, empId);

    const employee = await prisma.employee.findUnique({ where: { empId } });
    if (!employee) throw notFound("员工档案不存在");

    // 本人工单 + 本影城未分配的待接单/超时工单（共享池）；接单后 assigneeId 会落到本人
    const where = employee.cinemaId
      ? {
          cinemaId: employee.cinemaId,
          OR: [{ assigneeId: empId }, { assigneeId: null, woStatus: { in: [0, 3] } }],
        }
      : { assigneeId: empId };

    const [orders, shifts, attendance] = await Promise.all([
      prisma.workOrder.findMany({ where, orderBy: { createTime: "desc" } }),
      prisma.shift.findMany({ where: { empId }, orderBy: { workDate: "desc" }, take: 7 }),
      prisma.attendance.findMany({ where: { empId }, orderBy: { workDate: "desc" }, take: 7 }),
    ]);

    const pending = orders.filter((order) => order.woStatus === 0 || order.woStatus === 1).length;
    const finished = orders.filter((order) => order.woStatus === 4).length;
    const timeout = orders.filter((order) => order.woStatus === 3).length;

    return ok({
      pending,
      finished,
      timeout,
      orders: orders.map((order) => ({
        woId: order.woId,
        title: order.title,
        orderType: order.orderType,
        areaDesc: order.areaDesc,
        woStatus: order.woStatus,
        planTime: order.planTime,
        createTime: order.createTime,
      })),
      shifts: shifts.map((shift) => ({ workDate: shift.workDate, shiftType: shift.shiftType, startTime: shift.startTime, endTime: shift.endTime })),
      attendance: attendance.map((row) => ({ workDate: row.workDate, checkIn: row.checkIn, checkOut: row.checkOut, lateMinutes: row.lateMinutes, overtimeHours: Number(row.overtimeHours ?? 0) })),
    });
  });
}
