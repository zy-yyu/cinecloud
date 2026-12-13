import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { SessionUser } from "./session";
import { collectSubtree } from "@/lib/tree";

export type ScopeLevel = "SELF" | "DEPARTMENT" | "DEPARTMENT_AND_CHILDREN" | "ALL";

const RANK: Record<ScopeLevel, number> = {
  SELF: 0,
  DEPARTMENT: 1,
  DEPARTMENT_AND_CHILDREN: 2,
  ALL: 3,
};

export const SCOPE_LABEL: Record<ScopeLevel, string> = {
  SELF: "仅本人",
  DEPARTMENT: "本部门",
  DEPARTMENT_AND_CHILDREN: "本部门及下级",
  ALL: "全部",
};

/** 一个用户可能有多个角色，取其中最大的数据范围 */
export function resolveScopeLevel(roles: { dataScope: string }[]): ScopeLevel {
  let level: ScopeLevel = "SELF";
  for (const role of roles) {
    const candidate = role.dataScope as ScopeLevel;
    if (!(candidate in RANK)) continue;
    if (RANK[candidate] > RANK[level]) level = candidate;
  }
  return level;
}

/** 取部门及其全部下级部门的 id 集合 */
export async function getDepartmentSubtreeIds(
  tenantId: string,
  rootId: string | null,
): Promise<string[]> {
  if (!rootId) return [];

  const all = await prisma.department.findMany({
    where: { tenantId },
    select: { id: true, parentId: true },
  });

  return collectSubtree(
    all.map((row) => ({ id: row.id, parentId: row.parentId })),
    rootId,
  );
}

/**
 * 按数据范围生成流程实例的查询条件。
 * 没有部门信息时退化为"仅本人"，避免因数据缺失而扩大可见范围。
 */
export async function instanceScopeWhere(session: SessionUser): Promise<Prisma.WorkflowInstanceWhereInput> {
  const level = resolveScopeLevel(session.roles);
  const tenantId = session.tenant.id;

  if (level === "ALL") return { tenantId };

  if (level === "SELF" || !session.user.departmentId) {
    return { tenantId, initiatorId: session.user.id };
  }

  const departmentIds =
    level === "DEPARTMENT"
      ? [session.user.departmentId]
      : await getDepartmentSubtreeIds(tenantId, session.user.departmentId);

  return {
    tenantId,
    initiator: { departmentId: { in: departmentIds } },
  };
}

/**
 * 当前会话可见的用户 id 集合，用于按"数据归属人"过滤的通用场景
 * （附件上传者、审计操作人、用户列表等）。
 *
 * 返回 null 表示不限制（全部范围）。
 * 没有部门信息时退化为"仅本人"，与流程实例的规则保持一致。
 */
export async function scopedUserIds(session: SessionUser): Promise<string[] | null> {
  const level = resolveScopeLevel(session.roles);
  if (level === "ALL") return null;

  if (level === "SELF" || !session.user.departmentId) return [session.user.id];

  const departmentIds =
    level === "DEPARTMENT"
      ? [session.user.departmentId]
      : await getDepartmentSubtreeIds(session.tenant.id, session.user.departmentId);

  const users = await prisma.user.findMany({
    where: { tenantId: session.tenant.id, departmentId: { in: departmentIds } },
    select: { id: true },
  });

  return users.map((user) => user.id);
}

/** 判断某个用户是否落在当前会话的数据范围内 */
export async function canSeeUser(session: SessionUser, targetUserId: string): Promise<boolean> {
  const ids = await scopedUserIds(session);
  return ids === null || ids.includes(targetUserId);
}

/** 给界面用的一句话描述当前生效范围 */
export function describeScope(session: SessionUser): string {
  const level = resolveScopeLevel(session.roles);
  if (level === "SELF") return SCOPE_LABEL.SELF;
  if (level === "ALL") return SCOPE_LABEL.ALL;
  return session.user.departmentId ? SCOPE_LABEL[level] : `${SCOPE_LABEL[level]}（未分配部门，按本人处理）`;
}
