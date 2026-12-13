"use server";

import { requireSystemAdmin } from "@/lib/auth/guards";
import { hash } from "bcryptjs";
import { scopedUserIds } from "@/lib/auth/scope";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { userInputSchema, validatePassword } from "@/lib/user/schema";
import { generatePassword, parseUserImport } from "@/lib/user/import";
import { checkPasswordStrength } from "@/lib/auth/password";
import { recordAudit } from "@/lib/audit";

export type UserResult = { ok: true } | { ok: false; error: string };

/**
 * 批量启用 / 停用账号。
 * 停用会立即撤销该用户的全部会话；自己的账号不允许批量操作，避免把自己锁在外面。
 */
export async function bulkSetUserStatusAction(formData: FormData): Promise<void> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return;

  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const status = String(formData.get("status") ?? "");
  if (ids.length === 0) return;
  if (status !== "ACTIVE" && status !== "DISABLED") return;

  const tenantId = guard.session.tenant.id;
  const allowed = await scopedUserIds(guard.session);

  const targets = await prisma.user.findMany({
    where: {
      id: { in: ids },
      tenantId,
      ...(allowed ? { id: { in: allowed } } : {}),
      NOT: { id: guard.session.user.id },
    },
    select: { id: true, email: true },
  });

  if (targets.length === 0) return;

  await prisma.$transaction([
    prisma.user.updateMany({
      where: { id: { in: targets.map((user) => user.id) } },
      data: { status },
    }),
    ...(status === "DISABLED"
      ? [
          prisma.session.updateMany({
            where: { userId: { in: targets.map((user) => user.id) }, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]
      : []),
  ]);

  for (const user of targets) {
    await recordAudit({
      tenantId,
      userId: guard.session.user.id,
      action: "USER_TOGGLE",
      resource: "user",
      resourceId: user.email,
      detail: { status, bulk: true },
    });
  }

  revalidatePath("/console/system/users");
}

async function resolveRoleIds(tenantId: string, roleCodes: string[]): Promise<string[]> {
  const roles = await prisma.role.findMany({
    where: { tenantId, code: { in: roleCodes } },
    select: { id: true, code: true },
  });
  if (roles.length !== roleCodes.length) {
    const found = new Set(roles.map((role) => role.code));
    const missing = roleCodes.filter((code) => !found.has(code));
    throw new Error(`角色不存在：${missing.join("、")}`);
  }
  return roles.map((role) => role.id);
}

/** 新建（id 为空）或编辑用户 */
export async function saveUserAction(input: unknown, id?: string): Promise<UserResult> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return { ok: false, error: guard.error };

  const parsed = userInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "参数不合法" };
  }
  const data = parsed.data;
  const tenantId = guard.session.tenant.id;

  const passwordError = validatePassword(data.password, !id);
  if (passwordError) return { ok: false, error: passwordError };

  let roleIds: string[];
  try {
    roleIds = await resolveRoleIds(tenantId, data.roleCodes);
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }

  if (id) {
    const existing = await prisma.user.findFirst({ where: { id, tenantId } });
    if (!existing) return { ok: false, error: "用户不存在" };

    const conflict = await prisma.user.findFirst({
      where: { tenantId, email: data.email, id: { not: id } },
      select: { id: true },
    });
    if (conflict) return { ok: false, error: "该邮箱已被其他账号使用" };

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone || null,
          departmentId: data.departmentId || null,
          status: data.status,
          ...(data.password ? { passwordHash: await hash(data.password, 10) } : {}),
        },
      });
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: id, roleId })) });

      // 改密码或停用后，强制旧会话失效
      if (data.password || data.status === "DISABLED") {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });
  } else {
    const existing = await prisma.user.findFirst({
      where: { tenantId, email: data.email },
      select: { id: true },
    });
    if (existing) return { ok: false, error: "该邮箱已存在" };

    const passwordHash = await hash(data.password as string, 10);

    await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          tenantId,
          name: data.name,
          email: data.email,
          phone: data.phone || null,
          departmentId: data.departmentId || null,
          status: data.status,
          passwordHash,
        },
      });
      await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: created.id, roleId })) });
    });
  }

  await recordAudit({
    tenantId,
    userId: guard.session.user.id,
    action: id ? "USER_UPDATE" : "USER_CREATE",
    resource: "user",
    resourceId: data.email,
    detail: { name: data.name, roleCodes: data.roleCodes, status: data.status },
  });

  revalidatePath("/console/system/users");
  return { ok: true };
}

