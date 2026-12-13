import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/staff/payroll?empId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requirePerm(req, "staff:payroll", 3, 2, 9);
    const empId = queryInt(req, "empId");
    if (!empId) throw notFound("缺少员工编号");
    const list = await prisma.payroll.findMany({ where: { empId }, orderBy: { payMonth: "desc" } });
    return ok(
      list.map((row) => ({
        month: row.payMonth,
        base_salary: Number(row.baseSalary ?? 0),
        perform_bonus: Number(row.performBonus ?? 0),
        overtime_pay: Number(row.overtimePay ?? 0),
        penalty_amount: Number(row.penaltyAmount ?? 0),
        net_pay: Number(row.netPay ?? 0),
      })),
    );
  });
}
