import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { logStock } from "@/lib/stock";

/** POST /api/merchant/concession/products/{productId}/restock —— 补货；库存回到阈值以上自动闭环补货工单 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ productId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const { productId } = await ctx.params;
    const body = await readJson<{ quantity?: number }>(req);
    const quantity = Math.trunc(Number(body.quantity ?? 0));

    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 999) throw badRequest("补货数量需在 1–999 之间");

    const product = await prisma.concessionProduct.findUnique({ where: { productId: Number(productId) } });
    if (!product) throw notFound("商品不存在");
    if (payload.userType !== 9 && product.cinemaId !== payload.cinemaId) throw forbidden("只能补本影城的商品");

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.concessionProduct.update({
        where: { productId: product.productId },
        data: { stock: { increment: quantity } },
      });

      // 库存回到阈值以上，把待处理的补货工单闭环
      if ((row.stock ?? 0) > (row.warnThreshold ?? 0)) {
        await tx.workOrder.updateMany({
          where: { cinemaId: row.cinemaId ?? 0, title: `补货：${row.name}`, woStatus: { in: [0, 1] } },
          data: { woStatus: 4, finishTime: new Date() },
        });
      }

      const operator = await tx.sysUser.findUnique({ where: { userId: payload.userId } });
      await tx.sysOperationLog.create({
        data: {
          userId: payload.userId,
          userName: operator?.realName ?? operator?.username,
          module: "concession",
          action: `补货：${row.name} +${quantity}`,
          params: `库存 ${product.stock} → ${row.stock}`,
          ip: "",
          result: 1,
        },
      });

      await logStock(row.productId, 1, quantity, null, tx);

      return row;
    });

    return ok({ productId: updated.productId, stock: updated.stock, warnThreshold: updated.warnThreshold });
  });
}
