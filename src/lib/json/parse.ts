/**
 * 解析用户粘贴的 JSON。
 *
 * 返回值用结果对象而不是 null：`null` 本身是合法 JSON，没法用来表示失败。
 */
export function parseJsonText(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
