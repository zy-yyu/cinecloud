/**
 * 时间显示统一入口。
 *
 * 之前列表、详情、打印页各自 new 一个 Intl.DateTimeFormat，
 * 每次渲染都重建实例；样式也各写一套。
 */

const formatters = {
  /** 列表与详情里的紧凑格式：26-12-11 18:00 */
  short: new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Shanghai",
  }),
  /** 打印稿用长格式：2026年12月11日 18:00 */
  long: new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  }),
} as const;

const dateOnly = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });

export function formatDateTime(value: Date | string, style: keyof typeof formatters = "short"): string {
  const date = value instanceof Date ? value : new Date(value);
  return formatters[style].format(date);
}

export function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return dateOnly.format(date);
}
