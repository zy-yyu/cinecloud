import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { ApiError, badRequest, fail } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** 转义 CSV 字段：逗号、引号、换行都要包起来 */
function cell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const STATUS: Record<number, string> = { 0: "待支付", 2: "已出票", 4: "已退款", 5: "已关闭", 6: "已改签" };

/** GET /api/admin/export?type=orders|settlements&days=7 —— 导出 CSV（带 BOM，Excel 直接打开） */
export async function GET(req: NextRequest) {
  try {
    await requireRole(req, 9);
    const type = req.nextUrl.searchParams.get("type") ?? "orders";
    const days = Math.min(365, Math.max(1, queryInt(req, "days") ?? 7));
    const since = new Date();
    since.setDate(since.getDate() - days + 1);
    since.setHours(0, 0, 0, 0);

    let header: string[];
    let rows: string[][];
    let filename: string;

    if (type === "orders") {
      const orders = await prisma.ticketOrder.findMany({
        where: { createTime: { gte: since } },
        orderBy: { createTime: "desc" },
        include: { screening: { include: { film: true, hall: true } }, member: true },
      });
      header = ["订单号", "影片", "影厅", "会员", "票数", "实付(元)", "支付渠道", "状态", "下单时间"];
      rows = orders.map((order) => [
        order.orderNo,
        order.screening?.film.title ?? "",
        order.screening?.hall.hallName ?? "",
        order.member?.nickname ?? "",
        String(order.ticketCount ?? 0),
        Number(order.payableAmount ?? 0).toFixed(2),
        order.payChannel ?? "",
        STATUS[order.orderStatus ?? 0] ?? String(order.orderStatus),
        order.createTime?.toISOString().slice(0, 19).replace("T", " ") ?? "",
      ]);
      filename = `订单_${days}天.csv`;
    } else if (type === "settlements") {
      const settlements = await prisma.settlement.findMany({ orderBy: { setlId: "desc" } });
      const cinemas = await prisma.cinema.findMany();
      const nameOf = new Map(cinemas.map((cinema) => [cinema.cinemaId, cinema.name]));
      header = ["编号", "影城", "周期开始", "周期结束", "票房", "专资", "税费", "院线分账", "固定成本", "净额", "复核状态"];
      rows = settlements.map((item) => [
        String(item.setlId),
        nameOf.get(item.cinemaId ?? 0) ?? "",
        item.periodStart?.toISOString().slice(0, 10) ?? "",
        item.periodEnd?.toISOString().slice(0, 10) ?? "",
        Number(item.boxOffice ?? 0).toFixed(2),
        Number(item.specialFund ?? 0).toFixed(2),
        Number(item.taxAmount ?? 0).toFixed(2),
        Number(item.rateShare ?? 0).toFixed(2),
        Number(item.fixedCost ?? 0).toFixed(2),
        Number(item.netAmount ?? 0).toFixed(2),
        item.auditStatus === 1 ? "已复核" : "待复核",
      ]);
      filename = "分账结算.csv";
    } else {
      throw badRequest("不支持的导出类型");
    }

    const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return fail(error.code, error.message);
    console.error("[export]", error);
    return fail(500, "导出失败");
  }
}
