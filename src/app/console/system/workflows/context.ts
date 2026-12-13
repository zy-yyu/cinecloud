import { prisma } from "@/lib/db";

/** 编辑器需要的数据：可选角色 + 表单字段（用于配置条件分支） */
export async function loadEditorContext(tenantId: string) {
  const [roles, forms] = await Promise.all([
    prisma.role.findMany({ where: { tenantId }, orderBy: { code: "asc" }, select: { code: true, name: true } }),
    prisma.formDefinition.findMany({ where: { tenantId }, select: { code: true, schema: true } }),
  ]);

  const fieldSet = new Set<string>();
  for (const form of forms) {
    const schema = form.schema as { fields?: { id?: string }[] } | null;
    for (const field of schema?.fields ?? []) {
      if (field.id) fieldSet.add(field.id);
    }
  }

  return { roles, fieldOptions: [...fieldSet].sort() };
}
