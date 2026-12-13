"use client";

import { useCallback, useEffect, useState } from "react";
import { api, downloadCsv, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { adminNav } from "@/app/admin/nav";
import { Button, Card, Empty, ErrorBox, Loading, Sparkline, Stat } from "@/components/ui";

type Analytics = {
  daily: { date: string; orders: number; amount: number }[];
  films: { title: string; tickets: number; amount: number }[];
  channels: { channel: string; orders: number; amount: number }[];
  occupancy: { average: number; list: { screeningId: number; occupancy: number }[] };
};


export default function AnalyticsPage() {
  const session = useSessionGuard("/admin/login", [9]);
  const [data, setData] = useState<Analytics | null>(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<Analytics>("/api/admin/analytics", { query: { days } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "分析加载失败");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const peak = Math.max(1, ...(data?.daily.map((row) => row.amount) ?? [1]));
  const total = data?.daily.reduce((sum, row) => sum + row.amount, 0) ?? 0;

  return (
    <PcShell title="平台总后台" items={adminNav}>
      <div className="space-y-4">
        <Card className="flex items-center gap-3">
          <span className="text-sm text-muted">统计区间</span>
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                await downloadCsv(`/api/admin/export?type=orders&days=${days}`, `订单_${days}天.csv`);
              } catch (err) {
                setError(err instanceof Error ? err.message : "导出失败");
              }
            }}
          >
            导出订单 CSV
          </Button>
          {[7, 14, 30].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setDays(value)}
              className={`min-h-9 rounded-xl px-3 text-xs ${days === value ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              近 {value} 天
            </button>
          ))}
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {data ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="区间票房" value={`¥${yuan(total)}`} tone="brand" />
              <Stat label="平均上座率" value={`${data.occupancy.average}%`} />
              <Stat label="影片数" value={data.films.length} />
            </div>

            <Card>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold">每日票房趋势</h2>
                <Sparkline points={data.daily.map((row) => row.amount)} className="w-32" />
              </div>
              <div className="flex h-44 items-end gap-1.5">
                {data.daily.map((row) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${row.date} · ${row.orders} 单 · ¥${yuan(row.amount)}`}>
                    <div className="w-full rounded-t bg-brand/80" style={{ height: `${Math.max(3, Math.round((row.amount / peak) * 130))}px` }} />
                    <span className="text-[10px] text-muted">{row.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <h2 className="mb-3 text-sm font-semibold">影片排行</h2>
                {data.films.length === 0 ? <Empty title="区间内暂无数据" /> : null}
                {data.films.map((film, index) => (
                  <div key={film.title} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
                    <span className="w-5 text-muted">{index + 1}</span>
                    <span className="flex-1 truncate">{film.title}</span>
                    <span className="w-14 text-right text-muted">{film.tickets} 张</span>
                    <span className="w-20 text-right font-mono text-brand">¥{yuan(film.amount)}</span>
                  </div>
                ))}
              </Card>

              <Card>
                <h2 className="mb-3 text-sm font-semibold">渠道占比</h2>
                {data.channels.map((channel) => {
                  const ratio = total === 0 ? 0 : Math.round((channel.amount / total) * 100);
                  return (
                    <div key={channel.channel} className="mb-2 last:mb-0">
                      <div className="flex justify-between text-xs">
                        <span>{channel.channel}</span>
                        <span className="text-muted">¥{yuan(channel.amount)} · {ratio}%</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${ratio}%` }} />
                      </div>
                    </div>
                  );
                })}
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </PcShell>
  );
}
