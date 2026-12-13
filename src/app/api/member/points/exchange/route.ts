import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { exchangeValue } from "@/lib/rules/pricing";

/** POST /api/member/points/exchange —— 100 积分抵 1 元，单次上限 20 元 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ points?: number }>(req);
    const member = await memberOf(payload);

    const requested = Math.trunc(Number(body.points ?? 0));
    if (!Number.isFinite(requested) || requested <= 0) throw badRequest("兑换积分必须大于 0");
    if (requested % 100 !== 0) throw badRequest("积分需按 100 的整数倍兑换");

    const { points, faceValue } = exchangeValue(requested);
    if (points > (member.points ?? 0)) throw badRequest("积分不足");

    const code = `EX${Date.now()}`;
    await prisma.$transaction(async (tx) => {
      const deducted = await tx.$executeRaw`
        UPDATE biz_member SET points = points - ${points}
         WHERE member_id = ${member.memberId} AND points >= ${points}`;
      if (deducted === 0) throw conflict("积分不足");

      await tx.pointLog.create({
        data: { memberId: member.memberId, changeType: 2, points: -points, bizNo: code, remark: "积分兑换影票券" },
      });
      await tx.coupon.create({
        data: {
          memberId: member.memberId,
          couponName: `积分兑换 ${faceValue.toFixed(2)} 元券`,
          faceValue,
          minAmount: 0,
          channelCode: "POINTS",
          effectiveFrom: new Date(),
          effectiveTo: new Date(Date.now() + 30 * 24 * 3600 * 1000),
          useStatus: 0,
        },
      });
    });

    return ok({ points, faceValue, couponCode: code });
  });
}
