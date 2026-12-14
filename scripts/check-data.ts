// 数据一致性自检：把「数据坏了」变成可自动发现（在 pnpm db:seed 之后跑最有意义）
// 用法：pnpm exec tsx scripts/check-data.ts
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

type Check = { name: string; count: number; hint: string };

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const checks: Check[] = [];

  // 1. 已售座位必须有订单
  checks.push({
    name: "已售座位缺少订单",
    count: await prisma.screeningSeat.count({ where: { saleStatus: 2, orderId: null } }),
    hint: "sale_status=2 但 order_id 为空",
  });

  // 2. 已售座位的订单必须存在
  const seats = await prisma.screeningSeat.findMany({ where: { saleStatus: 2, orderId: { not: null } }, select: { orderId: true } });
  const orderIds = new Set((await prisma.ticketOrder.findMany({ select: { orderId: true } })).map((row) => row.orderId));
  checks.push({
    name: "已售座位指向不存在的订单",
    count: seats.filter((seat) => !orderIds.has(seat.orderId!)).length,
    hint: "order_id 在 biz_order 中查不到",
  });

  // 3. 已出票订单必须有电子票
  const paidOrders = await prisma.ticketOrder.findMany({ where: { orderStatus: 2 }, select: { orderId: true, orderNo: true } });
  const ticketOrderIds = new Set((await prisma.ticket.findMany({ select: { orderId: true } })).map((row) => row.orderId));
  checks.push({
    name: "已出票订单没有电子票",
    count: paidOrders.filter((order) => !ticketOrderIds.has(order.orderId)).length,
    hint: "order_status=2 但 biz_ticket 无记录",
  });

  // 4. 场次销量与座位状态一致
  const soldByScreening = new Map<number, number>();
  for (const seat of await prisma.screeningSeat.findMany({ where: { saleStatus: 2 }, select: { screeningId: true } })) {
    soldByScreening.set(seat.screeningId, (soldByScreening.get(seat.screeningId) ?? 0) + 1);
  }
  let soldMismatch = 0;
  for (const screening of await prisma.screening.findMany({ select: { screeningId: true, soldCount: true } })) {
    if ((screening.soldCount ?? 0) !== (soldByScreening.get(screening.screeningId) ?? 0)) soldMismatch += 1;
  }
  checks.push({ name: "场次销量与已售座位不一致", count: soldMismatch, hint: "biz_screening.sold_count ≠ 已售座位数" });

  // 5. 结算单金额符合公式
  const settlements = await prisma.settlement.findMany();
  const badSettlements = settlements.filter((row) => {
    const expected = Number(row.boxOffice ?? 0) - Number(row.specialFund ?? 0) - Number(row.taxAmount ?? 0) - Number(row.rateShare ?? 0) - Number(row.fixedCost ?? 0);
    return Math.abs(expected - Number(row.netAmount ?? 0)) > 0.01;
  });
  checks.push({ name: "结算单净额与公式不符", count: badSettlements.length, hint: "净额 ≠ 票房 − 专资 − 税费 − 院线 − 固定成本" });

  // 6. 结算单必须恰好 5 条明细
  const itemCounts = await prisma.settlementItem.groupBy({ by: ["setlId"], _count: { _all: true } });
  checks.push({ name: "结算明细不是 5 条", count: itemCounts.filter((row) => row._count._all !== 5).length, hint: "专资/税费/院线/固定成本/净额" });

  // 7. 会员积分与余额不能为负
  checks.push({
    name: "会员积分为负",
    count: await prisma.member.count({ where: { points: { lt: 0 } } }),
    hint: "biz_member.points < 0",
  });
  checks.push({
    name: "会员余额为负",
    count: await prisma.member.count({ where: { balance: { lt: 0 } } }),
    hint: "biz_member.balance < 0",
  });

  // 8. 票号与取货码唯一
  const dupTickets = await prisma.ticket.groupBy({ by: ["ticketNo"], _count: { _all: true } });
  checks.push({ name: "票号重复", count: dupTickets.filter((row) => row._count._all > 1).length, hint: "biz_ticket.ticket_no 应唯一" });

  // 9. 订单项必须挂在存在的订单上
  const itemOrderIds = new Set((await prisma.orderItem.findMany({ select: { orderId: true } })).map((row) => row.orderId));
  checks.push({
    name: "订单项指向不存在的订单",
    count: [...itemOrderIds].filter((id) => !orderIds.has(id)).length,
    hint: "biz_order_item.order_id 在 biz_order 中查不到",
  });

  // 10. 退款金额 = 订单实付 − 手续费
  const refunds = await prisma.refund.findMany();
  const orderById = new Map((await prisma.ticketOrder.findMany({ select: { orderId: true, payableAmount: true } })).map((row) => [row.orderId, row]));
  const badRefunds = refunds.filter((refund) => {
    const order = orderById.get(refund.orderId);
    if (!order) return true;
    const expected = Number(order.payableAmount ?? 0) - Number(refund.refundFee ?? 0);
    return Math.abs(expected - Number(refund.refundAmount ?? 0)) > 0.01;
  });
  checks.push({ name: "退款金额与手续费不符", count: badRefunds.length, hint: "实退 ≠ 实付 − 手续费" });

  // 11. 已退款订单必须有退票单
  const refundOrderIds = new Set(refunds.map((refund) => refund.orderId));
  const refundedOrders = await prisma.ticketOrder.findMany({ where: { orderStatus: 4 }, select: { orderId: true } });
  checks.push({
    name: "已退款订单没有退票单",
    count: refundedOrders.filter((order) => !refundOrderIds.has(order.orderId)).length,
    hint: "order_status=4 但 biz_refund 无记录",
  });

  // 12. 改签单的原订单必须是已改签状态
  const changes = await prisma.changeOrder.findMany();
  const orderStatusMap = new Map((await prisma.ticketOrder.findMany({ select: { orderId: true, orderStatus: true } })).map((row) => [row.orderId, row.orderStatus]));
  checks.push({
    name: "改签单原订单状态不是已改签",
    count: changes.filter((change) => orderStatusMap.get(change.orderId) !== 6).length,
    hint: "biz_change.order_id 对应订单应为 order_status=6",
  });

  // 13. 已闭环工单必须有完成时间
  checks.push({
    name: "已闭环工单缺少完成时间",
    count: await prisma.workOrder.count({ where: { woStatus: 4, finishTime: null } }),
    hint: "wo_status=4 但 finish_time 为空",
  });

  // 14. 核验成功的日志必须对应已核验的票
  const verifiedLogs = await prisma.gateLog.findMany({ where: { verifyResult: 1 }, select: { ticketNo: true } });
  const checkedTickets = new Set((await prisma.ticket.findMany({ where: { ticketStatus: 1 }, select: { ticketNo: true } })).map((row) => row.ticketNo));
  checks.push({
    name: "核验日志与票状态不一致",
    count: verifiedLogs.filter((log) => !checkedTickets.has(log.ticketNo ?? "")).length,
    hint: "gate_log 成功但票不是已核验",
  });

  // 15. 最新改价记录必须与场次现价一致
  const priceLogs = await prisma.priceLog.findMany({ orderBy: [{ screeningId: "asc" }, { logId: "desc" }] });
  const latestPrice = new Map<number, number>();
  for (const log of priceLogs) if (!latestPrice.has(log.screeningId)) latestPrice.set(log.screeningId, Number(log.newPrice ?? 0));
  const screenings = await prisma.screening.findMany({ select: { screeningId: true, basePrice: true } });
  checks.push({
    name: "最新改价记录与场次现价不一致",
    count: screenings.filter((row) => latestPrice.has(row.screeningId) && Math.abs((latestPrice.get(row.screeningId) ?? 0) - Number(row.basePrice ?? 0)) > 0.01).length,
    hint: "biz_price_log 最新 new_price ≠ biz_screening.base_price",
  });

  // 16. 库存流水最新结存必须与商品现库存一致
  const stockLogs = await prisma.stockLog.findMany({ orderBy: [{ productId: "asc" }, { logId: "desc" }] });
  const latestStock = new Map<number, number>();
  for (const log of stockLogs) if (!latestStock.has(log.productId)) latestStock.set(log.productId, log.stockAfter);
  const products = await prisma.concessionProduct.findMany({ select: { productId: true, stock: true } });
  checks.push({
    name: "库存流水结存与商品库存不一致",
    count: products.filter((row) => latestStock.has(row.productId) && latestStock.get(row.productId) !== (row.stock ?? 0)).length,
    hint: "biz_stock_log 最新 stock_after ≠ biz_concession_product.stock",
  });

  // 17. 已过期的卖品订单必须已退款
  checks.push({
    name: "已过期卖品订单未退款",
    count: await prisma.concessionOrder.count({ where: { pickupStatus: 2, payStatus: { not: 2 } } }),
    hint: "pickup_status=2 但 pay_status≠2",
  });

  // 18. 评价指向的订单必须存在
  const reviews = await prisma.review.findMany({ select: { reviewId: true, orderNo: true, memberId: true } });
  const orderNoSet = new Set((await prisma.ticketOrder.findMany({ select: { orderNo: true } })).map((row) => row.orderNo));
  checks.push({
    name: "评价指向不存在的订单",
    count: reviews.filter((row) => !row.orderNo || !orderNoSet.has(row.orderNo)).length,
    hint: "biz_review.order_no 在 biz_ticket_order 中查不到",
  });

  // 19. 同一订单不能有多条评价
  const reviewGroups = new Map<string, number>();
  for (const row of reviews) {
    const key = `${row.orderNo ?? ""}/${row.memberId ?? 0}`;
    reviewGroups.set(key, (reviewGroups.get(key) ?? 0) + 1);
  }
  checks.push({
    name: "同一订单存在多条评价",
    count: [...reviewGroups.values()].filter((count) => count > 1).length,
    hint: "biz_review(order_no, member_id) 出现重复",
  });

  // 20. 评价对应的订单必须有已核验的票
  const verifiedOrderIds = new Set(
    (await prisma.ticket.findMany({ where: { ticketStatus: 1 }, select: { orderId: true }, distinct: ["orderId"] })).map((row) => row.orderId),
  );
  const orderIdOfNo = new Map((await prisma.ticketOrder.findMany({ select: { orderId: true, orderNo: true } })).map((row) => [row.orderNo, row.orderId]));
  checks.push({
    name: "评价所在订单没有已核验的票",
    count: reviews.filter((row) => {
      const orderId = row.orderNo ? orderIdOfNo.get(row.orderNo) : undefined;
      return orderId === undefined || !verifiedOrderIds.has(orderId);
    }).length,
    hint: "biz_review 对应订单没有 ticket_status=1 的票",
  });

  let failed = 0;
  for (const check of checks) {
    if (check.count === 0) {
      console.log(`  ✓ ${check.name}`);
    } else {
      failed += 1;
      console.log(`  ✗ ${check.name} — ${check.count} 条（${check.hint}）`);
    }
  }

  await prisma.$disconnect();
  console.log(failed === 0 ? "\n数据一致性检查通过" : `\n${failed} 项数据不一致`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
