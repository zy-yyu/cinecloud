import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/coupons —— 仅返回未使用券 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const coupons = await prisma.coupon.findMany({
      where: { memberId: member.memberId, useStatus: 0 },
      orderBy: { effectiveTo: "asc" },
    });
    return ok(
      coupons.map((coupon) => ({
        couponId: coupon.couponId,
        couponName: coupon.couponName,
        faceValue: Number(coupon.faceValue ?? 0),
        minAmount: Number(coupon.minAmount ?? 0),
        effectiveTo: coupon.effectiveTo,
      })),
    );
  });
}
