"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { merchantNav } from "@/app/merchant/nav";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Stat } from "@/components/ui";

type Order = {
  order_no: string;
  nickname: string;
  payable_amount: number;
  order_status: number;
  pay_channel: string | null;
  create_time: string;
  title: string;
};

const CHANNEL: Record<string, string> = { WECHAT: "微信", ALIPAY: "支付宝", BALANCE: "储值卡" };

const STATUS: Record<number, string> = { 0: "待支付", 2: "已出票", 4: "已退款", 5: "已关闭", 6: "已改签" };

const channels = [
  { value: undefined, label: "全部渠道" },
  { value: "WECHAT", label: "微信" },
  { value: "ALIPAY", label: "支付宝" },
  { value: "BALANCE", label: "储值卡" },
];

const filters = [
  { value: undefined, label: "全部" },
  { value: 0, label: "待支付" },
  { value: 2, label: "已出票" },
  { value: 4, label: "已退款" },
  { value: 5, label: "已关闭" },
];

export default function MerchantOrdersPage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 0;
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<number | undefined>(undefined);
  const [channel, setChannel] = useState<string | undefined>(undefined);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filmId, setFilmId] = useState<number | undefined>(undefined);
  const searchParams = useSearchParams();
  const router = useRouter();
  const hourParam = searchParams.get("hour");
  const hour = hourParam !== null && /^\d{1,2}$/.test(hourParam) ? Number(hourParam) : undefined;
  const [films, setFilms] = useState<{ filmId: number; title: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!cinemaId) return;
    setLoading(true);
    setError(null);
    try {
      setOrders(await api<Order[]>("/api/merchant/orders", { query: { cinemaId, status, channel, filmId, hour, from: from || undefined, to: to || undefined } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "订单加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, status, channel, filmId, hour, from, to]);

  useEffect(() => {
    if (!session) return;
    void load();
    api<{ filmId: number; title: string }[]>("/api/merchant/films").then(setFilms).catch(() => setFilms([]));
  }, [session, load]);

  // 值班时每 30 秒刷新
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => void load(), 30_000);
    return () => clearInterval(timer);
  }, [session, load]);

  const total = orders.filter((order) => order.order_status === 2).reduce((sum, order) => sum + Number(order.payable_amount), 0);
  const paidCount = orders.filter((order) => order.order_status === 2).length;

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="当前列表" value={orders.length} hint="最近 100 笔" />
          <Stat label="已出票" value={paidCount} />
          <Stat label="已出票金额" value={`¥${yuan(total)}`} tone="brand" />
        </div>

        <Card className="flex flex-wrap items-center gap-2">
          {filters.map((item) => (
            <button
              key={String(item.value)}
              type="button"
              onClick={() => setStatus(item.value)}
              className={`min-h-9 rounded-xl px-3 text-xs ${status === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {item.label}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-line" />
          {channels.map((item) => (
            <button
              key={String(item.value)}
              type="button"
              onClick={() => setChannel(item.value)}
              className={`min-h-9 rounded-xl px-3 text-xs ${channel === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {item.label}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-line" />
          <select
            className="min-h-9 rounded-xl border border-line px-2 text-xs"
            value={filmId ?? ""}
            onChange={(event) => setFilmId(event.target.value ? Number(event.target.value) : undefined)}
          >
            <option value="">全部影片</option>
            {films.map((film) => (
              <option key={film.filmId} value={film.filmId}>{film.title}</option>
            ))}
          </select>
          <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={from} onChange={(event) => setFrom(event.target.value)} />
          <span className="text-xs text-muted">至</span>
          <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={to} onChange={(event) => setTo(event.target.value)} />
          {hour !== undefined ? (
            <span className="flex items-center gap-1 rounded-xl bg-brand-soft px-2 py-1 text-xs text-brand">
              只看 {hour}:00 下单
              <button type="button" onClick={() => router.replace("/merchant/orders")} aria-label="清除时段筛选">×</button>
            </span>
          ) : null}
          <Button variant="ghost" onClick={load}>刷新</Button>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && orders.length === 0 ? <Empty title="没有符合条件的订单" /> : null}

        {orders.length > 0 ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">订单号</th>
                    <th className="py-2">影片</th>
                    <th className="py-2">会员</th>
                    <th className="py-2">金额</th>
                    <th className="py-2">渠道</th>
                    <th className="py-2">状态</th>
                    <th className="py-2">下单时间</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.order_no} className="border-t border-line">
                      <td className="py-2 font-mono">{order.order_no}</td>
                      <td className="py-2">{order.title}</td>
                      <td className="py-2 text-muted">{order.nickname || "-"}</td>
                      <td className="py-2 font-mono">¥{yuan(order.payable_amount)}</td>
                      <td className="py-2 text-muted">{CHANNEL[order.pay_channel ?? ""] ?? "-"}</td>
                      <td className="py-2"><Badge tone={order.order_status}>{STATUS[order.order_status] ?? order.order_status}</Badge></td>
                      <td className="py-2 text-muted">{when(order.create_time)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
      </div>
    </PcShell>
  );
}
