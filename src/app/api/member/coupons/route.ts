import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/coupons —— 券包：可用 / 已用 / 已过期 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const coupons = await prisma.coupon.findMany({
      where: { memberId: member.memberId },
      orderBy: [{ effectiveTo: "asc" }],
      take: 100,
    });
    const now = new Date();

    const rank = (status: string) => (status === "usable" ? 0 : status === "used" ? 1 : 2);

    return ok(
      coupons
        .map((coupon) => ({
        couponId: coupon.couponId,
        couponName: coupon.couponName,
        faceValue: Number(coupon.faceValue ?? 0),
        minAmount: Number(coupon.minAmount ?? 0),
        effectiveTo: coupon.effectiveTo,
        status: coupon.useStatus === 1 ? "used" : coupon.effectiveTo && coupon.effectiveTo < now ? "expired" : "usable",
      }))
        .sort((a, b) => rank(a.status) - rank(b.status) || String(a.effectiveTo).localeCompare(String(b.effectiveTo))),
    );
  });
}
