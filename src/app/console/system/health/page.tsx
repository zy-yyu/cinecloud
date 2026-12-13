import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { PageHeader } from "@/components/console/ui";
import { readSmtpConfig } from "@/lib/mail/smtp";

export const metadata: Metadata = {
  title: "运行状态",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(0)} MB`;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分钟`;
  return `${minutes} 分钟`;
}

/** 放在组件外：渲染期间调用 Date.now / process 属于副作用，React 编译器会拦 */
async function measureDatabase(): Promise<{ ok: boolean; ms: number }> {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, ms: Date.now() - startedAt };
  } catch {
    return { ok: false, ms: 0 };
  }
}

function processSnapshot() {
  return {
    uptime: process.uptime(),
    version: process.version,
    platform: process.platform,
    memory: process.memoryUsage(),
  };
}

async function HealthBoard() {
  const session = await requirePermission("system");
  const tenantId = session.tenant.id;

  const db = await measureDatabase();
  const dbOk = db.ok;
  const dbMs = db.ms;

  const [instances, pendingTasks, users, notifications, attachments] = await Promise.all([
    prisma.workflowInstance.count({ where: { tenantId } }),
    prisma.workflowTask.count({ where: { tenantId, status: "PENDING" } }),
    prisma.user.count({ where: { tenantId, status: "ACTIVE" } }),
    prisma.notification.count({ where: { tenantId } }),
    prisma.attachment.count({ where: { tenantId } }),
  ]);

  const runtime = processSnapshot();
  const memory = runtime.memory;
  const smtp = readSmtpConfig();

  const rows = [
    { label: "进程运行时长", value: formatUptime(runtime.uptime), hint: "容器重启后会归零" },
    { label: "Node 版本", value: runtime.version, hint: runtime.platform },
    { label: "常驻内存", value: formatBytes(memory.rss), hint: `堆已用 ${formatBytes(memory.heapUsed)}` },
    {
      label: "数据库",
      value: dbOk ? `正常 · ${dbMs} ms` : "连接失败",
      hint: dbOk ? "SELECT 1 往返耗时" : "检查数据库是否可连",
      danger: !dbOk,
    },
    {
      label: "邮件通道",
      value: smtp ? `已配置 · ${smtp.host}:${smtp.port}` : "未配置",
      hint: smtp ? "待办办结会发邮件" : "配置 SMTP_HOST 后生效",
    },
    {
      label: "定时任务",
      value: process.env.JOBS_TOKEN ? "已启用" : "未启用",
      hint: process.env.JOBS_TOKEN ? "超时催办每 30 分钟跑一次" : "配置 JOBS_TOKEN 后由 cron 触发",
    },
  ];

  const counters = [
    { label: "进行中流程", value: instances },
    { label: "待办任务", value: pendingTasks },
    { label: "在职成员", value: users },
    { label: "站内消息", value: notifications },
    { label: "附件", value: attachments },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="运行状态"
        description="不用登服务器就能确认的关键指标。数据在每次打开页面时实时读取。"
      />

      <section className="overflow-x-auto rounded-xl border border-line bg-background">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="w-40 px-4 py-3 text-muted">{row.label}</td>
                <td className={`px-4 py-3 font-medium ${row.danger ? "text-red-600" : ""}`}>{row.value}</td>
                <td className="px-4 py-3 text-right text-xs text-muted">{row.hint}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {counters.map((counter) => (
          <div key={counter.label} className="rounded-xl border border-line bg-background p-4">
            <p className="text-xs text-muted">{counter.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{counter.value}</p>
          </div>
        ))}
      </section>

      <p className="text-xs leading-6 text-muted">
        更细的指标（慢查询、请求量）走 <code className="rounded bg-surface px-1">/api/metrics</code>，
        需要 <code className="rounded bg-surface px-1">METRICS_TOKEN</code>；
        进程级日志在服务器 <code className="rounded bg-surface px-1">docker logs cinecloud-app</code>。
      </p>
    </div>
  );
}

export default function HealthPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/40" />}>
      <HealthBoard />
    </Suspense>
  );
}
