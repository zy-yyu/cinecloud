"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, getSession, when, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { ErrorBox, Loading, Toast, Button } from "@/components/ui";

type Seat = { id: number; seatNo: string; rowNo: number; colNo: number; seatType: number; saleStatus: number; price: number };
type SeatMap = { filmTitle: string; hallName: string; versionName: string; startTime: string; basePrice: number; rowCount: number; colCount: number; seats: Seat[] };

const MAX_SEATS = 6;

export default function SeatPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const screeningId = Number(params.id);
  const [data, setData] = useState<SeatMap | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<SeatMap>(`/api/screenings/${screeningId}/seats`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "座位加载失败");
    } finally {
      setLoading(false);
    }
  }, [screeningId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedSeats = useMemo(() => data?.seats.filter((seat) => selected.includes(seat.id)) ?? [], [data, selected]);
  const total = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  // 座位图刷新后（比如锁座冲突、他人下单）把已不可选的座位从选择里剔除，避免结算时被服务端拒绝
  useEffect(() => {
    if (!data) return;
    setSelected((prev) => prev.filter((id) => data.seats.some((seat) => seat.id === id && seat.saleStatus === 0)));
  }, [data]);

  function toggle(seat: Seat) {
    if (seat.saleStatus !== 0) return;
    if (selected.includes(seat.id)) {
      setSelected(selected.filter((id) => id !== seat.id));
      return;
    }
    if (selected.length >= MAX_SEATS) {
      setToast(`单次最多选择 ${MAX_SEATS} 个座位`);
      return;
    }
    setSelected([...selected, seat.id]);
  }

  async function lockSeats() {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    if (selected.length === 0) {
      setToast("请先选择座位");
      return;
    }
    try {
      const lock = await api<{ expireAt: string }>("/api/seats/lock", { method: "POST", body: JSON.stringify({ screeningId, seatIds: selected }) });
      const expire = new Date(lock.expireAt).getTime();
      router.push(`/audience/checkout?screeningId=${screeningId}&ids=${selected.join(",")}&exp=${expire}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "锁座失败");
      void load();
    }
  }

  const rows = useMemo(() => {
    if (!data) return [];
    const map = new Map<number, Seat[]>();
    for (const seat of data.seats) {
      const list = map.get(seat.rowNo) ?? [];
      list.push(seat);
      map.set(seat.rowNo, list);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([rowNo, seats]) => ({ rowNo, seats: seats.sort((a, b) => a.colNo - b.colNo) }));
  }, [data]);

  return (
    <H5Shell nav={false}>
      <H5Header title={data ? `${data.filmTitle} · ${data.hallName}` : "选座"} back="/audience" />

      {loading ? <div className="p-4"><Loading text="正在加载座位图…" /></div> : null}
      {error ? <div className="p-4"><ErrorBox message={error} onRetry={load} /></div> : null}

      {data ? (
        <>
          <div className="px-4 py-3 text-xs text-muted">
            {when(data.startTime)} · {data.versionName} · 单座 ¥{yuan(data.basePrice)} 起 · 余票 {data.seats.filter((seat) => seat.saleStatus === 0).length}
          </div>

          <div className="mx-4 rounded-2xl bg-white p-4">
            <p className="mb-3 text-center text-xs text-muted">银幕</p>
            <div className="mx-auto mb-5 h-1.5 w-3/4 rounded-full bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200" />

            <div className="flex flex-col gap-1">
              {rows.map((row) => (
                <div key={row.rowNo} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${row.seats.length}, minmax(0, 1fr))` }}>
                  {row.seats.map((seat) => {
                    const active = selected.includes(seat.id);
                    const sold = seat.saleStatus === 2;
                    const locked = seat.saleStatus === 1;
                    const base = sold ? "bg-slate-200 text-slate-400" : locked ? "bg-amber-100 text-amber-500" : seat.seatType === 3 ? "bg-violet-100 text-violet-700" : seat.seatType === 2 ? "bg-sky-100 text-sky-700" : "bg-surface text-muted";
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={sold || locked}
                        onClick={() => toggle(seat)}
                        className={`flex aspect-square items-center justify-center rounded-md text-[10px] ${active ? "bg-brand text-white" : base}`}
                        title={`${seat.seatNo} ¥${yuan(seat.price)}`}
                      >
                        {seat.colNo}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[11px] text-muted">
              <span className="flex items-center gap-1"><i className="size-3 rounded bg-surface ring-1 ring-line" />空闲</span>
              <span className="flex items-center gap-1"><i className="size-3 rounded bg-sky-100" />黄金座</span>
              <span className="flex items-center gap-1"><i className="size-3 rounded bg-violet-100" />VIP 座</span>
              <span className="flex items-center gap-1"><i className="size-3 rounded bg-amber-100" />锁定</span>
              <span className="flex items-center gap-1"><i className="size-3 rounded bg-slate-200" />已售</span>
            </div>
          </div>

          <div className="fixed bottom-0 left-1/2 z-20 w-full max-w-[390px] -translate-x-1/2 border-t border-line bg-white p-3">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1 pr-3 text-xs text-muted">
                <p className="flex items-center gap-2">
                  <span>已选 {selected.length} 座</span>
                  {selected.length > 0 ? (
                    <button type="button" className="text-[11px] text-brand" onClick={() => setSelected([])}>清空</button>
                  ) : null}
                </p>
                {selected.length > 0 ? (
                  <p className="mt-0.5 truncate">{selectedSeats.map((seat) => `${seat.seatNo} ¥${yuan(seat.price)}`).join("、")}</p>
                ) : null}
                <p className="mt-1 font-mono text-base font-semibold text-brand">¥{yuan(total)}</p>
              </div>
              <Button onClick={lockSeats} disabled={selected.length === 0}>去结算</Button>
            </div>
          </div>
          <div className="h-24" />
        </>
      ) : null}

      <Toast message={toast} tone="error" />
    </H5Shell>
  );
}
