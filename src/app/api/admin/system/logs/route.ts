import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";
import { paging } from "@/lib/api/http";

/** GET /api/admin/system/logs?pageNo=&pageSize=&module=&keyword= —— 操作日志分页 */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requirePerm(req, "admin:system", 9);
    const { pageNo, pageSize, skip, take } = paging(req, 20);
    const moduleName = req.nextUrl.searchParams.get("module")?.trim();
    const keyword = req.nextUrl.searchParams.get("keyword")?.trim();

    const where = {
      ...(moduleName ? { module: moduleName } : {}),
      ...(keyword ? { OR: [{ action: { contains: keyword } }, { userName: { contains: keyword } }] } : {}),
    };

    const [total, list] = await Promise.all([
      prisma.sysOperationLog.count({ where }),
      prisma.sysOperationLog.findMany({ where, orderBy: { createTime: "desc" }, skip, take }),
    ]);

    return ok({
      total,
      pageNo,
      pageSize,
      list: list.map((log) => ({
        user_name: log.userName,
        module: log.module,
        action: log.action,
        ip: log.ip,
        create_time: log.createTime,
      })),
    });
  });
}
