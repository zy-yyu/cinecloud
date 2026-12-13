import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePerm } from "@/lib/api/auth";
import { withApi, ok, badRequest, notFound } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** GET /api/admin/system/roles/{roleId}/permissions —— 角色已授权的权限 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ roleId: string }> }) {
  return withApi(async () => {
    await requirePerm(req, "admin:system", 9);
    const { roleId } = await ctx.params;

    const role = await prisma.sysRole.findUnique({ where: { roleId: Number(roleId) } });
    if (!role) throw notFound("角色不存在");

    const rows = await prisma.sysRolePermission.findMany({ where: { roleId: role.roleId } });
    return ok({ roleId: role.roleId, roleName: role.roleName, permIds: rows.map((row) => row.permId) });
  });
}

/** POST /api/admin/system/roles/{roleId}/permissions —— 覆盖式保存角色权限 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ roleId: string }> }) {
  return withApi(async () => {
    const payload = await requirePerm(req, "admin:system", 9);
    const { roleId } = await ctx.params;
    const body = await readJson<{ permIds?: number[] }>(req);
    const permIds = [...new Set((body.permIds ?? []).map(Number).filter((id) => Number.isFinite(id)))];

    const role = await prisma.sysRole.findUnique({ where: { roleId: Number(roleId) } });
    if (!role) throw notFound("角色不存在");
    if (permIds.length === 0) throw badRequest("至少保留一个权限");

    await prisma.$transaction(async (tx) => {
      await tx.sysRolePermission.deleteMany({ where: { roleId: role.roleId } });
      for (const permId of permIds) {
        await tx.sysRolePermission.create({ data: { roleId: role.roleId, permId } });
      }
      await tx.sysOperationLog.create({
        data: { userId: payload.userId, module: "system", action: `调整角色权限：${role.roleName}`, params: permIds.join(","), ip: "", result: 1 },
      });
    });

    return ok(null);
  });
}
