import { formatDateTime } from "@/lib/format/date";
import { STATUS_LABEL } from "@/lib/workflow/status";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { formatDateRange, formatMoney, formSchemaSchema, type FormField } from "@/lib/form/schema";
import { workflowSchemaSchema, type WorkflowNode } from "@/lib/workflow/schema";
import { nodeApprovalMode, type ApprovalMode } from "@/lib/workflow/assignees";
import { TaskActions } from "@/components/workflow/task-actions";

export const metadata: Metadata = {
  title: "流程详情",
};

const ACTION_LABEL: Record<string, string> = {
  START: "发起流程",
  TASK_CREATED: "生成待办",
  APPROVE: "同意",
  REJECT: "驳回",
  FINISH: "流程结束",
};

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join("、");
  if (typeof value === "boolean") return value ? "是" : "否";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}


async function InstanceDetail({ id }: { id: string }) {
  const session = await requireSession();

  const instance = await prisma.workflowInstance.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: {
      definition: true,
      initiator: true,
      logs: { orderBy: { createdAt: "asc" }, include: { actor: true } },
      tasks: { orderBy: { createdAt: "asc" }, include: { assignee: { select: { name: true } } } },
    },
  });

  // 实例可能因为数据清理或撤回后归档而不存在，给一个明确的提示比 404 更有用
  if (!instance) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-20 text-center">
        <p className="text-xs font-medium tracking-wide text-muted">申请不存在</p>
        <h1 className="text-xl font-semibold tracking-tight">这条申请已被移除</h1>
        <p className="text-sm leading-6 text-muted">
          可能是数据已重置，或该申请的记录已被清理。你可以回到「我的申请」查看仍然有效的记录。
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/console/hall/mine"
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong"
          >
            我的申请
          </Link>
          <Link
            href="/console/workflow"
            className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            流程管理
          </Link>
        </div>
      </div>
    );
  }

  // 审批人看全部，发起人只看自己发起的，其他人退回工作台
  const canApprove = session.permissions.includes("workflow");
  const isInitiator = instance.initiatorId === session.user.id;
  if (!canApprove && !isInitiator) redirect("/console");

  const myPendingTask = canApprove
    ? instance.tasks.find((task) => task.assigneeId === session.user.id && task.status === "PENDING")
    : undefined;

  // 审批节点视图：会签/或签需要看到"谁通过了、谁还没处理"
  let definitionNodes: WorkflowNode[] = [];
  // 优先用发起时的快照：定义后来改成会签，历史申请也不该显示错模式
  const snapshot = instance.schemaSnapshot ?? instance.definition.schema;
  const parsedDefinition = workflowSchemaSchema.safeParse(snapshot);
  if (parsedDefinition.success) definitionNodes = parsedDefinition.data.nodes;

  const nodeViews = definitionNodes
    .filter((node) => node.type === "approval")
    .map((node) => {
      const nodeTasks = instance.tasks.filter((task) => task.nodeId === node.id);
      return {
        node,
        mode: nodeApprovalMode(node) as ApprovalMode,
        tasks: nodeTasks,
        approved: nodeTasks.filter((task) => task.status === "APPROVED").length,
        rejected: nodeTasks.filter((task) => task.status === "REJECTED").length,
      };
    })
    .filter((view) => view.tasks.length > 0);

  const formData = (instance.formData as Record<string, unknown> | null) ?? {};
  let schemaFields: FormField[] = [];
  if (instance.formCode) {
    const form = await prisma.formDefinition.findUnique({
      where: { tenantId_code: { tenantId: session.tenant.id, code: instance.formCode } },
    });
    const parsed = form ? formSchemaSchema.safeParse(form.schema) : null;
    if (parsed?.success) schemaFields = parsed.data.fields;
  }

  // 人员字段存的是用户 id，展示前换成姓名
  const userFieldIds = schemaFields.filter((field) => field.type === "user").map((field) => field.id);
  const pickedUserIds = userFieldIds
    .map((id) => formData[id])
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  const userNames = new Map<string, string>();
  if (pickedUserIds.length > 0) {
    const users = await prisma.user.findMany({
      where: { id: { in: pickedUserIds } },
      select: { id: true, name: true },
    });
    for (const user of users) userNames.set(user.id, user.name);
  }

  // 按表单定义的字段顺序展示，未能匹配的字段排在最后
  const keys = Object.keys(formData);
  const orderedKeys = [
    ...schemaFields.map((field) => field.id).filter((id) => keys.includes(id)),
    ...keys.filter((key) => !schemaFields.some((field) => field.id === key)),
  ];

  const labelOf = (id: string) => schemaFields.find((field) => field.id === id)?.label ?? id;

  // 选项类字段展示选项文案而不是原始值
  const displayValue = (id: string, value: unknown) => {
    const field = schemaFields.find((item) => item.id === id);
    if (field && (field.type === "select" || field.type === "radio")) {
      const option = field.options?.find((item) => String(item.value) === String(value));
      return option?.label ?? formatValue(value);
    }
    if (field?.type === "file") {
      const ids = (Array.isArray(value) ? value : [value]).map(String).filter(Boolean);
      if (ids.length === 0) return "—";
      return (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {ids.map((id, index) => (
            <a key={id} href={`/api/files/${id}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">
              附件 {index + 1}
            </a>
          ))}
        </span>
      );
    }
    if (field?.type === "user") {
      return userNames.get(String(value)) ?? "—";
    }
    if (field?.type === "money") {
      return formatMoney(value, field.currency ?? "元", field.precision ?? 2);
    }
    if (field?.type === "dateRange") {
      return formatDateRange(value);
    }
    if (field?.type === "checkbox" && Array.isArray(value)) {
      return value
        .map((item) => field.options?.find((option) => String(option.value) === String(item))?.label ?? String(item))
        .join("、");
    }
    return formatValue(value);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href={canApprove ? "/console/workflow" : "/console/hall/mine"}
        className="text-sm text-muted hover:text-foreground"
      >
        ← {canApprove ? "返回流程列表" : "返回我的申请"}
      </Link>

      <div className="rounded-xl border border-line bg-background">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-5">
          <div>
            <h1 className="text-base font-semibold">{instance.definition.name}</h1>
            <p className="mt-1 text-xs text-muted">
              发起人 {instance.initiator.name} · {formatDateTime(instance.startedAt)} · 定义版本 v
              {instance.definitionVersion}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/console/workflow/${instance.id}/print`}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              打印
            </Link>
            <span className="rounded-full bg-surface px-3 py-1 text-xs text-muted">
              {STATUS_LABEL[instance.status] ?? instance.status}
            </span>
          </div>
        </div>

        {Object.keys(formData).length > 0 ? (
          <div className="border-b border-line px-6 py-5">
            <h2 className="text-sm font-semibold">申请内容</h2>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              {orderedKeys.map((key) => (
                <div key={key} className="rounded-lg bg-surface px-3 py-2">
                  <dt className="text-xs text-muted">{labelOf(key)}</dt>
                  <dd className="mt-0.5 text-sm">{displayValue(key, formData[key])}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        {nodeViews.length > 0 ? (
          <div className="border-b border-line px-6 py-5">
            <h2 className="text-sm font-semibold">审批节点</h2>
            <ul className="mt-3 space-y-3">
              {nodeViews.map((view) => (
                <li key={view.node.id} className="rounded-lg border border-line px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{view.node.name}</span>
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted">
                      {view.tasks.length > 1 && view.mode === "single"
                        ? "多人"
                        : view.mode === "all"
                          ? "会签"
                          : view.mode === "any"
                            ? "或签"
                            : "单人"}
                    </span>
                    {view.tasks.length > 1 ? (
                      <span className="text-[11px] text-muted">
                        {view.approved}/{view.tasks.length} 已通过
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {view.tasks.map((task) => {
                      const tone =
                        task.status === "APPROVED"
                          ? "text-emerald-600"
                          : task.status === "REJECTED"
                            ? "text-red-600"
                            : task.status === "CANCELED"
                              ? "text-muted line-through"
                              : "text-brand";
                      const label =
                        task.status === "APPROVED"
                          ? "已通过"
                          : task.status === "REJECTED"
                            ? "已驳回"
                            : task.status === "CANCELED"
                              ? "已作废"
                              : "待处理";
                      return (
                        <span key={task.id} className={tone}>
                          {task.assignee.name} · {label}
                        </span>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {myPendingTask ? (
          <div className="border-b border-line px-6 py-5">
            <h2 className="text-sm font-semibold">待你处理：{myPendingTask.nodeName}</h2>
            <TaskActions taskId={myPendingTask.id} />
          </div>
        ) : null}

        <div className="px-6 py-5">
          <h2 className="text-sm font-semibold">流转记录</h2>
          <ol className="mt-4 space-y-4">
            {instance.logs.map((log) => (
              <li key={log.id} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand/60" />
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="font-medium">{ACTION_LABEL[log.action] ?? log.action}</span>
                    {log.nodeName ? <span className="text-muted"> · {log.nodeName}</span> : null}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {log.actor?.name ?? "系统"} · {formatDateTime(log.createdAt)}
                    {log.comment ? ` · ${log.comment}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <InstanceDetailWrapper params={params} />
    </Suspense>
  );
}

async function InstanceDetailWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InstanceDetail id={id} />;
}
