import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, notFound } from "@/lib/api/result";

/** GET /api/staff/me —— 员工账号按手机号关联员工档案 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 3, 2, 9);
    const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });

    const employee =
      (user?.phone ? await prisma.employee.findFirst({ where: { phone: user.phone } }) : null) ??
      (await prisma.employee.findFirst({ orderBy: { empId: "asc" } }));
    if (!employee) throw notFound("没有可用的员工档案");

    return ok({ empId: employee.empId, name: employee.name, jobPost: employee.jobPost, cinemaId: employee.cinemaId, baseSalary: Number(employee.baseSalary ?? 0) });
  });
}
