import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { logStock } from "@/lib/stock";
import { memberOf } from "@/lib/api/member";
import { pickupCode } from "@/lib/rules/ticket";

/** POST /api/concession/orders —— 条件扣减库存，生成取货码 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ cinemaId?: number; items?: { productId: number; quantity: number }[] }>(req);
    const cinemaId = Number(body.cinemaId);
    const items = (body.items ?? []).filter((item) => item.productId && item.quantity > 0);
    if (!cinemaId || items.length === 0) throw badRequest("请选择影城与商品");

    const member = await memberOf(payload);

    const created = await prisma.$transaction(async (tx) => {
      let total = 0;
      const rows: { productId: number; productName: string; quantity: number; unitPrice: number }[] = [];

      for (const item of items) {
        const product = await tx.concessionProduct.findFirst({ where: { productId: Number(item.productId), cinemaId } });
        if (!product) throw badRequest("商品不存在");

        const affected = await tx.$executeRaw`
          UPDATE biz_concession_product SET stock = stock - ${item.quantity}
           WHERE product_id = ${product.productId} AND stock >= ${item.quantity}`;
        if (affected === 0) throw conflict(`${product.name} 库存不足`);

        total += Number(product.price ?? 0) * item.quantity;
        rows.push({ productId: product.productId, productName: product.name ?? "", quantity: item.quantity, unitPrice: Number(product.price ?? 0) });
      }

      const orderNo = `CF${Date.now()}`;
      const order = await tx.concessionOrder.create({
        data: {
          orderNo,
          memberId: member.memberId,
          cinemaId,
          pickupCode: pickupCode(),
          totalAmount: total,
          payStatus: 1,
          pickupStatus: 0,
        },
      });
      await tx.concessionItem.createMany({ data: rows.map((row) => ({ coId: order.coId, ...row })) });
      for (const row of rows) await logStock(row.productId, 2, -row.quantity, orderNo, tx);

      // 库存告警：低于阈值时生成补货工单
      const lowStock = await tx.concessionProduct.findMany({ where: { cinemaId, status: 1 } });
      for (const product of lowStock) {
        if ((product.stock ?? 0) <= (product.warnThreshold ?? 0)) {
          const exists = await tx.workOrder.findFirst({ where: { cinemaId, title: `补货：${product.name}`, woStatus: { in: [0, 1] } } });
          if (!exists) {
            await tx.workOrder.create({
              data: {
                cinemaId,
                orderType: 2,
                title: `补货：${product.name}`,
                areaDesc: "卖品区",
                woStatus: 0,
                planTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
                createTime: new Date(),
              },
            });
          }
        }
      }

      return { coId: order.coId, orderNo, pickupCode: order.pickupCode, totalAmount: total };
    });

    return ok(created);
  });
}

/** GET /api/concession/orders —— 我的卖品订单 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const list = await prisma.concessionOrder.findMany({
      where: { memberId: member.memberId },
      orderBy: { createTime: "desc" },
      include: { items: true },
    });
    const cinemas = await prisma.cinema.findMany({
      where: { cinemaId: { in: [...new Set(list.map((order) => order.cinemaId).filter((id): id is number => Boolean(id)))] } },
      select: { cinemaId: true, name: true, address: true, contactPhone: true },
    });
    const cinemaOf = new Map(cinemas.map((cinema) => [cinema.cinemaId, cinema]));
    return ok(
      list.map((order) => ({
        coId: order.coId,
        orderNo: order.orderNo,
        pickupCode: order.pickupCode,
        totalAmount: Number(order.totalAmount ?? 0),
        pickupStatus: order.pickupStatus,
        pickupTime: order.pickupTime,
        payStatus: order.payStatus,
        createTime: order.createTime,
        cinemaName: cinemaOf.get(order.cinemaId ?? 0)?.name ?? "",
        cinemaAddress: cinemaOf.get(order.cinemaId ?? 0)?.address ?? "",
        cinemaPhone: cinemaOf.get(order.cinemaId ?? 0)?.contactPhone ?? "",
        items: order.items.map((item) => ({ productName: item.productName, quantity: item.quantity, unitPrice: Number(item.unitPrice ?? 0) })),
      })),
    );
  });
}
