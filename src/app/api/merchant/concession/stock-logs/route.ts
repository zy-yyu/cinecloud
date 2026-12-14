import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { paging, queryInt } from "@/lib/api/http";

/** GET /api/merchant/concession/stock-logs?cinemaId= —— 卖品库存流水 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const productId = queryInt(req, "productId");
    const products = await prisma.concessionProduct.findMany({ where: { cinemaId } });
    const nameOf = new Map(products.map((product) => [product.productId, product.name]));
    const ids = products.map((product) => product.productId);
    const { pageNo, pageSize, skip, take } = paging(req, 20);

    const [total, list] = await Promise.all([
      prisma.stockLog.count({ where: { productId: productId ? productId : { in: ids } } }),
      prisma.stockLog.findMany({ where: { productId: productId ? productId : { in: ids } }, orderBy: { createTime: "desc" }, skip, take }),
    ]);

    return ok({
      total,
      pageNo,
      pageSize,
      list: list.map((log) => ({
        logId: log.logId,
        productName: nameOf.get(log.productId) ?? "",
        changeType: log.changeType,
        quantity: log.quantity,
        stockAfter: log.stockAfter,
        bizNo: log.bizNo,
        createTime: log.createTime,
      })),
    });
  });
}
