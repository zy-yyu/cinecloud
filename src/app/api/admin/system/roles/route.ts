import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/admin/system/roles */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 9);
    const roles = await prisma.sysRole.findMany({ orderBy: { roleId: "asc" } });
    return ok(roles.map((role) => ({ roleId: role.roleId, roleCode: role.roleCode, roleName: role.roleName, dataScope: role.dataScope })));
  });
}
