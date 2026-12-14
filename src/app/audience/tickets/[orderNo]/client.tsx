"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { api, when, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Badge, Button, Card, ErrorBox, Loading, Toast } from "@/components/ui";

type Ticket = { ticketNo: string; qrContent: string; ticketStatus: number; validFrom: string; validTo: string; seatNo: string };
type OrderDetail = {
  order: { orderNo: string; orderStatus: number; payableAmount: number; createTime: string };
  tickets: Ticket[];
  filmTitle: string;
  hallName: string;
  cinemaName: string;
  cinemaAddress: string;
  cinemaPhone: string;
  startTime: string;
  versionName: string;
};

type RefundPreview = { allowed: boolean; hoursBefore: number; feeRate: number; refundFee: number; refundAmount: number; reason: string; arrivalDays: string };

export default function TicketPage() {
  const params = useParams<{ orderNo: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justPaid = searchParams.get("paid") === "1";
  const orderNo = params.orderNo;

  const [data, setData] = useState<OrderDetail | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [refund, setRefund] = useState<RefundPreview | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await api<OrderDetail>(`/api/orders/${orderNo}`);
      setData(detail);
      const map: Record<string, string> = {};
      for (const ticket of detail.tickets) {
        map[ticket.ticketNo] = await QRCode.toDataURL(ticket.qrContent, { width: 220, margin: 1 });
      }
      setCodes(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "电子票加载失败");
    } finally {
      setLoading(false);
    }
  }, [orderNo]);

  useEffect(() => {
    void load();
  }, [load]);

  async function previewRefund() {
    try {
      setRefund(await api<RefundPreview>(`/api/after-sale/refund/preview`, { query: { orderNo } }));
    } catch (err) {
      setToast(err instanceof Error ? err.message : "试算失败");
    }
  }

  async function submitRefund() {
    setBusy(true);
    try {
      await api("/api/after-sale/refund", { method: "POST", body: JSON.stringify({ orderNo, reason: "观众申请退票" }) });
      setRefund(null);
      setToast("退票成功，款项 1 个工作日内原路退回");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "退票失败");
    } finally {
      setBusy(false);
    }
  }

  async function payNow() {
    try {
      await api(`/api/orders/${orderNo}/pay`, { method: "POST", body: JSON.stringify({ payChannel: "WECHAT" }) });
      setToast("支付成功，电子票已生成");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "支付失败");
    }
  }

  async function simulateGate() {
    if (!data?.tickets[0]) return;
    try {
      await api("/api/gate/verify", {
        method: "POST",
        body: JSON.stringify({ qrContent: data.tickets[0].qrContent, deviceSn: "GATE-HD-01" }),
      });
      setToast("核验通过，闸门已开启");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "核验失败");
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title="电子票" back="/audience/orders" />

      {justPaid ? (
        <div className="mx-4 mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">支付成功，电子票已生成，凭二维码入场</div>
      ) : null}

      {loading ? <div className="p-4"><Loading text="正在出票…" /></div> : null}
      {error ? <div className="p-4"><ErrorBox message={error} onRetry={load} /></div> : null}

      {data ? (
        <div className="space-y-3 p-4">
          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-base font-semibold">{data.filmTitle}</p>
                <p className="mt-1 text-xs text-muted">{data.hallName} · {data.versionName} · {when(data.startTime)}</p>
                {data.cinemaName ? (
                  <p className="mt-1 text-xs text-muted">
                    {data.cinemaName} · {data.cinemaAddress}
                    {data.cinemaPhone ? (
                      <>
                        {" · "}
                        <a href={`tel:${data.cinemaPhone}`} className="text-brand underline">{data.cinemaPhone}</a>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>
              <Badge tone={data.order.orderStatus}>{data.order.orderStatus === 2 ? "已出票" : data.order.orderStatus === 4 ? "已退款" : "待支付"}</Badge>
            </div>
          </Card>

          {data.order.orderStatus === 0 ? (
            <Button onClick={payNow}>继续支付 ¥{yuan(data.order.payableAmount)}</Button>
          ) : null}

          {data.tickets.map((ticket) => (
            <Card key={ticket.ticketNo} className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={codes[ticket.ticketNo]} alt="二维码" className="size-[180px]" />
              <p className="font-mono text-sm">{ticket.ticketNo}</p>
              <p className="text-xs text-muted">{ticket.seatNo} · 入场 {when(ticket.validFrom)} 前 15 分钟开放</p>
              <p className="text-center text-[11px] text-muted">有效期至 {when(ticket.validTo)} · {ticket.ticketStatus === 1 ? "已核验" : ticket.ticketStatus === 2 ? "已作废" : "待入场"}</p>
            </Card>
          ))}

          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={previewRefund}>退票</Button>
            <Button variant="ghost" onClick={() => router.push(`/audience/change/${orderNo}`)}>改签</Button>
          </div>
          <Button variant="ghost" onClick={simulateGate}>模拟扫码核验</Button>
          <p className="text-center text-xs text-muted">票价合计 ¥{yuan(data.order.payableAmount)}</p>

          {refund ? (
            <Card className="space-y-2 border-amber-200 bg-amber-50">
              <p className="text-sm font-semibold">退票试算</p>
              <p className="text-xs text-muted">{refund.reason}</p>
              <p className="text-xs">手续费 ¥{yuan(refund.refundFee)} · 实退 <span className="font-semibold text-brand">¥{yuan(refund.refundAmount)}</span></p>
              <div className="flex gap-2">
                <Button onClick={submitRefund} disabled={busy || !refund.allowed}>确认退票</Button>
                <Button variant="ghost" onClick={() => setRefund(null)}>取消</Button>
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}

      <Toast message={toast} />
    </H5Shell>
  );
}
