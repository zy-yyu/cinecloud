import { getSession } from "@/lib/auth/session";
import { buildConfigBundle } from "@/lib/config/export";
import { apiError } from "@/lib/http/api";

/** 导出当前租户的配置包（组织 + 权限 + 表单 + 流程 + 事项） */
export async function GET() {
  const session = await getSession();
  if (!session) return apiError(401, "未登录");
  if (!session.permissions.includes("system")) return apiError(403, "没有系统管理权限");

  const bundle = await buildConfigBundle(session.tenant.id);
  const filename = `config-${bundle.tenant.code}-${new Date().toISOString().slice(0, 10)}.json`;

  return new Response(JSON.stringify(bundle, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
