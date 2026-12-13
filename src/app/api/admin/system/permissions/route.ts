import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/system/permissions */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const list = await prisma.sysPermission.findMany({ orderBy: { permId: "asc" } });
    return ok(list.map((perm) => ({ permId: perm.permId, permCode: perm.permCode, permName: perm.permName, module: perm.module })));
  });
}
