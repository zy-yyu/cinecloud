import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/admin/cinemas/{cinemaId}/audit —— 审核影城 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ cinemaId: string }> }) {
  return withApi(async () => {
    await requireRole(req, 9);
    const { cinemaId } = await ctx.params;
    const body = await readJson<{ pass?: boolean; remark?: string }>(req);

    const cinema = await prisma.cinema.findUnique({ where: { cinemaId: Number(cinemaId) } });
    if (!cinema) throw notFound("影城不存在");
    if (!body.pass) throw badRequest("演示环境仅支持审核通过，驳回请填写更完整的审核流程");

    await prisma.cinema.update({ where: { cinemaId: cinema.cinemaId }, data: { auditStatus: 1, status: 1 } });
    await prisma.sysOperationLog.create({
      data: { module: "admin", action: `审核影城：${cinema.name}`, params: body.remark ?? "", ip: "", result: 1 },
    });
    return ok(null);
  });
}
