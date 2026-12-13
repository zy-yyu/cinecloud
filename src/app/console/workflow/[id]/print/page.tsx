import { formatDateTime } from "@/lib/format/date";
import { STATUS_LABEL } from "@/lib/workflow/status";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { formatDateRange, formatMoney, formSchemaSchema } from "@/lib/form/schema";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "打印申请单",
};


async function PrintView({ id }: { id: string }) {
  const session = await requireSession();

  const instance = await prisma.workflowInstance.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: {
      definition: { select: { name: true } },
      initiator: { select: { name: true, department: { select: { name: true } } } },
      tasks: {
        orderBy: { createdAt: "asc" },
        include: { assignee: { select: { name: true } } },
      },
    },
  });
  if (!instance) notFound();

  // 与详情页一致：只有发起人、参与者或管理员能看
  const isParticipant =
    instance.initiatorId === session.user.id ||
    instance.tasks.some((task) => task.assigneeId === session.user.id);
  const isAdmin = session.permissions.includes("workflow");
  if (!isParticipant && !isAdmin) redirect("/console");

  const formData = (instance.formData as Record<string, unknown> | null) ?? {};
  let fields: { id: string; label: string; type: string; currency?: string; precision?: number }[] = [];
  if (instance.formCode) {
    const form = await prisma.formDefinition.findUnique({
      where: { tenantId_code: { tenantId: session.tenant.id, code: instance.formCode } },
    });
    const parsed = form ? formSchemaSchema.safeParse(form.schema) : null;
    if (parsed?.success) {
      fields = parsed.data.fields.map((field) => ({
        id: field.id,
        label: field.label,
        type: field.type,
        currency: field.currency,
        precision: field.precision,
      }));
    }
  }

  const keys = fields.length > 0 ? fields.map((field) => field.id) : Object.keys(formData);

  const display = (key: string, type?: string) => {
    const value = formData[key];
    if (type === "money") {
      const field = fields.find((item) => item.id === key);
      return formatMoney(value, field?.currency ?? "元", field?.precision ?? 2);
    }
    if (type === "dateRange") return formatDateRange(value);
    if (Array.isArray(value)) return value.map(String).join("、");
    if (value === true) return "是";
    if (value === false) return "否";
    if (value === null || value === undefined || value === "") return "—";
    return String(value);
  };

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 print:p-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href={`/console/workflow/${id}`} className="text-sm text-muted hover:text-foreground">
          ← 返回详情
        </Link>
        <PrintButton />
      </div>

      <header className="border-b-2 border-black pb-4 text-center">
        <h1 className="text-2xl font-bold tracking-wide">{instance.definition.name}</h1>
        <p className="mt-1 text-sm text-neutral-600">申请单</p>
      </header>

      <table className="mt-6 w-full border-collapse text-sm">
        <tbody>
          <tr>
            <th className="w-28 border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">申请人</th>
            <td className="border border-neutral-300 px-3 py-2">{instance.initiator.name}</td>
            <th className="w-28 border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">部门</th>
            <td className="border border-neutral-300 px-3 py-2">
              {instance.initiator.department?.name ?? "—"}
            </td>
          </tr>
          <tr>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">发起时间</th>
            <td className="border border-neutral-300 px-3 py-2">{formatDateTime(instance.startedAt, "long")}</td>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">状态</th>
            <td className="border border-neutral-300 px-3 py-2">
              {STATUS_LABEL[instance.status] ?? instance.status}
            </td>
          </tr>
          {keys.map((key) => {
            const field = fields.find((item) => item.id === key);
            return (
              <tr key={key}>
                <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">
                  {field?.label ?? key}
                </th>
                <td className="border border-neutral-300 px-3 py-2" colSpan={3}>
                  {display(key, field?.type)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2 className="mt-8 text-sm font-semibold">审批记录</h2>
      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">时间</th>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">节点</th>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">处理人</th>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">结果</th>
            <th className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-left font-medium">意见</th>
          </tr>
        </thead>
        <tbody>
          {instance.tasks.length === 0 ? (
            <tr>
              <td className="border border-neutral-300 px-3 py-2 text-neutral-500" colSpan={5}>
                暂无
              </td>
            </tr>
          ) : (
            instance.tasks.map((task) => (
              <tr key={task.id}>
                <td className="border border-neutral-300 px-3 py-2">
                  {task.completedAt ? formatDateTime(task.completedAt, "long") : "—"}
                </td>
                <td className="border border-neutral-300 px-3 py-2">{task.nodeName}</td>
                <td className="border border-neutral-300 px-3 py-2">{task.assignee.name}</td>
                <td className="border border-neutral-300 px-3 py-2">
                  {task.status === "APPROVED" ? "同意" : task.status === "REJECTED" ? "驳回" : "待处理"}
                </td>
                <td className="border border-neutral-300 px-3 py-2">{task.comment ?? "—"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <footer className="mt-8 flex justify-between text-xs text-neutral-500">
        <span>申请编号：{instance.id}</span>
        <span>打印时间：{formatDateTime(new Date(), "long")}</span>
      </footer>
    </div>
  );
}

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">加载中…</div>}>
      <PrintView id={id} />
    </Suspense>
  );
}
