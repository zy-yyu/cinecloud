import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { DEFAULT_RATES, settle } from "@/lib/rules/settlement";

/** POST /api/admin/settlements/generate —— 专资 5% / 税费 6% / 院线 44% / 固定成本 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    await requirePerm(req, "admin:settlement", 9);
    const body = await readJson<{ cinemaId?: number; periodStart?: string; periodEnd?: string }>(req);
    const cinemaId = Number(body.cinemaId);
    if (!cinemaId || !body.periodStart || !body.periodEnd) throw badRequest("影城与结算周期不能为空");

    const cinema = await prisma.cinema.findUnique({ where: { cinemaId } });
    if (!cinema) throw notFound("影城不存在");

    // 结算周期按 UTC 零点写入 date 列，避免本地时区把 period_start 减一天
    const periodStartDate = new Date(`${body.periodStart}T00:00:00.000Z`);
    const periodEndDate = new Date(`${body.periodEnd}T00:00:00.000Z`);
    // 票房统计仍用本地日界窗口（业务口径不变）
    const rangeStart = new Date(`${body.periodStart}T00:00:00`);
    const rangeEnd = new Date(`${body.periodEnd}T23:59:59`);

    // 同一影城 + 同一周期只能有一张结算单：直接用请求日期字符串与 date 列比较
    const existing = (
      await prisma.settlement.findMany({ where: { cinemaId }, select: { setlId: true, periodStart: true, periodEnd: true } })
    ).find(
      (row) =>
        row.periodStart?.toISOString().slice(0, 10) === body.periodStart &&
        row.periodEnd?.toISOString().slice(0, 10) === body.periodEnd,
    );
    if (existing) {
      throw badRequest(`${cinema.name} 在 ${body.periodStart} 至 ${body.periodEnd} 已生成结算单（#${existing.setlId}），不能重复生成`);
    }

    const orders = await prisma.ticketOrder.findMany({
      where: { cinemaId, payStatus: 1, orderStatus: 2, createTime: { gte: rangeStart, lte: rangeEnd } },
      select: { payableAmount: true },
    });
    const boxOffice = orders.reduce((sum, order) => sum + Number(order.payableAmount), 0);

    const params = await prisma.sysParam.findMany();
    const param = (key: string, fallback: number) => {
      const row = params.find((item) => item.paramKey === key);
      const value = row ? Number(row.paramValue) : NaN;
      return Number.isFinite(value) ? value : fallback;
    };

    const last = await prisma.settlement.findFirst({ where: { cinemaId }, orderBy: { periodStart: "desc" } });
    const result = settle(boxOffice, {
      specialFundRate: param("special.fund.rate", DEFAULT_RATES.specialFundRate),
      taxRate: param("tax.rate", DEFAULT_RATES.taxRate),
      cinemaShareRate: param("cinema.share.rate", DEFAULT_RATES.cinemaShareRate),
      fixedCost: param("fixed.cost.default", DEFAULT_RATES.fixedCost),
    }, last ? Number(last.netAmount ?? 0) : null);

    const created = await prisma.$transaction(async (tx) => {
      const settlement = await tx.settlement.create({
        data: {
          cinemaId,
          periodStart: periodStartDate,
          periodEnd: periodEndDate,
          boxOffice: result.boxOffice,
          specialFund: result.specialFund,
          taxAmount: result.tax,
          rateShare: result.rateShare,
          fixedCost: result.fixedCost,
          netAmount: result.netAmount,
          auditStatus: 0,
          payStatus: 0,
        },
      });
      await tx.settlementItem.createMany({
        data: result.items.map((item) => ({ setlId: settlement.setlId, itemName: item.itemName, formula: item.formula, amount: item.amount })),
      });
      return settlement;
    }).catch((err: unknown) => {
      // 并发生成由 biz_settlement(cinema_id, period_start, period_end) 唯一约束兜底
      if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
        throw badRequest("该影城该周期已生成结算单，不能重复生成");
      }
      throw err;
    });

    return ok({
      setlId: created.setlId,
      boxOffice: result.boxOffice,
      specialFund: result.specialFund,
      tax: result.tax,
      rateShare: result.rateShare,
      fixedCost: result.fixedCost,
      netAmount: result.netAmount,
      reserveApplied: result.reserveApplied,
    });
  });
}
