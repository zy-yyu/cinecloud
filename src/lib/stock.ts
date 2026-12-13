import { prisma } from "@/lib/db";

type StockTx = {
  concessionProduct: {
    findUnique(args: { where: { productId: number } }): Promise<{ stock: number | null } | null>;
  };
  stockLog: {
    create(args: {
      data: { productId: number; changeType: number; quantity: number; stockAfter: number; bizNo: string | null };
    }): Promise<unknown>;
  };
};

/** 库存流水：1 补货 / 2 售出 / 3 退款回收 */
export async function logStock(productId: number, changeType: 1 | 2 | 3, quantity: number, bizNo: string | null, tx: StockTx = prisma) {
  const product = await tx.concessionProduct.findUnique({ where: { productId } });
  if (!product) return;
  await tx.stockLog.create({
    data: { productId, changeType, quantity, stockAfter: product.stock ?? 0, bizNo },
  });
}
