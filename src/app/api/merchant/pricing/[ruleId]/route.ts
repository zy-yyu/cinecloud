import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assertCinema, requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/merchant/pricing/{ruleId} —— 调整系数，必须大于 0 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ ruleId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "merchant:schedule", 2, 9);
    const { ruleId } = await ctx.params;
    const body = await readJson<{ coefficient?: number }>(req);
    const coefficient = Number(body.coefficient);

    if (!Number.isFinite(coefficient) || coefficient <= 0) throw badRequest("系数必须大于 0");

    const rule = await prisma.pricingRule.findUnique({ where: { ruleId: Number(ruleId) } });
    if (!rule) throw notFound("定价规则不存在");
    assertCinema(payload, Number(rule.cinemaId ?? 0));

    await prisma.pricingRule.update({ where: { ruleId: rule.ruleId }, data: { coefficient } });
    return ok(null);
  });
}
