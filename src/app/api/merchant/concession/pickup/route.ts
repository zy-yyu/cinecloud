import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

const PICKUP_VALID_MS = 24 * 60 * 60 * 1000;

/** POST /api/merchant/concession/pickup —— 凭 6 位取货码核销卖品订单 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const body = await readJson<{ code?: string }>(req);
    const code = String(body.code ?? "").trim();

    if (!/^\d{6}$/.test(code)) throw badRequest("取货码是 6 位数字");

    const order = await prisma.concessionOrder.findFirst({
      where: { pickupCode: code, payStatus: 1 },
      include: { items: true },
    });
    if (!order) throw notFound("没有对应的卖品订单");
    if (payload.userType !== 9 && order.cinemaId !== payload.cinemaId) throw badRequest("该订单不属于本影城");
    if (order.pickupStatus === 1) throw badRequest("该取货码已核销，不能重复取货");
    if (order.createTime && Date.now() - order.createTime.getTime() > PICKUP_VALID_MS) throw badRequest("取货码已超过 24 小时有效期");

    const updated = await prisma.$executeRaw`
      UPDATE biz_concession_order SET pickup_status = 1, pickup_time = NOW()
       WHERE co_id = ${order.coId} AND pickup_status = 0`;
    if (updated === 0) throw badRequest("该取货码已核销，不能重复取货");

    await prisma.sysOperationLog.create({
      data: {
        userId: payload.userId,
        module: "concession",
        action: `卖品取货：${order.orderNo}`,
        params: code,
        ip: "",
        result: 1,
      },
    });

    return ok({
      orderNo: order.orderNo,
      items: order.items.map((item) => ({ productName: item.productName, quantity: item.quantity })),
      totalAmount: Number(order.totalAmount ?? 0),
    });
  });
}
