import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson, requireString } from "@/lib/api/http";

/** POST /api/merchant/concession/products —— 新增卖品 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const body = await readJson<{ cinemaId?: number; name?: string; category?: string; price?: number; costPrice?: number; stock?: number; warnThreshold?: number }>(req);

    const cinemaId = Number(body.cinemaId ?? payload.cinemaId ?? 0);
    if (!cinemaId) throw badRequest("缺少影城");
    assertCinema(payload, cinemaId);
    const name = requireString(body.name, "商品名称");
    const price = Number(body.price ?? 0);
    const stock = Math.trunc(Number(body.stock ?? 0));
    const warnThreshold = Math.trunc(Number(body.warnThreshold ?? 10));

    if (!Number.isFinite(price) || price <= 0 || price > 999) throw badRequest("单价需在 0–999 元之间");
    if (!Number.isFinite(stock) || stock < 0 || stock > 9999) throw badRequest("库存需在 0–9999 之间");
    if (!Number.isFinite(warnThreshold) || warnThreshold < 0 || warnThreshold > 9999) throw badRequest("阈值需在 0–9999 之间");

    const product = await prisma.concessionProduct.create({
      data: {
        cinemaId,
        name,
        category: body.category?.trim() || "小食",
        price,
        costPrice: Number(body.costPrice ?? 0) || 0,
        stock,
        warnThreshold,
        status: 1,
      },
    });

    await prisma.sysOperationLog.create({
      data: { userId: payload.userId, module: "concession", action: `新增卖品：${name}`, params: `¥${price} / 库存 ${stock}`, ip: "", result: 1 },
    });

    return ok({ productId: product.productId });
  });
}
