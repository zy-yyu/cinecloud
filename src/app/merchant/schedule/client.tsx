"use client";

import { useCallback, useEffect, useState } from "react";
import { localDate } from "@/lib/time";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { merchantNav } from "@/app/merchant/nav";
import { Button, Card, Empty, ErrorBox, Loading, Toast, Badge } from "@/components/ui";

type Row = {
  screeningId: number;
  startTime: string;
  endTime: string;
  title: string;
  hallName: string;
  versionName: string;
  basePrice: number;
  soldCount: number;
  totalSeat: number;
  status: number;
  cancellable?: boolean;
};
type Draft = {
  planDate: string;
  algorithm: string;
  halls: { hallId: number; hallName: string; rowCount: number; colCount: number }[];
  suggestion: { hallId: number; hallName: string; slots: { hour: number; film: string; filmId: number }[] }[];
  slots: number[];
};


const quickDates = [0, 1, 2].map((offset) => {
  const target = new Date();
  target.setDate(target.getDate() + offset);
  return { offset, value: localDate(target) };
});

export default function SchedulePage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 1;
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [date, setDate] = useState(localDate());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [hallFilter, setHallFilter] = useState("all");
  const [filmFilter, setFilmFilter] = useState("all");
  const [priceLogs, setPriceLogs] = useState<{ logId: number; title: string; oldPrice: number; newPrice: number; operator: string; createTime: string }[]>([]);
  const halls = [...new Set(rows.map((row) => row.hallName))];
  const filmsInRows = [...new Set(rows.map((row) => row.title))];
  const visibleRows = rows.filter(
    (row) => (hallFilter === "all" || row.hallName === hallFilter) && (filmFilter === "all" || row.title === filmFilter),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api<Row[]>("/api/merchant/schedule", { query: { cinemaId, date } });
      setPrices(Object.fromEntries(list.map((row) => [row.screeningId, String(row.basePrice ?? "")])));
      const now = Date.now();
      setPriceLogs(await api<typeof priceLogs>("/api/merchant/price-logs", { query: { cinemaId } }));
      setRows(list.map((row) => ({ ...row, cancellable: row.status === 1 && new Date(row.startTime).getTime() > now })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "排片加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, date]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function confirmDraft() {
    if (!draft) return;
    const slots = draft.suggestion.flatMap((hall) =>
      hall.slots.map((slot) => ({
        hallId: hall.hallId,
        filmId: slot.filmId,
        startTime: `${draft.planDate} ${String(slot.hour).padStart(2, "0")}:00:00`,
      })),
    ).filter((slot) => slot.filmId > 0);

    try {
      const result = await api<{ created: number[] }>("/api/merchant/schedule/confirm", {
        method: "POST",
        body: JSON.stringify({ cinemaId, slots }),
      });
      setToast(`已落库 ${result.created.length} 场，冲突场次会被跳过`);
      setDraft(null);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "确认失败");
    }
  }

  async function cancelScreening(screeningId: number, title: string) {
    if (!window.confirm(`取消「${title}」这一场？已售票将全额退款。`)) return;
    try {
      const result = await api<{ refunded: number; refundAmount: number }>(`/api/merchant/screenings/${screeningId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "影院设备或排片调整" }),
      });
      setToast(`已取消，退票 ${result.refunded} 笔，合计 ¥${result.refundAmount.toFixed(2)}`);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "取消失败");
    }
  }

  async function savePrice(screeningId: number) {
    try {
      const result = await api<{ updatedSeats: number }>(`/api/merchant/screenings/${screeningId}/price`, {
        method: "POST",
        body: JSON.stringify({ basePrice: Number(prices[screeningId]) }),
      });
      setToast(`已改价，${result.updatedSeats} 个未售座位同步更新`);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "改价失败");
    }
  }

  async function generate() {
    try {
      const data = await api<Draft>("/api/merchant/schedule/draft", { query: { cinemaId } });
      setDraft(data);
      setToast("已生成排片草案，确认后由排片员落库");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "生成失败");
    }
  }

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center gap-3">
          <input type="date" className="min-h-11 rounded-xl border border-line px-3 text-sm" value={date} onChange={(event) => setDate(event.target.value)} />
          {quickDates.map((item) => (
            <button
              key={item.offset}
              type="button"
              onClick={() => setDate(item.value)}
              className={`min-h-9 rounded-xl px-3 text-xs ${date === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {item.offset === 0 ? "今天" : item.offset === 1 ? "明天" : "后天"}
            </button>
          ))}
          <Button variant="ghost" onClick={load}>刷新</Button>
          <Button onClick={generate}>生成智能排片草案</Button>
          <select
            className="min-h-9 rounded-xl border border-line px-2 text-xs"
            value={filmFilter}
            onChange={(event) => setFilmFilter(event.target.value)}
          >
            <option value="all">全部影片</option>
            {filmsInRows.map((title) => (
              <option key={title} value={title}>{title}</option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHallFilter("all")}
              className={`min-h-9 rounded-xl px-3 text-xs ${hallFilter === "all" ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              全部影厅
            </button>
            {halls.map((hallName) => (
              <button
                key={hallName}
                type="button"
                onClick={() => setHallFilter(hallName)}
                className={`min-h-9 rounded-xl px-3 text-xs ${hallFilter === hallName ? "bg-brand text-white" : "bg-surface text-muted"}`}
              >
                {hallName}
              </button>
            ))}
          </div>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {!loading && rows.length === 0 ? <Empty title="当天没有场次" hint="可以先生成排片草案" /> : null}

        {rows.length > 0 ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">日期 {date} 的排片时间轴</h2>
            <div className="space-y-2">
              {visibleRows.length === 0 ? <p className="text-xs text-muted">该影厅当天没有场次</p> : null}
              {visibleRows.map((row) => (
                <div key={row.screeningId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                  <span className="w-24 font-mono text-xs text-muted">{when(row.startTime).slice(-5)} - {when(row.endTime).slice(-5)}</span>
                  <span className="w-28 truncate text-xs text-muted">{row.hallName}</span>
                  <span className="flex-1 truncate text-sm">{row.title}</span>
                  <span className="text-xs text-muted">{row.versionName}</span>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-surface">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${row.totalSeat === 0 ? 0 : Math.round((row.soldCount / row.totalSeat) * 100)}%` }} />
                  </div>
                  <span className="w-16 text-right font-mono text-xs">{row.soldCount}/{row.totalSeat}</span>
                  {row.totalSeat > 0 && row.soldCount >= row.totalSeat ? <Badge tone="3">满场</Badge> : null}
                  <span className="flex items-center gap-1">
                    <span className="text-xs text-muted">¥</span>
                    <button
                      type="button"
                      className="text-[11px] text-muted disabled:opacity-40"
                      disabled={!row.cancellable}
                      onClick={() => {
                        const current = Number(prices[row.screeningId] ?? row.basePrice) || row.basePrice;
                        setPrices({ ...prices, [row.screeningId]: String(Math.max(1, current - 5)) });
                      }}
                    >
                      −5
                    </button>
                    <input
                      className="w-14 rounded-lg border border-line px-1.5 py-0.5 text-right font-mono text-xs"
                      value={prices[row.screeningId] ?? ""}
                      disabled={!row.cancellable}
                      onChange={(event) => setPrices({ ...prices, [row.screeningId]: event.target.value })}
                    />
                    <button
                      type="button"
                      className="text-[11px] text-muted disabled:opacity-40"
                      disabled={!row.cancellable}
                      onClick={() => {
                        const current = Number(prices[row.screeningId] ?? row.basePrice) || row.basePrice;
                        setPrices({ ...prices, [row.screeningId]: String(Math.min(999, current + 5)) });
                      }}
                    >
                      +5
                    </button>
                    {row.cancellable ? (
                      <button type="button" className="text-xs text-brand" onClick={() => savePrice(row.screeningId)}>改价</button>
                    ) : null}
                  </span>
                  {row.cancellable ? (
                    <button type="button" className="text-xs text-rose-600" onClick={() => cancelScreening(row.screeningId, row.title)}>
                      取消
                    </button>
                  ) : (
                    <span className="text-xs text-muted">{row.status === 1 ? "" : "已取消"}</span>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {draft ? (
          <Card>
            <h2 className="text-sm font-semibold">排片草案</h2>
            <p className="mt-1 text-xs text-muted">{draft.algorithm} · 计划日期 {draft.planDate}</p>
            <div className="mt-3 flex gap-2">
              <Button onClick={confirmDraft}>确认草案并落库</Button>
              <Button variant="ghost" onClick={() => setDraft(null)}>放弃</Button>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {draft.suggestion.map((hall) => (
                <div key={hall.hallName} className="rounded-xl border border-line p-3">
                  <p className="text-sm font-medium">{hall.hallName}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {hall.slots.map((slot) => (
                      <span key={slot.hour} className="rounded-lg bg-brand-soft px-2 py-1 text-[11px] text-brand">
                        {slot.hour}:00 {slot.film}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {priceLogs.length > 0 ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">最近改价</h2>
            <div className="space-y-1.5">
              {priceLogs.map((log) => (
                <div key={log.logId} className="flex items-center justify-between text-xs">
                  <span className="text-muted">{when(log.createTime)} · {log.title} · {log.operator}</span>
                  <span className="font-mono">
                    ¥{yuan(log.oldPrice)} → <span className="text-brand">¥{yuan(log.newPrice)}</span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>

      <Toast message={toast} />
    </PcShell>
  );
}
