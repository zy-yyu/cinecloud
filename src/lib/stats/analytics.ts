/** 分析页用到的纯计算，便于单测 */

/** 通过率：已办结里通过的比例，没有办结记录时返回 null */
export function approvalRate(stat: { approved: number; rejected: number }): number | null {
  const finished = stat.approved + stat.rejected;
  if (finished === 0) return null;
  return Math.round((stat.approved / finished) * 1000) / 10;
}

/** 秒数转「x 小时 y 分」；不足一小时显示分钟 */
export function formatHours(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return "—";
  if (hours < 1) return `${Math.round(hours * 60)} 分钟`;
  if (hours < 48) return `${hours.toFixed(1)} 小时`;
  return `${(hours / 24).toFixed(1)} 天`;
}

/** 找出最慢的节点（按平均处理时长） */
export function slowestNode(
  nodes: { nodeName: string; avgHours: number; count: number }[],
): { nodeName: string; avgHours: number; count: number } | null {
  const valid = nodes.filter((node) => node.count > 0 && Number.isFinite(node.avgHours));
  if (valid.length === 0) return null;
  return valid.reduce((slowest, node) => (node.avgHours > slowest.avgHours ? node : slowest));
}
