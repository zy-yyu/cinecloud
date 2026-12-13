import { prisma } from "@/lib/db";
import { CONFIG_BUNDLE_VERSION, type ConfigBundle } from "./bundle";

/** 从数据库组装配置包（不含用户与业务数据） */
export async function buildConfigBundle(tenantId: string): Promise<ConfigBundle> {
  const [tenant, departments, roles, forms, workflows, serviceItems] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { code: true, name: true } }),
    prisma.department.findMany({
      where: { tenantId },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
      select: { code: true, name: true, sort: true, parent: { select: { code: true } } },
    }),
    prisma.role.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: {
        code: true,
        name: true,
        description: true,
        dataScope: true,
        permissions: { select: { permission: { select: { code: true } } } },
      },
    }),
    prisma.formDefinition.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: { code: true, name: true, description: true, schema: true },
    }),
    prisma.workflowDefinition.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: { code: true, name: true, description: true, status: true, schema: true },
    }),
    prisma.serviceItem.findMany({
      where: { tenantId },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
      select: {
        code: true,
        name: true,
        description: true,
        category: true,
        formCode: true,
        workflowCode: true,
        sort: true,
        status: true,
      },
    }),
  ]);

  return {
    version: CONFIG_BUNDLE_VERSION,
    exportedAt: new Date().toISOString(),
    tenant: { code: tenant.code, name: tenant.name },
    departments: departments.map((item) => ({
      code: item.code,
      name: item.name,
      parentCode: item.parent?.code ?? null,
      sort: item.sort,
    })),
    roles: roles.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description,
      dataScope: item.dataScope,
      permissions: item.permissions.map((row) => row.permission.code),
    })),
    forms: forms.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description,
      schema: item.schema,
    })),
    workflows: workflows.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description,
      status: item.status,
      schema: item.schema,
    })),
    serviceItems: serviceItems.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description,
      category: item.category,
      formCode: item.formCode,
      workflowCode: item.workflowCode,
      sort: item.sort,
      status: item.status,
    })),
  };
}
