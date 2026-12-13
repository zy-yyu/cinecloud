import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/system/logs */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const logs = await prisma.sysOperationLog.findMany({ orderBy: { createTime: "desc" }, take: 200 });
    return ok(logs.map((log) => ({ user_name: log.userName, module: log.module, action: log.action, ip: log.ip, create_time: log.createTime })));
  });
}
