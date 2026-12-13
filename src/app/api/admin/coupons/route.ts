import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/coupons —— 券码核销情况 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const coupons = await prisma.coupon.findMany({ orderBy: { couponId: "desc" }, take: 200 });
    const members = await prisma.member.findMany();
    const nameOf = new Map(members.map((member) => [member.memberId, member.nickname]));

    return ok(
      coupons.map((coupon) => ({
        coupon_id: coupon.couponId,
        coupon_name: coupon.couponName,
        nickname: nameOf.get(coupon.memberId ?? 0) ?? "",
        use_status: coupon.useStatus,
      })),
    );
  });
}
