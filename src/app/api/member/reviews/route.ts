import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { isValidScore, normalizeContent, REVIEW_CONTENT_MAX } from "@/lib/rules/review";

/** POST /api/member/reviews —— 已核验订单提交评价（同一订单只能评一次） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const body = await readJson<{ orderNo?: string; filmScore?: number; serviceScore?: number; content?: string }>(req);

    const orderNo = String(body.orderNo ?? "").trim();
    if (!orderNo) throw badRequest("订单号不能为空");
    if (!isValidScore(body.filmScore)) throw badRequest("评分范围为 1 到 5");
    if (body.serviceScore !== undefined && body.serviceScore !== null && !isValidScore(body.serviceScore)) {
      throw badRequest("服务评分范围为 1 到 5");
    }
    const content = normalizeContent(body.content);
    if (content && content.length > REVIEW_CONTENT_MAX) throw badRequest(`评价内容不超过 ${REVIEW_CONTENT_MAX} 字`);

    // 必须按订单号 + 当前会员查，避免给别人刷差评；查不到统一 404，不泄露订单存在性
    const order = await prisma.ticketOrder.findFirst({
      where: { orderNo, memberId: member.memberId },
      include: { screening: true },
    });
    if (!order) throw notFound("订单不存在");
    if (order.orderStatus !== 2) throw badRequest("订单当前状态不能评价");

    const verified = await prisma.ticket.count({ where: { orderId: order.orderId, ticketStatus: 1 } });
    if (verified === 0) throw badRequest("观影完成后才能评价");

    const existing = await prisma.review.findFirst({ where: { orderNo, memberId: member.memberId } });
    if (existing) throw badRequest("该订单已评价");

    try {
      const review = await prisma.review.create({
        data: {
          memberId: member.memberId,
          orderNo,
          filmId: order.screening?.filmId ?? null,
          filmScore: body.filmScore,
          serviceScore: body.serviceScore ?? null,
          content,
          auditStatus: 1,
        },
      });
      return ok({ reviewId: review.reviewId, auditStatus: review.auditStatus });
    } catch (err) {
      // 并发重复提交由唯一约束兜底，统一按业务错误返回
      if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
        throw badRequest("该订单已评价");
      }
      throw err;
    }
  });
}
