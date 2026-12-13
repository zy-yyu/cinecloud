/** 「我的申请到哪了」这类问题的识别与回答 */

import { formatDate } from "@/lib/format/date";
import { STATUS_LABEL } from "@/lib/workflow/status";

const INTENT_PATTERNS = [
  /我的(申请|流程|审批)/,
  /(进度|到哪|走到哪|处理到)/,
  /(审批|申请).*(多久|几天|还没)/,
  /我.*提交.*(单|申请)/,
];

/** 是否在问自己的申请进度 */
export function detectProgressIntent(question: string): boolean {
  const text = question.trim();
  if (text.length === 0) return false;
  return INTENT_PATTERNS.some((pattern) => pattern.test(text));
}

export type ProgressItem = {
  title: string;
  status: "RUNNING" | "APPROVED" | "REJECTED" | "CANCELED";
  startedAt: Date;
  currentNodeName?: string | null;
};



/** 把最近的申请拼成一段人话 */
export function buildProgressAnswer(items: ProgressItem[]): string {
  if (items.length === 0) {
    return "你还没有提交过申请。可以到「办事大厅」选一项办理。";
  }

  const lines = items.map((item, index) => {
    const head = `${index + 1}. ${item.title}（${formatDate(item.startedAt)} 提交）`;
    if (item.status === "RUNNING") {
      const node = item.currentNodeName ? `，当前在「${item.currentNodeName}」` : "";
      return `${head} — 审批中${node}`;
    }
    return `${head} — ${STATUS_LABEL[item.status]}`;
  });

  const running = items.filter((item) => item.status === "RUNNING").length;

  return [
    `你最近的申请（共 ${items.length} 条${running > 0 ? `，${running} 条在审批中` : ""}）：`,
    ...lines,
    "点「我的申请」可以查看每条申请的完整流转记录。",
  ].join("\n");
}
