import { getSession } from "@/lib/auth/session";
import { scopedUserIds } from "@/lib/auth/scope";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/http/api";
import { csvResponse, toCsv } from "@/lib/export/csv";
import { recordAudit } from "@/lib/audit";

/** 导出用户清单（含部门与角色），供人事归档或交接使用 */
export async function GET() {
  const session = await getSession();
  if (!session) return apiError(401, "未登录");
  if (!session.permissions.includes("system")) return apiError(403, "没有系统管理权限");

  const allowed = await scopedUserIds(session);
  const users = await prisma.user.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(allowed ? { id: { in: allowed } } : {}),
    },
    orderBy: [{ createdAt: "asc" }],
    select: {
      name: true,
      email: true,
      status: true,
      lastLoginAt: true,
      createdAt: true,
      department: { select: { name: true } },
      roles: { select: { role: { select: { name: true } } } },
    },
  });

  const rows = users.map((user) => [
    user.name,
    user.email,
    user.department?.name ?? "未分配",
    user.roles.map((row) => row.role.name).join("、"),
    user.status === "ACTIVE" ? "在职" : "停用",
    user.lastLoginAt ? user.lastLoginAt.toISOString().slice(0, 19).replace("T", " ") : "",
    user.createdAt.toISOString().slice(0, 10),
  ]);

  const csv = toCsv(["姓名", "邮箱", "部门", "角色", "状态", "最后登录(UTC)", "创建日期"], rows);
  const filename = `users-${session.tenant.code}-${new Date().toISOString().slice(0, 10)}.csv`;

  // 导出属于「把数据带出租户」，必须留痕
  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "EXPORT_DATA",
    resource: "users",
    detail: { rows: users.length },
  });

  return csvResponse(filename, csv);
}
