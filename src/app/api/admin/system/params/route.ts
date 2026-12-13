import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm, requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson, requireString } from "@/lib/api/http";

/** GET /api/admin/system/params */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const params = await prisma.sysParam.findMany({ orderBy: { paramKey: "asc" } });
    return ok(params.map((item) => ({ paramKey: item.paramKey, paramValue: item.paramValue, remark: item.remark })));
  });
}

/** POST /api/admin/system/params —— 改动即时生效并留痕 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requirePerm(req, "admin:system", 9);
    const body = await readJson<{ paramKey?: string; paramValue?: string }>(req);
    const operator = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    const paramKey = requireString(body.paramKey, "参数名");
    const paramValue = String(body.paramValue ?? "");

    const exists = await prisma.sysParam.findFirst({ where: { paramKey } });
    if (!exists) throw badRequest("参数不存在");

    await prisma.sysParam.update({ where: { paramId: exists.paramId }, data: { paramValue } });
    await prisma.sysOperationLog.create({
      data: { userId: payload.userId, userName: operator?.realName ?? operator?.username, module: "system", action: `修改参数 ${paramKey}`, params: paramValue, ip: "", result: 1 },
    });
    return ok(null);
  });
}
