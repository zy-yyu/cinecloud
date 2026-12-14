import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { queryInt } from "@/lib/api/http";

/** GET /api/merchant/pricing?cinemaId= */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 2, 9);
    const cinemaId = queryInt(req, "cinemaId");
    if (!cinemaId) throw badRequest("cinemaId 不能为空");
    assertCinema(payload, cinemaId);

    const rules = await prisma.pricingRule.findMany({ where: { cinemaId, status: 1 }, orderBy: { priority: "asc" } });
    return ok(
      rules.map((rule) => ({
        ruleId: rule.ruleId,
        ruleName: rule.ruleName,
        ruleType: rule.ruleType,
        coefficient: Number(rule.coefficient ?? 1),
        timeRange: rule.timeRange,
        priority: rule.priority,
      })),
    );
  });
}
