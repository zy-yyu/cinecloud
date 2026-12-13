"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { completeTask, transferTask } from "@/lib/workflow/engine";
import { recordAudit } from "@/lib/audit";

export type DecisionResult = { ok: boolean; error?: string };

export async function decideTaskAction(input: {
  taskId: string;
  action: "approve" | "reject";
  comment?: string;
}): Promise<DecisionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("workflow")) return { ok: false, error: "没有审批权限" };

  const result = await completeTask({
    tenantId: session.tenant.id,
    taskId: input.taskId,
    actorId: session.user.id,
    action: input.action,
    comment: input.comment?.trim() || undefined,
  });

  if (!result.ok) return { ok: false, error: result.error };

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: input.action === "approve" ? "WORKFLOW_APPROVE" : "WORKFLOW_REJECT",
    resource: "workflow_instance",
    resourceId: result.data.instanceId,
    detail: { taskId: input.taskId, comment: input.comment ?? null },
  });

  revalidatePath("/console/workflow");
  revalidatePath(`/console/workflow/${result.data.instanceId}`);
  return { ok: true };
}

export type TransferCandidate = { id: string; name: string; email: string };

/**
 * 转办候选人：同租户、在职、具备审批权限的人。
 *
 * 这里**不按数据范围过滤**：转办是处理人主动指名道姓的委派，
 * 不是"浏览别人部门的数据"。若限定在本部门，跨部门协作会直接做不了
 * （例如辅导员把校内实习的待办转给教务处）。
 */
export async function listTransferCandidatesAction(): Promise<
  { ok: true; users: TransferCandidate[] } | { ok: false; error: string }
> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("workflow")) return { ok: false, error: "没有审批权限" };

  const users = await prisma.user.findMany({
    where: {
      tenantId: session.tenant.id,
      status: "ACTIVE",
      NOT: { id: session.user.id },
      // 只能转给有审批权限的人，否则接过去也处理不了
      roles: {
        some: {
          role: {
            tenantId: session.tenant.id,
            permissions: { some: { permission: { code: "workflow" } } },
          },
        },
      },
    },
    orderBy: { name: "asc" },
    take: 50,
    select: { id: true, name: true, email: true },
  });

  if (users.length === 0) return { ok: false, error: "没有可转办的同事" };
  return { ok: true, users };
}

export async function transferTaskAction(input: {
  taskId: string;
  toUserId: string;
  comment?: string;
}): Promise<DecisionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };
  if (!session.permissions.includes("workflow")) return { ok: false, error: "没有审批权限" };

  const result = await transferTask({
    tenantId: session.tenant.id,
    taskId: input.taskId,
    actorId: session.user.id,
    toUserId: input.toUserId,
    comment: input.comment?.trim() || undefined,
  });

  if (!result.ok) return { ok: false, error: result.error };

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "WORKFLOW_TRANSFER",
    resource: "workflow_task",
    resourceId: input.taskId,
    detail: { toUserId: input.toUserId },
  });

  revalidatePath("/console/workflow");
  return { ok: true };
}
