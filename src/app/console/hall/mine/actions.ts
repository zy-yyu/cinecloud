"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import { cancelInstance } from "@/lib/workflow/engine";
import { recordAudit } from "@/lib/audit";

export type CancelResult = { ok: true } | { ok: false; error: string };

/** 发起人撤回自己的申请 */
export async function cancelMyApplicationAction(instanceId: string): Promise<CancelResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  const result = await cancelInstance({
    tenantId: session.tenant.id,
    instanceId,
    actorId: session.user.id,
  });

  if (!result.ok) return { ok: false, error: result.error };

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "WORKFLOW_CANCEL",
    resource: "workflow_instance",
    resourceId: instanceId,
  });

  revalidatePath("/console/hall/mine");
  revalidatePath("/console/workflow");
  return { ok: true };
}
