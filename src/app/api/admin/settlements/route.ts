import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { paging, queryInt } from "@/lib/api/http";

/** GET /api/admin/settlements?cinemaId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const cinemaId = queryInt(req, "cinemaId");
    const { pageNo, pageSize, skip, take } = paging(req, 20);
    const where = cinemaId ? { cinemaId } : {};
    const [total, list] = await Promise.all([
      prisma.settlement.count({ where }),
      prisma.settlement.findMany({ where, orderBy: [{ periodStart: "desc" }, { setlId: "desc" }], skip, take }),
    ]);
    const cinemas = await prisma.cinema.findMany();
    const nameOf = new Map(cinemas.map((cinema) => [cinema.cinemaId, cinema.name]));

    return ok({
      total,
      pageNo,
      pageSize,
      list: list.map((item) => ({
        setlId: item.setlId,
        cinema_name: nameOf.get(item.cinemaId ?? 0) ?? "",
        period_start: item.periodStart,
        period_end: item.periodEnd,
        box_office: Number(item.boxOffice ?? 0),
        special_fund: Number(item.specialFund ?? 0),
        tax_amount: Number(item.taxAmount ?? 0),
        rate_share: Number(item.rateShare ?? 0),
        fixed_cost: Number(item.fixedCost ?? 0),
        net_amount: Number(item.netAmount ?? 0),
        pay_status: item.payStatus,
        audit_status: item.auditStatus,
      })),
    });
  });
}
