import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { paging } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/points/logs —— 积分流水分页 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const { pageNo, pageSize, skip, take } = paging(req, 10);

    const [total, list] = await Promise.all([
      prisma.pointLog.count({ where: { memberId: member.memberId } }),
      prisma.pointLog.findMany({ where: { memberId: member.memberId }, orderBy: { createTime: "desc" }, skip, take }),
    ]);

    return ok({
      total,
      pageNo,
      pageSize,
      list: list.map((log) => ({ points: log.points, changeType: log.changeType, remark: log.remark, createTime: log.createTime })),
    });
  });
}
