"use server";

import { parseJsonText } from "@/lib/json/parse";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { uniqueCode } from "@/lib/code/unique";
import type { JsonImportResult } from "@/lib/import/result";
import { getSession } from "@/lib/auth/session";
import { formSchemaSchema } from "@/lib/form/schema";
import { recordAudit } from "@/lib/audit";

const CODE_RE = /^[a-z][a-z0-9-]{2,31}$/;

export type SaveFormInput = {
  code: string;
  name: string;
  description?: string;
  schema: unknown;
};

export type SaveFormResult = { ok: true } | { ok: false; error: string };

export async function saveFormAction(input: SaveFormInput): Promise<SaveFormResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("form")) return { ok: false, error: "没有表单管理权限" };

  const code = input.code.trim().toLowerCase();
  if (!CODE_RE.test(code)) {
    return { ok: false, error: "表单编码需以小写字母开头，仅含小写字母、数字与短横线，长度 3-32" };
  }

  const name = input.name.trim();
  if (!name) return { ok: false, error: "请填写表单名称" };

  const parsed = formSchemaSchema.safeParse(input.schema);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: `表单定义不合法：${first.path.join(".")} ${first.message}` };
  }

  const existing = await prisma.formDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code } },
  });

  if (existing) {
    await prisma.formDefinition.update({
      where: { id: existing.id },
      data: {
        name,
        description: input.description?.trim() || null,
        schema: parsed.data,
        version: { increment: 1 },
      },
    });
  } else {
    await prisma.formDefinition.create({
      data: {
        tenantId: session.tenant.id,
        code,
        name,
        description: input.description?.trim() || null,
        schema: parsed.data,
        status: "DRAFT",
      },
    });
  }

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "FORM_SAVE",
    resource: "form_definition",
    resourceId: code,
    detail: { name, fields: parsed.data.fields.length },
  });

  revalidatePath("/console/form");
  return { ok: true };
}

export type FormImportResult = JsonImportResult;

/** 导入表单定义 JSON；编码冲突自动加后缀，一律以草稿创建 */
export async function importFormAction(text: string): Promise<FormImportResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("form")) return { ok: false, error: "没有表单管理权限" };

  const parsedJson = parseJsonText(text);
  if (!parsedJson.ok) return { ok: false, error: "不是合法的 JSON" };
  const payload = parsedJson.value;

  const data = payload as { code?: unknown; name?: unknown; description?: unknown; schema?: unknown };
  if (typeof data.code !== "string" || typeof data.name !== "string") {
    return { ok: false, error: "缺少 code 或 name 字段" };
  }

  const baseCode = data.code.trim().toLowerCase();
  if (!CODE_RE.test(baseCode)) {
    return { ok: false, error: `编码 ${baseCode} 不符合规则（小写字母开头，3-32 位）` };
  }

  const parsed = formSchemaSchema.safeParse(data.schema);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: `表单定义不合法：${first.path.join(".")} ${first.message}` };
  }

  const tenantId = session.tenant.id;
  const existing = await prisma.formDefinition.findMany({ where: { tenantId }, select: { code: true } });
  const taken = new Set(existing.map((row) => row.code));

  const unique = uniqueCode(baseCode, taken, "表单");
  if (!unique.ok) return { ok: false, error: unique.error };
  const { code, renamed } = unique;

  const name = data.name.trim().slice(0, 60) || code;

  await prisma.formDefinition.create({
    data: {
      tenantId,
      code,
      name,
      description: typeof data.description === "string" ? data.description.slice(0, 200) : null,
      schema: parsed.data,
      status: "DRAFT",
    },
  });

  await recordAudit({
    tenantId,
    userId: session.user.id,
    action: "FORM_SAVE",
    resource: "form_definition",
    resourceId: code,
    detail: { name, importedFrom: baseCode, renamed, fields: parsed.data.fields.length },
  });

  revalidatePath("/console/form");
  return { ok: true, code, name, renamed };
}
