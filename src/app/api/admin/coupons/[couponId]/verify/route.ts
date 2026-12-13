import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";

/** POST /api/admin/coupons/{couponId}/verify —— 券码核销（条件更新，防重复核销） */
export async function POST(req: NextRequest, ctx: { params: Promise<{ couponId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 9, 2);
    const { couponId } = await ctx.params;

    const coupon = await prisma.coupon.findUnique({ where: { couponId: Number(couponId) } });
    if (!coupon) throw notFound("券码不存在");
    if (coupon.useStatus === 1) throw badRequest("该券已核销，不能重复使用");

    const updated = await prisma.$executeRaw`
      UPDATE biz_coupon SET use_status = 1
       WHERE coupon_id = ${coupon.couponId} AND use_status = 0`;
    if (updated === 0) throw badRequest("该券已核销，不能重复使用");

    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    await prisma.sysOperationLog.create({
      data: {
        userId: payload.userId,
        userName: operator?.realName ?? operator?.username,
        module: "coupon",
        action: `核销券：${coupon.couponName}`,
        params: String(coupon.couponId),
        ip: "",
        result: 1,
      },
    });

    return ok(null);
  });
}
