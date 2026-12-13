import { apiError } from "@/lib/http/api";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

/**
 * 导出流程定义为 JSON。
 * 只导出配置本身（不含实例数据），方便在环境之间搬运或作为模板复用。
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return apiError(401, "未登录");
  if (!session.permissions.includes("system")) {
    return apiError(403, "没有系统管理权限");
  }

  const { id } = await params;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, tenantId: session.tenant.id },
  });

  if (!definition) return apiError(404, "流程不存在");

  const payload = {
    code: definition.code,
    name: definition.name,
    description: definition.description ?? "",
    status: definition.status,
    version: definition.version,
    schema: definition.schema,
    exportedAt: new Date().toISOString(),
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="workflow-${definition.code}.json"`,
    },
  });
}
