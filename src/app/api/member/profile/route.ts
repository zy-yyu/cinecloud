import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";
import { LEVEL_NAMES, LEVEL_THRESHOLDS, levelIndexForSpend } from "@/lib/rules/member";

/** GET /api/member/profile —— 会员档案（含券与积分流水） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);

    const [level, coupons, pointLogs, orderCount, ticketCount, balanceLogs] = await Promise.all([
      prisma.memberLevel.findUnique({ where: { levelId: member.levelId ?? 1 } }),
      prisma.coupon.findMany({ where: { memberId: member.memberId, useStatus: 0 }, orderBy: { effectiveTo: "asc" } }),
      prisma.pointLog.findMany({ where: { memberId: member.memberId }, orderBy: { createTime: "desc" }, take: 20 }),
      prisma.ticketOrder.count({ where: { memberId: member.memberId } }),
      prisma.ticket.count({ where: { orderId: { in: (await prisma.ticketOrder.findMany({ where: { memberId: member.memberId }, select: { orderId: true } })).map((o) => o.orderId) } } }),
      prisma.balanceLog.findMany({ where: { memberId: member.memberId }, orderBy: { createTime: "desc" }, take: 20 }),
    ]);

    const spend = Number(member.totalSpend ?? 0);
    const levelIndex = levelIndexForSpend(spend);
    const nextThreshold = LEVEL_THRESHOLDS[levelIndex + 1];
    const nextLevel = nextThreshold === undefined
      ? null
      : { levelName: LEVEL_NAMES[levelIndex + 1], gap: Math.max(0, Math.round((nextThreshold - spend) * 100) / 100) };

    return ok({
      nextLevel,
      member: {
        memberId: member.memberId,
        phone: member.phone,
        nickname: member.nickname,
        points: member.points,
        balance: Number(member.balance ?? 0),
        totalSpend: Number(member.totalSpend ?? 0),
      },
      level: level ? { levelName: level.levelName, discountRate: Number(level.discountRate ?? 1), pointsRatio: Number(level.pointsRatio ?? 1), benefits: level.benefits } : null,
      coupons: coupons.map((coupon) => ({
        couponId: coupon.couponId,
        couponName: coupon.couponName,
        faceValue: Number(coupon.faceValue ?? 0),
        minAmount: Number(coupon.minAmount ?? 0),
        effectiveTo: coupon.effectiveTo,
      })),
      pointLogs: pointLogs.map((log) => ({ points: log.points, changeType: log.changeType, remark: log.remark, createTime: log.createTime })),
      balanceLogs: balanceLogs.map((log) => ({ amount: Number(log.amount ?? 0), changeType: log.changeType, remark: log.remark, createTime: log.createTime })),
      orderCount,
      ticketCount,
    });
  });
}
