/** 评价规则：评分范围、内容长度、昵称脱敏（纯函数，便于单测） */

export const REVIEW_CONTENT_MAX = 500;

/** 评分必须是 1–5 的整数 */
export function isValidScore(score: unknown): score is number {
  return typeof score === "number" && Number.isInteger(score) && score >= 1 && score <= 5;
}

/** 评价内容去掉首尾空白；空串按未填写处理 */
export function normalizeContent(content: unknown): string | null {
  if (typeof content !== "string") return null;
  const trimmed = content.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** 昵称脱敏：保留首字符，其余换成星号；空昵称用「匿名观众」 */
export function maskNickname(nickname: string | null | undefined): string {
  const name = (nickname ?? "").trim();
  if (!name) return "匿名观众";
  const chars = Array.from(name);
  if (chars.length === 1) return chars[0];
  return chars[0] + "*".repeat(chars.length - 1);
}

/** 平均分保留一位小数，没有评分时返回 0 */
export function averageScore(total: number, count: number): number {
  if (!count) return 0;
  return Math.round((total / count) * 10) / 10;
}
