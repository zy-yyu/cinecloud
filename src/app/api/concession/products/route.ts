import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/concession/products?cinemaId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    const list = await prisma.concessionProduct.findMany({ where: { cinemaId, status: 1 }, orderBy: { productId: "asc" } });
    return ok(
      list.map((product) => ({
        productId: product.productId,
        name: product.name,
        category: product.category,
        price: Number(product.price ?? 0),
        stock: product.stock,
        warnThreshold: product.warnThreshold,
        lowStock: (product.stock ?? 0) <= (product.warnThreshold ?? 0),
      })),
    );
  });
}
