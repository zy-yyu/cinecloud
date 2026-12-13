/**
 * 流程实例状态的统一文案。
 *
 * 之前「我的申请」写「审批中/已办结」，流程管理写「进行中/已通过」，助手又写「审批中/已通过」——
 * 同一件事三种说法。这里收敛成一套，页面只负责配色。
 */
export type InstanceStatusKey = "RUNNING" | "APPROVED" | "REJECTED" | "CANCELED";

export const STATUS_LABEL: Record<InstanceStatusKey, string> = {
  RUNNING: "审批中",
  APPROVED: "已通过",
  REJECTED: "已驳回",
  CANCELED: "已撤销",
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status as InstanceStatusKey] ?? status;
}