export type UserImportSummary = {
  ok: boolean;
  error?: string;
  created: { email: string; name: string; password?: string }[];
  skipped: { email: string; reason: string }[];
  failed: { line: number; email: string; message: string }[];
};

/**
 * 批量导入用户。
 * 初始密码：行内提供则用它（会校验强度），否则生成随机密码并在结果里明文返回一次。
 */
export async function importUsersAction(text: string): Promise<UserImportSummary> {
  const guard = await requireSystemAdmin();
  const empty = { created: [], skipped: [], failed: [] };
  if (!guard.session) return { ok: false, error: guard.error, ...empty };

  const tenantId = guard.session.tenant.id;
  const parsed = parseUserImport(text);
  if (parsed.rows.length === 0 && parsed.issues.length === 0) {
    return { ok: false, error: "没有解析到任何用户", ...empty };
  }

  const [roles, departments, existingUsers] = await Promise.all([
    prisma.role.findMany({ where: { tenantId }, select: { id: true, code: true } }),
    prisma.department.findMany({ where: { tenantId }, select: { id: true, code: true } }),
    prisma.user.findMany({ where: { tenantId }, select: { email: true } }),
  ]);

  const roleByCode = new Map(roles.map((role) => [role.code, role.id]));
  const deptByCode = new Map(departments.map((dept) => [dept.code, dept.id]));
  const existingEmails = new Set(existingUsers.map((user) => user.email));

  const skipped = parsed.rows
    .filter((row) => existingEmails.has(row.email))
    .map((row) => ({ email: row.email, reason: "该邮箱已存在" }));

  const failed: UserImportSummary["failed"] = [...parsed.issues];
  const created: UserImportSummary["created"] = [];

  for (const row of parsed.rows) {
    if (existingEmails.has(row.email)) continue;

    const missingRoles = row.roleCodes.filter((code) => !roleByCode.has(code));
    if (missingRoles.length > 0) {
      failed.push({ line: row.line, email: row.email, message: `角色不存在：${missingRoles.join("、")}` });
      continue;
    }

    if (row.departmentCode && !deptByCode.has(row.departmentCode)) {
      failed.push({ line: row.line, email: row.email, message: `部门编码 ${row.departmentCode} 不存在` });
      continue;
    }

    let password = row.password;
    let generated = false;
    if (password) {
      const strength = checkPasswordStrength(password, row.email);
      if (strength) {
        failed.push({ line: row.line, email: row.email, message: strength });
        continue;
      }
    } else {
      password = generatePassword();
      generated = true;
    }

    try {
      const passwordHash = await hash(password, 10);
      const userId = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            tenantId,
            name: row.name,
            email: row.email,
            departmentId: row.departmentCode ? deptByCode.get(row.departmentCode) : null,
            status: "ACTIVE",
            passwordHash,
          },
        });
        await tx.userRole.createMany({
          data: row.roleCodes.map((code) => ({ userId: user.id, roleId: roleByCode.get(code) as string })),
        });
        return user.id;
      });

      created.push({
        email: row.email,
        name: row.name,
        ...(generated ? { password } : {}),
      });
      existingEmails.add(row.email);
      void userId;
    } catch (error) {
      failed.push({ line: row.line, email: row.email, message: (error as Error).message.slice(0, 80) });
    }
  }

  await recordAudit({
    tenantId,
    userId: guard.session.user.id,
    action: "USER_CREATE",
    resource: "user",
    resourceId: "batch-import",
    detail: { created: created.length, skipped: skipped.length, failed: failed.length },
  });

  revalidatePath("/console/system/users");
  return { ok: true, created, skipped, failed };
}

/** 启用或停用账号；停用会立即撤销该用户的全部会话 */
export async function toggleUserStatusAction(id: string): Promise<UserResult> {
  const guard = await requireSystemAdmin();
  if (!guard.session) return { ok: false, error: guard.error };

  const user = await prisma.user.findFirst({
    where: { id, tenantId: guard.session.tenant.id },
    select: { id: true, status: true },
  });
  if (!user) return { ok: false, error: "用户不存在" };

  const next = user.status === "ACTIVE" ? "DISABLED" : "ACTIVE";

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { status: next } });
    if (next === "DISABLED") {
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
  });

  await recordAudit({
    tenantId: guard.session.tenant.id,
    userId: guard.session.user.id,
    action: "USER_TOGGLE",
    resource: "user",
    resourceId: id,
    detail: { status: next },
  });

  revalidatePath("/console/system/users");
  return { ok: true };
}
