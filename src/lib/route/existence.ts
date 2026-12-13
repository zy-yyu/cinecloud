import { prisma } from "@/lib/db";

/**
 * 判断控制台里的某个资源在当前租户中是否存在。
 *
 * 只用于把不存在的链接变成真正的 404 状态码：页面里虽然调用了 notFound()，
 * 但控制台是流式渲染（PPR），响应头早已发出，状态码改不了，只能返回 200。
 *
 * 判断口径刻意「宽松」——只问「这个 id/code 在租户里有没有」，
 * 不重复页面里的权限与数据范围逻辑。最坏情况是「代理认为存在、页面仍 404（状态 200）」，
 * 不会出现「代理说没有、页面其实能打开」的误伤。
 *
 * 返回 null 表示这条路径不需要检查。
 */
/**
 * 这些是「固定子路由」，不是某一级资源的 id/code。
 * 例如 /console/system/users/import 是导入页，不能当成用户 id 去查。
 * 新增静态子路由时要同步加到这里（e2e-missing-entity 会全量扫一遍静态路由兜底）。
 */
const STATIC_CHILDREN: Record<string, string[]> = {
  "console/hall": ["mine"],
  "console/form": ["new", "import"],
  "console/workflow": ["all"],
  "console/system/users": ["new", "import"],
  "console/system/departments": ["new", "import"],
  "console/system/service-items": ["new"],
  "console/system/workflows": ["new", "import"],
};

export async function consoleResourceExists(
  pathname: string,
  tenantId: string,
): Promise<boolean | null> {
  const segments = pathname.split("/").filter(Boolean);

  if (segments[0] !== "console") return null;

  // 固定子路由不参与存在性判断
  // 三段式（/console/hall/mine）：父级是前两段，末段是 mine
  // 四段式（/console/system/users/import）：父级是前三段，末段是 import
  const parentPath = segments.slice(0, segments.length - 1).join("/");
  const leaf = segments[segments.length - 1];
  if (STATIC_CHILDREN[parentPath]?.includes(leaf)) return null;

  // /console/{section}/[id]
  if (segments.length === 3) {
    const [, section, id] = segments;
    switch (section) {
      case "workflow":
        return Boolean(
          await prisma.workflowInstance.findFirst({ where: { id, tenantId }, select: { id: true } }),
        );
      case "hall":
        return Boolean(
          await prisma.serviceItem.findFirst({ where: { code: id, tenantId }, select: { id: true } }),
        );
      case "form":
        return Boolean(
          await prisma.formDefinition.findFirst({ where: { code: id, tenantId }, select: { id: true } }),
        );
      default:
        return null;
    }
  }

  // /console/workflow/[id]/print 与 /console/form/[code]/edit
  if (segments.length === 4 && segments[1] === "workflow" && segments[3] === "print") {
    const id = segments[2];
    return Boolean(
      await prisma.workflowInstance.findFirst({ where: { id, tenantId }, select: { id: true } }),
    );
  }

  if (segments.length === 4 && segments[1] === "form" && segments[3] === "edit") {
    const code = segments[2];
    return Boolean(
      await prisma.formDefinition.findFirst({ where: { code, tenantId }, select: { id: true } }),
    );
  }

  // /console/system/{section}/[id]
  if (segments.length === 4 && segments[1] === "system") {
    const section = segments[2];
    const id = segments[3];
    switch (section) {
      case "users":
        return Boolean(await prisma.user.findFirst({ where: { id, tenantId }, select: { id: true } }));
      case "departments":
        return Boolean(
          await prisma.department.findFirst({ where: { id, tenantId }, select: { id: true } }),
        );
      case "roles":
        return Boolean(await prisma.role.findFirst({ where: { id, tenantId }, select: { id: true } }));
      case "service-items":
        return Boolean(
          await prisma.serviceItem.findFirst({ where: { id, tenantId }, select: { id: true } }),
        );
      case "workflows":
        return Boolean(
          await prisma.workflowDefinition.findFirst({ where: { id, tenantId }, select: { id: true } }),
        );
      case "dictionaries":
        return Boolean(
          await prisma.dictionary.findFirst({ where: { id, tenantId }, select: { id: true } }),
        );
      default:
        return null;
    }
  }

  return null;
}
