"use server";

import { getSession } from "@/lib/auth/session";
import { answerQuestion, type AnswerResult } from "@/lib/ai/answer";

export type AskResult = { ok: true; data: AnswerResult } | { ok: false; error: string };

export async function askAction(question: string): Promise<AskResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "登录已失效，请重新登录" };

  const trimmed = question.trim();
  if (trimmed.length < 2) return { ok: false, error: "请输入更完整的问题" };
  if (trimmed.length > 200) return { ok: false, error: "问题过长，请精简到 200 字以内" };

  const data = await answerQuestion(session.tenant.id, trimmed, { userId: session.user.id });
  return { ok: true, data };
}
