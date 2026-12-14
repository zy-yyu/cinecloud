"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getSession, when, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Badge, Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Order = {
  coId: number;
  orderNo: string;
  pickupCode: string;
  totalAmount: number;
  pickupStatus: number;
  pickupTime: string | null;
  payStatus: number;
  createTime: string;
  cinemaName: string;
  cinemaAddress: string;
  cinemaPhone: string;
  items: { productName: string; quantity: number; unitPrice: number }[];
};

export default function SnacksPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<(Order & { hoursLeft: number })[]>([]);
  const [tab, setTab] = useState<"all" | "pending" | "picked" | "invalid">("all");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    api<Order[]>("/api/concession/orders")
      .then((list) => {
        const now = Date.now();
        setOrders(list.map((order) => ({ ...order, hoursLeft: Math.floor((new Date(order.createTime).getTime() + 24 * 3_600_000 - now) / 3_600_000) })));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"))
      .finally(() => setLoading(false));
  }, [router]);

  const shown = orders.filter((order) => {
    if (tab === "all") return true;
    if (tab === "pending") return order.pickupStatus === 0 && order.payStatus === 1;
    if (tab === "picked") return order.pickupStatus === 1;
    return order.pickupStatus === 2 || order.payStatus === 2;
  });

  return (
    <H5Shell nav={false}>
      <H5Header title="我的卖品" back="/audience/member" />

      <div className="space-y-3 p-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} /> : null}
        <div className="flex gap-2">
          {[
            { value: "all", label: "全部" },
            { value: "pending", label: "待取货" },
            { value: "picked", label: "已取货" },
            { value: "invalid", label: "已失效" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value as typeof tab)}
              className={`min-h-9 flex-1 rounded-xl text-xs ${tab === item.value ? "bg-brand text-white" : "bg-white text-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {orders.length > 0 ? (
          <p className="px-1 text-xs text-muted">
            待取货 {orders.filter((order) => order.pickupStatus === 0 && order.payStatus === 1).length} 单 · 已取货{" "}
            {orders.filter((order) => order.pickupStatus === 1).length} 单 · 共 {orders.length} 单
          </p>
        ) : null}

        {!loading && orders.length === 0 ? <Empty title="还没有买过卖品" hint="卖品可在影城卖品区购买" /> : null}
        {!loading && orders.length > 0 && shown.length === 0 ? <Empty title="该状态下没有订单" hint="切换到「全部」看看" /> : null}

        {shown.map((order) => (
          <Card key={order.coId} className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold">{order.items.map((item) => item.productName).join("、")}</p>
                <p className="mt-1 text-xs text-muted">{when(order.createTime)} · {order.items.reduce((sum, item) => sum + item.quantity, 0)} 件</p>
              </div>
              <div className="text-right">
                <Badge tone={order.pickupStatus === 1 || order.payStatus === 2 ? "4" : "2"}>
                  {order.pickupStatus === 2 ? "已过期" : order.payStatus === 2 ? "已退款" : order.pickupStatus === 1 ? "已取货" : "待取货"}
                </Badge>
                {order.pickupStatus === 1 && order.pickupTime ? (
                  <p className="mt-1 text-[10px] text-muted">{when(order.pickupTime)} 核销</p>
                ) : null}
              </div>
            </div>

            {order.pickupStatus === 0 && order.payStatus === 1 ? (
              <div className="rounded-2xl bg-brand-soft py-3 text-center">
                <p className="text-xs text-brand">{order.hoursLeft > 0 ? `凭取货码到卖品区取货（${order.hoursLeft} 小时内有效）` : "取货码已过期，请联系影城"}</p>
                <p className="mt-1 font-mono text-2xl tracking-[0.35em] text-brand">{order.pickupCode}</p>
                <p className="mt-2 text-[11px] text-brand">
                  取货地点：{order.cinemaName} · {order.cinemaAddress}
                  {order.cinemaPhone ? (
                    <>
                      {" · "}
                      <a href={`tel:${order.cinemaPhone}`} className="underline">{order.cinemaPhone}</a>
                    </>
                  ) : null}
                </p>
                <button
                  type="button"
                  className="mt-1 text-[11px] text-brand underline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(order.pickupCode);
                      setCopied(order.coId);
                      setTimeout(() => setCopied(null), 2000);
                    } catch {
                      setCopied(null);
                    }
                  }}
                >
                  {copied === order.coId ? "已复制" : "复制取货码"}
                </button>
              </div>
            ) : null}

            <p className="text-right font-mono text-sm text-brand">¥{yuan(order.totalAmount)}</p>
            {order.pickupStatus === 2 ? (
              <p className="text-right text-[11px] text-muted">超过 24 小时未取货，已自动退款并退回库存</p>
            ) : order.payStatus === 2 ? (
              <p className="text-right text-[11px] text-muted">订单已退款</p>
            ) : null}
          </Card>
        ))}
      </div>
    </H5Shell>
  );
}
