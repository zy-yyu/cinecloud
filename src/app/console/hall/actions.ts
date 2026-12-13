"use server";

import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { formSchemaSchema, validateValues } from "@/lib/form/schema";
import { matchesAccept } from "@/lib/form/accept";
import { collectDictionaryCodes, loadDictionaryOptions } from "@/lib/dictionary";
import { startInstance } from "@/lib/workflow/engine";

export type StartServiceResult =
  | { ok: true; data: { instanceId: string } }
  | { ok: false; errors: Record<string, string> };

export async function startServiceAction(
  serviceCode: string,
  values: Record<string, unknown>,
): Promise<StartServiceResult> {
  const session = await getSession();
  if (!session) return { ok: false, errors: { _form: "登录已失效，请重新登录" } };
  if (!session.permissions.includes("hall")) {
    return { ok: false, errors: { _form: "没有办事大厅的权限" } };
  }

  const service = await prisma.serviceItem.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code: serviceCode } },
  });
  if (!service || service.status !== "ACTIVE") {
    return { ok: false, errors: { _form: "事项不存在或已下线" } };
  }

  const form = await prisma.formDefinition.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code: service.formCode } },
  });
  if (!form) return { ok: false, errors: { _form: "事项绑定的表单缺失" } };

  const parsed = formSchemaSchema.safeParse(form.schema);
  if (!parsed.success) return { ok: false, errors: { _form: "表单定义无效，请联系管理员" } };

  const validation = validateValues(parsed.data, values);
  if (!validation.ok) return { ok: false, errors: validation.errors };

  // 字典字段：值必须来自当前字典的启用项
  const dictionaryFields = parsed.data.fields.filter((field) => field.dictionaryCode);
  if (dictionaryFields.length > 0) {
    const options = await loadDictionaryOptions(
      session.tenant.id,
      collectDictionaryCodes(dictionaryFields),
    );

    for (const field of dictionaryFields) {
      const allowed = new Set((options[field.dictionaryCode ?? ""] ?? []).map((item) => item.value));
      const raw = validation.data[field.id];
      const picked = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(String).filter(Boolean);
      if (picked.length === 0) continue;
      if (picked.some((value) => !allowed.has(value))) {
        return { ok: false, errors: { [field.id]: `${field.label}的选项无效，请重新选择` } };
      }
    }
  }

  // 附件字段：确认附件属于本人，且符合字段允许的类型
  const fileFields = parsed.data.fields.filter((field) => field.type === "file");
  if (fileFields.length > 0) {
    const idsByField = new Map<string, string[]>();
    for (const field of fileFields) {
      const raw = validation.data[field.id];
      const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(String).filter(Boolean);
      if (list.length > 0) idsByField.set(field.id, list);
    }

    const allIds = [...new Set([...idsByField.values()].flat())];
    if (allIds.length > 0) {
      const rows = await prisma.attachment.findMany({
        where: { id: { in: allIds }, tenantId: session.tenant.id },
        select: { id: true, mimeType: true, uploaderId: true },
      });
      const byId = new Map(rows.map((row) => [row.id, row]));

      for (const [fieldId, ids] of idsByField) {
        const field = fileFields.find((item) => item.id === fieldId);
        for (const id of ids) {
          const row = byId.get(id);
          if (!row || row.uploaderId !== session.user.id) {
            return { ok: false, errors: { [fieldId]: "附件无效，请重新上传" } };
          }
          if (!matchesAccept(row.mimeType, field?.accept)) {
            return {
              ok: false,
              errors: { [fieldId]: `${field?.label ?? "附件"}不支持该文件类型` },
            };
          }
        }
      }
    }
  }

  // 人员字段：校验选的确实是本租户的在职成员，防止伪造 id 指向别处
  const userFieldIds = parsed.data.fields.filter((field) => field.type === "user").map((field) => field.id);
  if (userFieldIds.length > 0) {
    const picked = userFieldIds
      .map((id) => validation.data[id])
      .filter((value): value is string => typeof value === "string" && value.length > 0);

    if (picked.length > 0) {
      const found = await prisma.user.count({
        where: { id: { in: picked }, tenantId: session.tenant.id, status: "ACTIVE" },
      });
      if (found !== new Set(picked).size) {
        return { ok: false, errors: { _form: "人员选择无效，请重新选择" } };
      }
    }
  }

  const started = await startInstance({
    tenantId: session.tenant.id,
    definitionCode: service.workflowCode,
    initiatorId: session.user.id,
    formCode: service.formCode,
    formData: validation.data,
  });

  if (!started.ok) return { ok: false, errors: { _form: started.error } };

  return { ok: true, data: { instanceId: started.data.instanceId } };
}
