import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/points/logs —— 积分流水（倒序） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const logs = await prisma.pointLog.findMany({ where: { memberId: member.memberId }, orderBy: { createTime: "desc" } });
    return ok(logs.map((log) => ({ points: log.points, changeType: log.changeType, remark: log.remark, createTime: log.createTime })));
  });
}
