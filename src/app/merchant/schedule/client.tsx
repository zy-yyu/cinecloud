"use client";

import { useCallback, useEffect, useState } from "react";
import { api, when } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Button, Card, Empty, ErrorBox, Loading, Toast } from "@/components/ui";

type Row = { screeningId: number; startTime: string; endTime: string; title: string; hallName: string; versionName: string; soldCount: number; totalSeat: number; status: number };
type Draft = {
  planDate: string;
  algorithm: string;
  halls: { hallId: number; hallName: string; rowCount: number; colCount: number }[];
  suggestion: { hallId: number; hallName: string; slots: { hour: number; film: string; filmId: number }[] }[];
  slots: number[];
};

const nav = [
  { href: "/merchant", label: "销控看板" },
  { href: "/merchant/schedule", label: "智能排片" },
  { href: "/merchant/aftersale", label: "退改签监控" },
];

export default function SchedulePage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 1;
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<Row[]>("/api/merchant/schedule", { query: { cinemaId, date } }));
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
    <PcShell title="影院运营端" items={nav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center gap-3">
          <input type="date" className="min-h-11 rounded-xl border border-line px-3 text-sm" value={date} onChange={(event) => setDate(event.target.value)} />
          <Button variant="ghost" onClick={load}>刷新</Button>
          <Button onClick={generate}>生成智能排片草案</Button>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {!loading && rows.length === 0 ? <Empty title="当天没有场次" hint="可以先生成排片草案" /> : null}

        {rows.length > 0 ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">日期 {date} 的排片时间轴</h2>
            <div className="space-y-2">
              {rows.map((row) => (
                <div key={row.screeningId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                  <span className="w-24 font-mono text-xs text-muted">{when(row.startTime).slice(-5)} - {when(row.endTime).slice(-5)}</span>
                  <span className="w-28 truncate text-xs text-muted">{row.hallName}</span>
                  <span className="flex-1 truncate text-sm">{row.title}</span>
                  <span className="text-xs text-muted">{row.versionName}</span>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-surface">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${row.totalSeat === 0 ? 0 : Math.round((row.soldCount / row.totalSeat) * 100)}%` }} />
                  </div>
                  <span className="w-16 text-right font-mono text-xs">{row.soldCount}/{row.totalSeat}</span>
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
      </div>

      <Toast message={toast} />
    </PcShell>
  );
}
