export type DailyPoint = { date: string; label: string; count: number };

/** 把一串时间点按天归拢，补齐没有数据的日期 */
export function summarizeDaily(
  timestamps: Date[],
  days: number,
  now: Date,
): DailyPoint[] {
  const buckets = new Map<string, number>();
  for (const item of timestamps) {
    const key = item.toISOString().slice(0, 10);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  const points: DailyPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = day.toISOString().slice(0, 10);
    points.push({
      date: key,
      label: `${day.getUTCMonth() + 1}/${day.getUTCDate()}`,
      count: buckets.get(key) ?? 0,
    });
  }
  return points;
}

/**
 * 由数据库聚合结果构造按天序列（补齐没有数据的日期）。
 * 与 summarizeDaily 的区别：输入已经是「每天一条」，不需要原始时间点。
 */
export function buildDailySeries(
  rows: { day: Date; count: number }[],
  days: number,
  now: Date,
): DailyPoint[] {
  const buckets = new Map<string, number>();
  for (const row of rows) {
    const key = row.day.toISOString().slice(0, 10);
    buckets.set(key, (buckets.get(key) ?? 0) + row.count);
  }

  const points: DailyPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = day.toISOString().slice(0, 10);
    points.push({
      date: key,
      label: `${day.getUTCMonth() + 1}/${day.getUTCDate()}`,
      count: buckets.get(key) ?? 0,
    });
  }
  return points;
}

/** 平均审批耗时（小时），没有样本时返回 null */
export function averageApprovalHours(
  tasks: { createdAt: Date; completedAt: Date | null }[],
): number | null {
  const durations = tasks
    .filter((task) => task.completedAt)
    .map((task) => (task.completedAt!.getTime() - task.createdAt.getTime()) / 3_600_000)
    .filter((hours) => hours >= 0);

  if (durations.length === 0) return null;
  return durations.reduce((sum, value) => sum + value, 0) / durations.length;
}

/** 取前 N 名，按数量降序；数量相同按名称升序，保证结果稳定 */
export function topN(entries: Map<string, number>, n: number): { name: string; count: number }[] {
  return [...entries.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"))
    .slice(0, n);
}

/** 审批时长可读化：不足 1 小时按分钟显示，避免出现「0.0 小时」 */
export function formatDuration(hours: number | null): string {
  if (hours === null) return "—";
  if (hours < 1 / 60) return "不到 1 分钟";
  if (hours < 1) return `${Math.round(hours * 60)} 分钟`;
  if (hours < 48) return `${hours.toFixed(1)} 小时`;
  return `${(hours / 24).toFixed(1)} 天`;
}

/** 环比：返回增长百分比；上期为 0 时返回 null 表示无法计算 */
export function growthRate(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
