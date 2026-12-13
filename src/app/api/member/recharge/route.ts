import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";
import { notify } from "@/lib/messages";

/** POST /api/member/recharge —— 储值卡充值（演示环境为模拟到账） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const body = await readJson<{ amount?: number }>(req);
    const amount = Math.round(Number(body.amount ?? 0) * 100) / 100;

    if (!Number.isFinite(amount) || amount <= 0) throw badRequest("充值金额必须大于 0");
    if (amount > 5000) throw badRequest("单次充值不能超过 5000 元");

    const member = await memberOf(payload);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.member.update({ where: { memberId: member.memberId }, data: { balance: { increment: amount } } });
      await tx.balanceLog.create({
        data: { memberId: member.memberId, changeType: 1, amount, bizNo: `RC${Date.now()}`, remark: "账户充值" },
      });
      return row;
    });

    await notify(member.memberId, 2, "充值到账", `储值卡充值 ¥${amount.toFixed(2)} 已到账，当前余额 ¥${Number(updated.balance ?? 0).toFixed(2)}。`);

    return ok({ balance: Number(updated.balance ?? 0), amount });
  });
}
