import { prisma } from "@/lib/db";

/** 事项表单需要的选项：可用表单、可用流程、已有分类。新建页与编辑页共用 */
export async function loadServiceItemOptions(tenantId: string) {
  const [forms, workflows, existing] = await Promise.all([
    prisma.formDefinition.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: { code: true, name: true, status: true },
    }),
    prisma.workflowDefinition.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: { code: true, name: true, status: true },
    }),
    prisma.serviceItem.findMany({ where: { tenantId }, select: { category: true } }),
  ]);

  const categories = [...new Set(existing.map((item) => item.category).filter(Boolean))] as string[];
  return { forms, workflows, categories };
}
