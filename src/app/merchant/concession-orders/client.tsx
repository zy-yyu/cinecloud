"use client";

import { useCallback, useEffect, useState } from "react";
import { merchantNav } from "@/app/merchant/nav";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Order = {
  coId: number;
  orderNo: string;
  pickupCode: string;
  nickname: string;
  totalAmount: number;
  pickupStatus: number;
  pickupTime: string | null;
  payStatus: number;
  createTime: string;
  hoursLeft?: number;
  items: { productName: string; quantity: number }[];
};

const filters = [
  { value: "all", label: "全部" },
  { value: "0", label: "待取货" },
  { value: "1", label: "已取货" },
  { value: "refunded", label: "已退款" },
  { value: "expired", label: "已过期" },
];

export default function ConcessionOrdersPage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 0;
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pickup, setPickup] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!cinemaId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ total: number; list: Order[] }>("/api/merchant/concession/orders", {
        query: {
          cinemaId,
          pageNo: page,
          pageSize: 20,
          pickup: pickup === "0" || pickup === "1" ? pickup : undefined,
          refunded: pickup === "refunded" ? 1 : undefined,
          expired: pickup === "expired" ? 1 : undefined,
          from: from || undefined,
          to: to || undefined,
        },
      });
      const now = Date.now();
      setOrders(result.list.map((order) => ({ ...order, hoursLeft: Math.floor((new Date(order.createTime).getTime() + 24 * 3_600_000 - now) / 3_600_000) })));
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, pickup, page, from, to]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const waiting = orders.filter((order) => order.pickupStatus === 0).length;

  async function refund(order: Order) {
    if (!window.confirm(`退掉 ${order.orderNo}？商品库存会退回。`)) return;
    try {
      await api(`/api/merchant/concession/orders/${order.coId}/refund`, { method: "POST" });
      void load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "退款失败");
    }
  }

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">卖品订单</h2>
            <p className="mt-1 text-xs text-muted">待取货 {waiting} 单 · 提示观众出示 6 位取货码，在「卖品库存」页核销</p>
          </div>
          <div className="flex gap-2">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setPickup(item.value);
                  setPage(1);
                }}
                className={`min-h-9 rounded-xl px-3 text-xs ${pickup === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
              >
                {item.label}
              </button>
            ))}
            <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={from} onChange={(event) => setFrom(event.target.value)} />
            <span className="text-xs text-muted">至</span>
            <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={to} onChange={(event) => setTo(event.target.value)} />
            <Button variant="ghost" onClick={load}>刷新</Button>
          </div>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && orders.length === 0 ? <Empty title="没有卖品订单" hint="观众下单后会出现在这里" /> : null}

        {orders.length > 0 ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">订单号</th>
                    <th className="py-2">取货码</th>
                    <th className="py-2">会员</th>
                    <th className="py-2">商品</th>
                    <th className="py-2">金额</th>
                    <th className="py-2">状态</th>
                    <th className="py-2">下单时间</th>
                    <th className="py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.coId} className="border-t border-line">
                      <td className="py-2 font-mono">{order.orderNo}</td>
                      <td className="py-2 font-mono text-base tracking-[0.2em]">{order.pickupCode}</td>
                      <td className="py-2 text-muted">{order.nickname || "-"}</td>
                      <td className="py-2 text-muted">{order.items.map((item) => `${item.productName}×${item.quantity}`).join("、")}</td>
                      <td className="py-2 font-mono">¥{yuan(order.totalAmount)}</td>
                      <td className="py-2">
                        <Badge tone={order.payStatus === 2 || order.pickupStatus === 1 ? "4" : "2"}>
                          {order.pickupStatus === 2 ? "已过期" : order.payStatus === 2 ? "已退款" : order.pickupStatus === 1 ? "已取货" : "待取货"}
                        </Badge>
                        {order.pickupStatus === 0 && order.payStatus === 1 ? (
                          <span className={`ml-2 text-[11px] ${(order.hoursLeft ?? 0) > 0 ? "text-muted" : "text-rose-600"}`}>
                            {(order.hoursLeft ?? 0) > 0 ? `剩 ${order.hoursLeft} 小时` : "已过期"}
                          </span>
                        ) : null}
                        {order.pickupStatus === 1 && order.pickupTime ? (
                          <span className="ml-2 text-[11px] text-muted">{when(order.pickupTime)} 核销</span>
                        ) : null}
                      </td>
                      <td className="py-2 text-muted">{when(order.createTime)}</td>
                      <td className="py-2">
                        {order.payStatus === 1 && order.pickupStatus === 0 ? (
                          <button type="button" className="text-rose-600" onClick={() => refund(order)}>退款</button>
                        ) : (
                          <span className="text-muted">{order.payStatus === 2 ? "已退款" : "-"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex items-center justify-end gap-2 text-xs">
              <button type="button" className="text-muted disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
              <span className="text-muted">{page} / {Math.max(1, Math.ceil(total / 20))}</span>
              <button type="button" className="text-muted disabled:opacity-40" disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(page + 1)}>下一页</button>
            </div>
          </Card>
        ) : null}
      </div>
    </PcShell>
  );
}
