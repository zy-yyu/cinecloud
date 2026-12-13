"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, when, yuan, day } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Button, Card, Empty, ErrorBox, Loading, Toast } from "@/components/ui";

type OrderDetail = { filmTitle: string; startTime: string; order: { orderNo: string; payableAmount: number } };
type Screening = { screeningId: number; startTime: string; versionName: string; basePrice: number; remain: number };
type Seat = { id: number; seatNo: string; saleStatus: number; seatType: number };
type ChangePreview = { allowed: boolean; changeFee: number; priceDiff: number; payAmount: number; refundAmount: number; reason: string };

export default function ChangePage() {
  const params = useParams<{ orderNo: string }>();
  const router = useRouter();
  const orderNo = params.orderNo;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [filmId, setFilmId] = useState<number | null>(null);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [preview, setPreview] = useState<ChangePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<OrderDetail>(`/api/orders/${orderNo}`)
      .then((detail) => {
        setOrder(detail);
        return api<{ filmId: number }[]>(`/api/films?keyword=${encodeURIComponent(detail.filmTitle)}`);
      })
      .then((list) => setFilmId(list[0]?.filmId ?? null))
      .catch((err) => setError(err instanceof Error ? err.message : "订单加载失败"))
      .finally(() => setLoading(false));
  }, [orderNo]);

  useEffect(() => {
    if (!filmId) return;
    api<Screening[]>("/api/screenings", { query: { filmId, date: day(new Date()) } })
      .then(setScreenings)
      .catch(() => setScreenings([]));
  }, [filmId]);

  const selectTarget = useCallback(
    async (screeningId: number) => {
      setTargetId(screeningId);
      setPreview(null);
      try {
        const seatMap = await api<{ seats: Seat[] }>(`/api/screenings/${screeningId}/seats`);
        const free = seatMap.seats.filter((seat) => seat.saleStatus === 0);
        if (free.length === 0) {
          setToast("目标场次没有可用座位");
          return;
        }
        const result = await api<ChangePreview>("/api/after-sale/change/preview", { query: { orderNo, targetScreeningId: screeningId } });
        setPreview(result);
      } catch (err) {
        setToast(err instanceof Error ? err.message : "试算失败");
      }
    },
    [orderNo],
  );

  async function submit() {
    if (!targetId) return;
    setBusy(true);
    try {
      const seatMap = await api<{ seats: Seat[] }>(`/api/screenings/${targetId}/seats`);
      const seatIds = seatMap.seats.filter((seat) => seat.saleStatus === 0).slice(0, 1).map((seat) => seat.id);
      await api("/api/after-sale/change", { method: "POST", body: JSON.stringify({ orderNo, targetScreeningId: targetId, seatIds, reason: "观众申请改签" }) });
      setToast("改签成功");
      router.push("/audience/orders");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "改签失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title="改签" back={`/audience/tickets/${orderNo}`} />

      <div className="space-y-3 p-4">
        {loading ? <Loading text="正在加载…" /> : null}
        {error ? <ErrorBox message={error} /> : null}
        {order ? (
          <Card>
            <p className="text-sm font-semibold">{order.filmTitle}</p>
            <p className="mt-1 text-xs text-muted">原场次 {when(order.startTime)} · 实付 ¥{yuan(order.order.payableAmount)}</p>
          </Card>
        ) : null}

        {screenings.length === 0 && !loading ? <Empty title="今天没有其他可改签场次" hint="可改签同影片其他场次" /> : null}

        {screenings.map((item) => (
          <button
            key={item.screeningId}
            type="button"
            onClick={() => selectTarget(item.screeningId)}
            className={`flex w-full items-center justify-between rounded-2xl border bg-white p-4 text-left ${targetId === item.screeningId ? "border-brand" : "border-line"}`}
          >
            <div>
              <p className="font-mono text-base font-semibold">{when(item.startTime).slice(-5)}</p>
              <p className="mt-1 text-xs text-muted">{item.versionName} · 余票 {item.remain}</p>
            </div>
            <span className="font-mono text-sm text-brand">¥{yuan(item.basePrice)}</span>
          </button>
        ))}

        {preview ? (
          <Card className="space-y-2 border-brand/30 bg-brand-soft/40">
            <p className="text-sm font-semibold">改签试算</p>
            <p className="text-xs text-muted">{preview.reason}</p>
            <div className="flex justify-between text-xs"><span>改签费</span><span className="font-mono">¥{yuan(preview.changeFee)}</span></div>
            <div className="flex justify-between text-xs"><span>补差价</span><span className="font-mono">¥{yuan(preview.priceDiff)}</span></div>
            <div className="flex justify-between text-sm font-semibold"><span>应付</span><span className="font-mono text-brand">¥{yuan(preview.payAmount)}</span></div>
            <Button className="w-full" onClick={submit} disabled={busy || !preview.allowed}>确认改签</Button>
          </Card>
        ) : null}
      </div>

      <Toast message={toast} />
    </H5Shell>
  );
}
