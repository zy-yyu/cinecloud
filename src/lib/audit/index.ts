import type { Prisma } from "@/generated/prisma/client";
import { getRequestContext } from "@/lib/http/request";
import { prisma } from "@/lib/db";

export type AuditAction =
  | "LOGIN"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "USER_CREATE"
  | "USER_UPDATE"
  | "USER_TOGGLE"
  | "USER_RESET_PASSWORD"
  | "ROLE_PERMISSIONS_UPDATE"
  | "SERVICE_CREATE"
  | "SERVICE_UPDATE"
  | "SERVICE_TOGGLE"
  | "SERVICE_DELETE"
  | "FORM_SAVE"
  | "DEPARTMENT_SAVE"
  | "DEPARTMENT_DELETE"
  | "WORKFLOW_START"
  | "WORKFLOW_SAVE"
  | "PASSWORD_CHANGE"
  | "PASSWORD_RESET"
  | "SESSION_REVOKE"
  | "CONFIG_IMPORT"
  | "DICTIONARY_SAVE"
  | "TENANT_CREATE"
  | "TENANT_TOGGLE"
  | "EXPORT_DATA"
  | "WORKFLOW_CANCEL"
  | "WORKFLOW_TRANSFER"
  | "WORKFLOW_APPROVE"
| "WORKFLOW_REJECT"
| "KNOWLEDGE_SAVE"
| "KNOWLEDGE_DELETE";

export type AuditInput = {
  tenantId: string;
  userId?: string | null;
  action: AuditAction;
  resource: string;
  resourceId?: string | null;
  detail?: Record<string, unknown>;
};

/**
 * 写一条审计日志。
 * 失败不抛错：审计不能阻断业务，但会在服务端日志里留下痕迹。
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    const { ip, userAgent } = await getRequestContext();

    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        detail: (input.detail ?? undefined) as Prisma.InputJsonValue | undefined,
        ip,
        userAgent,
      },
    });
  } catch (error) {
    console.error("[audit] 写入失败", error);
  }
}

/** 动作的中文名，列表与筛选共用 */
export const AUDIT_LABELS: Record<AuditAction, string> = {
  LOGIN: "登录",
  LOGIN_FAILED: "登录失败",
  LOGOUT: "退出登录",
  USER_CREATE: "新建账号",
  USER_UPDATE: "修改账号",
  USER_TOGGLE: "启停账号",
  USER_RESET_PASSWORD: "重置密码",
  ROLE_PERMISSIONS_UPDATE: "调整角色权限",
  SERVICE_CREATE: "新建事项",
  SERVICE_UPDATE: "修改事项",
  SERVICE_TOGGLE: "启停事项",
  SERVICE_DELETE: "删除事项",
  FORM_SAVE: "保存表单",
  DEPARTMENT_SAVE: "保存部门",
  DEPARTMENT_DELETE: "删除部门",
  WORKFLOW_START: "发起流程",
  WORKFLOW_SAVE: "保存流程定义",
  PASSWORD_CHANGE: "修改密码",
  PASSWORD_RESET: "重置密码",
  SESSION_REVOKE: "下线会话",
  CONFIG_IMPORT: "导入配置包",
  DICTIONARY_SAVE: "维护数据字典",
  TENANT_CREATE: "创建租户",
  TENANT_TOGGLE: "启停租户",
  EXPORT_DATA: "导出数据",
  WORKFLOW_CANCEL: "撤回申请",
  WORKFLOW_TRANSFER: "转办待办",
  WORKFLOW_APPROVE: "审批同意",
  WORKFLOW_REJECT: "审批驳回",
  KNOWLEDGE_SAVE: "维护知识库",
  KNOWLEDGE_DELETE: "删除知识文档",
};
