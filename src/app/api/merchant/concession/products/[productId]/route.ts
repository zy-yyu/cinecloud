import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest, forbidden, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/merchant/concession/products/{productId} —— 修改价格 / 阈值 / 上下线 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ productId: string }> }) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const { productId } = await ctx.params;
    const body = await readJson<{ price?: number; warnThreshold?: number; status?: number }>(req);

    const product = await prisma.concessionProduct.findUnique({ where: { productId: Number(productId) } });
    if (!product) throw notFound("商品不存在");
    if (payload.userType !== 9 && product.cinemaId !== payload.cinemaId) throw forbidden("只能修改本影城的商品");

    const data: { price?: number; warnThreshold?: number; status?: number } = {};
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0 || price > 999) throw badRequest("单价需在 0–999 元之间");
      data.price = price;
    }
    if (body.warnThreshold !== undefined) {
      const threshold = Math.trunc(Number(body.warnThreshold));
      if (!Number.isFinite(threshold) || threshold < 0 || threshold > 9999) throw badRequest("阈值需在 0–9999 之间");
      data.warnThreshold = threshold;
    }
    if (body.status !== undefined) {
      const status = Number(body.status);
      if (status !== 0 && status !== 1) throw badRequest("状态只能是 0 或 1");
      data.status = status;
    }
    if (Object.keys(data).length === 0) throw badRequest("没有要修改的字段");

    await prisma.concessionProduct.update({ where: { productId: product.productId }, data });
    await prisma.sysOperationLog.create({
      data: { userId: payload.userId, module: "concession", action: `修改卖品：${product.name}`, params: JSON.stringify(data), ip: "", result: 1 },
    });

    return ok(null);
  });
}
