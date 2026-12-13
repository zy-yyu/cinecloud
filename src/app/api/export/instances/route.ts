import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/http/api";
import { csvResponse, toCsv } from "@/lib/export/csv";
import { recordAudit } from "@/lib/audit";
import { formSchemaSchema } from "@/lib/form/schema";
import { STATUS_LABEL } from "@/lib/workflow/status";

/**
 * 导出申请数据。
 *
 * 列是动态的：先取这条流程用到的表单字段，再按字段顺序出表，
 * 这样不同流程导出的表头各自贴合自己的表单。
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "未登录");
  if (!session.permissions.includes("workflow")) return apiError(403, "没有流程权限");

  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim();
  const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? "90") || 90, 1), 365);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const instances = await prisma.workflowInstance.findMany({
    where: {
      tenantId: session.tenant.id,
      startedAt: { gte: since },
      ...(code ? { definition: { code } } : {}),
    },
    orderBy: { startedAt: "desc" },
    take: 5000,
    select: {
      id: true,
      status: true,
      formCode: true,
      formData: true,
      startedAt: true,
      endedAt: true,
      definition: { select: { name: true } },
      initiator: { select: { name: true, department: { select: { name: true } } } },
    },
  });

  // 收集用到的表单，建立「字段 id → 标签」映射（按首次出现顺序）
  const formCodes = [...new Set(instances.map((item) => item.formCode).filter((value): value is string => Boolean(value)))];
  const forms = await prisma.formDefinition.findMany({
    where: { tenantId: session.tenant.id, code: { in: formCodes } },
    select: { code: true, schema: true },
  });

  const labelByCode = new Map<string, Map<string, string>>();
  const orderedFields: { id: string; label: string }[] = [];
  const seen = new Set<string>();

  for (const form of forms) {
    const parsed = formSchemaSchema.safeParse(form.schema);
    if (!parsed.success) continue;

    const map = new Map<string, string>();
    for (const field of parsed.data.fields) {
      if (field.type === "divider" || field.type === "file") continue;
      map.set(field.id, field.label);
      if (!seen.has(field.id)) {
        seen.add(field.id);
        orderedFields.push({ id: field.id, label: field.label });
      }
    }
    labelByCode.set(form.code, map);
  }

  const headers = [
    "编号",
    "流程",
    "申请人",
    "部门",
    "状态",
    "发起时间(UTC)",
    "办结时间(UTC)",
    "耗时(小时)",
    ...orderedFields.map((field) => field.label),
  ];

  const formatCell = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    if (typeof value === "boolean") return value ? "是" : "否";
    if (Array.isArray(value)) return value.map(String).join("、");
    if (typeof value === "object") {
      const record = value as { start?: string; end?: string };
      if (record.start && record.end) return `${record.start} 至 ${record.end}`;
      return JSON.stringify(value);
    }
    return String(value);
  };

  const rows = instances.map((instance) => {
    const data = (instance.formData as Record<string, unknown> | null) ?? {};
    const hours =
      instance.endedAt === null
        ? ""
        : ((instance.endedAt.getTime() - instance.startedAt.getTime()) / 3_600_000).toFixed(1);

    return [
      instance.id,
      instance.definition.name,
      instance.initiator.name,
      instance.initiator.department?.name ?? "",
      STATUS_LABEL[instance.status] ?? instance.status,
      instance.startedAt.toISOString().slice(0, 19).replace("T", " "),
      instance.endedAt ? instance.endedAt.toISOString().slice(0, 19).replace("T", " ") : "",
      hours,
      ...orderedFields.map((field) => formatCell(data[field.id])),
    ];
  });

  const csv = toCsv(headers, rows);
  const suffix = code ? `-${code}` : "";
  const filename = `instances-${session.tenant.code}${suffix}-${days}d-${new Date().toISOString().slice(0, 10)}.csv`;

  // 导出属于「把数据带出租户」，必须留痕
  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "EXPORT_DATA",
    resource: "instances",
    detail: { code: code ?? null, days },
  });

  return csvResponse(filename, csv);
}
