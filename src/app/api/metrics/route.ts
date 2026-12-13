import { headers } from "next/headers";
import { prisma } from "@/lib/db";

/**
 * Prometheus 文本格式指标。
 *
 * 默认关闭：没设置 METRICS_TOKEN 时返回 404，
 * 避免把一个底座部署到公网后把内部规模数据暴露出去。
 */
export async function GET() {
  // 必须读一次 headers()：否则提前返回的分支会让 Next 把路由预渲染成静态 404
  const headerList = await headers();
  const token = process.env.METRICS_TOKEN?.trim();
  if (!token) return new Response("Not Found", { status: 404 });

  const header = headerList.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (provided !== token) return new Response("Unauthorized", { status: 401 });

  const startedAt = process.hrtime.bigint();
  let dbUp = 1;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbUp = 0;
  }
  const dbLatencyMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

  const [userCount, pendingTasks, instanceRows] = await Promise.all([
    prisma.user.count({ where: { status: "ACTIVE" } }).catch(() => 0),
    prisma.workflowTask.count({ where: { status: "PENDING" } }).catch(() => 0),
    prisma.workflowInstance
      .groupBy({ by: ["status"], _count: { _all: true } })
      .catch(() => [] as { status: string; _count: { _all: number } }[]),
  ]);

  const memory = process.memoryUsage();

  const lines: string[] = [
    "# HELP nexbase_up 进程是否存活",
    "# TYPE nexbase_up gauge",
    "nexbase_up 1",
    "",
    "# HELP nexbase_db_up 数据库是否可连接",
    "# TYPE nexbase_db_up gauge",
    `nexbase_db_up ${dbUp}`,
    "",
    "# HELP nexbase_db_latency_ms 一次 SELECT 1 的往返毫秒数",
    "# TYPE nexbase_db_latency_ms gauge",
    `nexbase_db_latency_ms ${dbLatencyMs.toFixed(2)}`,
    "",
    "# HELP nexbase_uptime_seconds 进程运行秒数",
    "# TYPE nexbase_uptime_seconds gauge",
    `nexbase_uptime_seconds ${Math.round(process.uptime())}`,
    "",
    "# HELP nexbase_memory_rss_bytes 常驻内存",
    "# TYPE nexbase_memory_rss_bytes gauge",
    `nexbase_memory_rss_bytes ${memory.rss}`,
    "",
    "# HELP nexbase_users_active 在职账号数",
    "# TYPE nexbase_users_active gauge",
    `nexbase_users_active ${userCount}`,
    "",
    "# HELP nexbase_tasks_pending 待处理待办数",
    "# TYPE nexbase_tasks_pending gauge",
    `nexbase_tasks_pending ${pendingTasks}`,
    "",
    "# HELP nexbase_instances 流程实例数（按状态）",
    "# TYPE nexbase_instances gauge",
  ];

  for (const row of instanceRows) {
    lines.push(`nexbase_instances{status="${row.status}"} ${row._count._all}`);
  }

  return new Response(lines.join("\n") + "\n", {
    headers: {
      "content-type": "text/plain; version=0.0.4; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
