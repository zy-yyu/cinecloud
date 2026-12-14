import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertSelfEmployee, requirePerm } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/staff/attendance?empId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requirePerm(req, "staff:payroll", 3, 2, 9);
    const empId = queryInt(req, "empId");
    if (!empId) throw notFound("缺少员工编号");
    await assertSelfEmployee(payload, empId);
    const list = await prisma.attendance.findMany({ where: { empId }, orderBy: { workDate: "desc" } });
    return ok(list.map((row) => ({ work_date: row.workDate, check_in: row.checkIn, check_out: row.checkOut, late_minutes: row.lateMinutes, overtime_hours: Number(row.overtimeHours ?? 0) })));
  });
}
