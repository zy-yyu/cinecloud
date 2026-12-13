"use server";

import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { formSchemaSchema, validateValues } from "@/lib/form/schema";

export type SubmitResult = {
  ok: boolean;
  errors?: Record<string, string>;
  data?: unknown;
};

export async function validateFormSubmission(
  code: string,
  values: Record<string, unknown>,
): Promise<SubmitResult> {
  const session = await getSession();
  if (!session) {
    return { ok: false, errors: { _form: "登录已失效，请重新登录" } };
  }

  if (!session.permissions.includes("form")) {
    return { ok: false, errors: { _form: "没有该表单的访问权限" } };
  }

  const form = await prisma.formDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code } },
  });

  if (!form) {
    return { ok: false, errors: { _form: "表单不存在" } };
  }

  const parsed = formSchemaSchema.safeParse(form.schema);
  if (!parsed.success) {
    return { ok: false, errors: { _form: "表单定义无效，请联系管理员" } };
  }

  const result = validateValues(parsed.data, values);
  if (!result.ok) {
    return { ok: false, errors: result.errors };
  }

  return { ok: true, data: result.data };
}
