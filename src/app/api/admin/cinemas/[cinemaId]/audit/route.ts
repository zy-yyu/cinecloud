import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/admin/cinemas/{cinemaId}/audit —— 审核影城 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ cinemaId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "admin:cinema", 9);
    const { cinemaId } = await ctx.params;
    const body = await readJson<{ pass?: boolean; remark?: string }>(req);

    const cinema = await prisma.cinema.findUnique({ where: { cinemaId: Number(cinemaId) } });
    if (!cinema) throw notFound("影城不存在");
    if (cinema.auditStatus !== 0) throw badRequest("该影城已处理过审核");

    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    const pass = Boolean(body.pass);

    await prisma.cinema.update({
      where: { cinemaId: cinema.cinemaId },
      data: { auditStatus: pass ? 1 : 2, status: pass ? 1 : 0 },
    });
    await prisma.sysOperationLog.create({
      data: {
        userId: payload.userId,
        userName: operator?.realName ?? operator?.username,
        module: "admin",
        action: `${pass ? "审核通过" : "驳回影城"}：${cinema.name}`,
        params: body.remark ?? "",
        ip: "",
        result: 1,
      },
    });
    return ok(null);
  });
}
