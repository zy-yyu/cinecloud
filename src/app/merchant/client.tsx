"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { merchantNav } from "@/app/merchant/nav";
import { Button, Card, Empty, ErrorBox, Loading, Sparkline, Stat, Toast, inputClass } from "@/components/ui";

type PricingRule = { ruleId: number; ruleName: string; ruleType: string; coefficient: number; timeRange: string; priority: number };

type Dashboard = {
  todayScreenings: number;
  soldSeats: number;
  totalSeats: number;
  occupancy: number;
  boxOffice: number;
  weekly: { date: string; amount: number }[];
  weeklyDays: number;
  pendingWorkOrders: number;
  reviewWorkOrders: number;
  pendingRefunds: number;
  overdueWorkOrders: number;
  abnormalOrders: number;
  screenings: { screeningId: number; title: string; hallName: string; startTime: string; soldCount: number; totalSeat: number; status: number }[];
  hourly: { hour: number; orders: number; amount: number }[];
  recentOrders: { orderNo: string; amount: number; payChannel: string; createTime: string }[];
  stockAlerts: { productId: number; name: string; stock: number; warnThreshold: number }[];
};


export default function MerchantDashboard() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const [data, setData] = useState<Dashboard | null>(null);
  const [rangeDays, setRangeDays] = useState(() => {
    if (typeof window === "undefined") return 7;
    const saved = Number(window.localStorage.getItem("cinecloud.dashboardDays"));
    return [7, 14, 30].includes(saved) ? saved : 7;
  });
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [restocking, setRestocking] = useState<number | null>(null);
  const [qr, setQr] = useState("");
  const [rules, setRules] = useState<PricingRule[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [auto, setAuto] = useState(true);

  const cinemaId = session?.cinemaId ?? 1;

  const load = useCallback(async () => {
    window.localStorage.setItem("cinecloud.dashboardDays", String(rangeDays));
    setLoading(true);
    setError(null);
    try {
      setData(await api<Dashboard>("/api/merchant/dashboard", { query: { cinemaId, days: rangeDays } }));
      const list = await api<PricingRule[]>("/api/merchant/pricing", { query: { cinemaId } });
      setRules(list);
      setDrafts(Object.fromEntries(list.map((rule) => [rule.ruleId, String(rule.coefficient)])));
    } catch (err) {
      setError(err instanceof Error ? err.message : "看板加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, rangeDays]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  // 看板每 30 秒自动刷新，值班时不用手动点
  useEffect(() => {
    if (!auto || !session) return;
    const timer = setInterval(() => void load(), 30_000);
    return () => clearInterval(timer);
  }, [auto, session, load]);

  async function saveRule(ruleId: number) {
    try {
      await api(`/api/merchant/pricing/${ruleId}`, { method: "POST", body: JSON.stringify({ coefficient: Number(drafts[ruleId]) }) });
      setToast("系数已更新，立即生效");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "保存失败");
    }
  }

  async function verify() {
    try {
      await api("/api/gate/verify", { method: "POST", body: JSON.stringify({ qrContent: qr, deviceSn: "GATE-HD-01" }) });
      setToast("核验通过");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "核验失败");
    }
  }

  const peak = Math.max(1, ...(data?.hourly.map((row) => row.amount) ?? [1]));

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={load} /> : null}

      {data ? (
        <div className="space-y-4">
          <div className="flex items-center justify-end gap-2 text-xs text-muted">
            <span>30 秒自动刷新</span>
            <button
              type="button"
              onClick={() => setAuto(!auto)}
              className={`rounded-full px-3 py-1 ${auto ? "bg-brand text-white" : "bg-surface"}`}
            >
              {auto ? "已开启" : "已关闭"}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label="今日场次" value={data.todayScreenings} onClick={() => router.push("/merchant/schedule")} />
            <Stat
              label="售出座位"
              value={`${data.soldSeats}/${data.totalSeats}`}
              hint={`上座率 ${data.occupancy}%`}
              onClick={() => router.push("/merchant/schedule")}
            />
            <Stat label="今日票房" value={`¥${yuan(data.boxOffice)}`} tone="brand" onClick={() => router.push("/merchant/orders")} />
            <Stat
              label="异常退改"
              value={data.abnormalOrders}
              tone={data.abnormalOrders > 0 ? "warn" : "default"}
              hint={data.abnormalOrders > 0 ? "点击查看退改签监控" : undefined}
              onClick={() => router.push("/merchant/aftersale")}
            />
            <Stat
              label="待处理工单"
              value={data.pendingWorkOrders}
              hint={data.overdueWorkOrders > 0 ? `${data.overdueWorkOrders} 个已超时，可补位` : "无超时工单"}
              tone={data.overdueWorkOrders > 0 ? "warn" : "default"}
              onClick={() => router.push("/merchant/work-orders")}
            />
          </div>

          <Card>
            <h2 className="mb-3 text-sm font-semibold">待办</h2>
            {data.reviewWorkOrders + data.overdueWorkOrders + data.pendingRefunds + data.stockAlerts.length === 0 ? (
              <p className="text-xs text-muted">暂无待办，一切正常</p>
            ) : (
              <div className="grid gap-2 text-xs sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "超时工单", value: data.overdueWorkOrders, href: "/merchant/work-orders", tone: "text-rose-600", priority: 0 },
                  { label: "待复核退票", value: data.pendingRefunds, href: "/merchant/aftersale", tone: "text-amber-600", priority: 1 },
                  { label: "待审核工单", value: data.reviewWorkOrders, href: "/merchant/work-orders", tone: "text-amber-600", priority: 2 },
                  { label: "库存告警", value: data.stockAlerts.length, href: "/merchant/concession", tone: "text-amber-600", priority: 3 },
                ]
                  .sort((a, b) => Number(b.value > 0) - Number(a.value > 0) || a.priority - b.priority)
                  .map((item) => (
                  <Link key={item.label} href={item.href} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 hover:bg-surface">
                    <span>{item.label}</span>
                    <span className={`font-mono ${item.value > 0 ? item.tone : "text-muted"}`}>{item.value}</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">近 {data.weeklyDays} 日票房</h2>
                {[7, 14, 30].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRangeDays(value)}
                    className={`min-h-7 rounded-lg px-2 text-[11px] ${rangeDays === value ? "bg-brand text-white" : "bg-surface text-muted"}`}
                  >
                    {value} 天
                  </button>
                ))}
              </div>
              <span className="font-mono text-sm text-brand">¥{yuan(data.weekly.reduce((sum, row) => sum + row.amount, 0))}</span>
            </div>
            <Sparkline points={data.weekly.map((row) => row.amount)} className="h-16" />
            <div className="mt-1 flex justify-between text-[10px] text-muted">
              <span>{data.weekly[0]?.date}</span>
              <span>{data.weekly[data.weekly.length - 1]?.date}</span>
            </div>
          </Card>

          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <h2 className="mb-3 text-sm font-semibold">今日场次与上座率</h2>
              {data.screenings.length === 0 ? <Empty title="今天还没有排片" /> : null}
              <div className="space-y-2">
                {data.screenings.map((item) => {
                  const ratio = item.totalSeat === 0 ? 0 : Math.round((item.soldCount / item.totalSeat) * 100);
                  return (
                    <button
                      key={item.screeningId}
                      type="button"
                      onClick={() => router.push("/merchant/schedule")}
                      className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left hover:bg-surface"
                    >
                      <span className="w-12 font-mono text-xs text-muted">{when(item.startTime).slice(-5)}</span>
                      <span className="flex-1 truncate text-sm">{item.title}</span>
                      <span className="w-24 truncate text-xs text-muted">{item.hallName}</span>
                      <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-surface sm:block">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${ratio}%` }} />
                      </div>
                      <span className="w-16 text-right font-mono text-xs">{item.soldCount}/{item.totalSeat}</span>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="whitespace-nowrap text-sm font-semibold">分时售票</h2>
                <Sparkline points={data.hourly.map((row) => row.amount)} className="w-20" />
              </div>
              <div className="flex h-40 items-end gap-1">
                {data.hourly.map((row) => (
                  <button
                    key={row.hour}
                    type="button"
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`${row.hour}:00 · ${row.orders} 单 · ¥${yuan(row.amount)}`}
                    onClick={() => router.push(`/merchant/orders?hour=${row.hour}`)}
                  >
                    <div className="w-full rounded-t bg-brand/80 hover:bg-brand" style={{ height: `${Math.max(2, Math.round((row.amount / peak) * 92))}px` }} />
                    {row.hour % 4 === 0 ? <span className="text-[10px] text-muted">{row.hour}</span> : <span className="text-[10px] opacity-0">.</span>}
                  </button>
                ))}
              </div>

              <h2 className="mb-2 mt-4 text-sm font-semibold">库存告警</h2>
              {data.stockAlerts.length === 0 ? <p className="text-xs text-muted">库存充足</p> : null}
              {data.stockAlerts.map((item) => (
                <div key={item.productId} className="flex items-center justify-between border-b border-line py-1 text-xs last:border-0">
                  <Link href="/merchant/concession" className="flex-1 truncate hover:text-brand">{item.name}</Link>
                  <span className="mx-2 text-amber-600">剩 {item.stock}（阈值 {item.warnThreshold}）</span>
                  <button
                    type="button"
                    className="shrink-0 text-brand disabled:opacity-50"
                    disabled={restocking === item.productId}
                    onClick={async () => {
                      setRestocking(item.productId);
                      try {
                        const result = await api<{ stock: number }>(`/api/merchant/concession/products/${item.productId}/restock`, {
                          method: "POST",
                          body: JSON.stringify({ quantity: 20 }),
                        });
                        setToast(`${item.name} 已补货 20 件，当前库存 ${result.stock}`);
                        void load();
                      } catch (err) {
                        setToast(err instanceof Error ? err.message : "补货失败");
                      } finally {
                        setRestocking(null);
                      }
                    }}
                  >
                    +20
                  </button>
                </div>
              ))}
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-sm font-semibold">最新订单</h2>
              {data.recentOrders.length === 0 ? <Empty title="今天还没有订单" /> : null}
              {data.recentOrders.map((order) => (
                <div key={order.orderNo} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
                  <span className="font-mono">{order.orderNo}</span>
                  <span className="text-muted">{order.payChannel}</span>
                  <span className="font-mono text-brand">¥{yuan(order.amount)}</span>
                  <span className="text-muted">{when(order.createTime)}</span>
                </div>
              ))}
            </Card>

            <Card>
              <h2 className="mb-3 text-sm font-semibold">定价系数</h2>
              <div className="space-y-2">
                {rules.map((rule) => (
                  <div key={rule.ruleId} className="flex items-center gap-2 border-b border-line py-1.5 text-xs last:border-0">
                    <span className="w-24 truncate">{rule.ruleName}</span>
                    <span className="flex-1 truncate text-muted">{rule.timeRange}</span>
                    <input
                      aria-label={`${rule.ruleName} 定价系数`}
                      className="w-20 rounded-lg border border-line px-2 py-1 text-right font-mono"
                      value={drafts[rule.ruleId] ?? ""}
                      onChange={(event) => setDrafts({ ...drafts, [rule.ruleId]: event.target.value })}
                    />
                    <button type="button" className="text-brand" onClick={() => saveRule(rule.ruleId)}>保存</button>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="mb-3 text-sm font-semibold">模拟闸机核验</h2>
              <p className="mb-2 text-xs text-muted">粘贴电子票二维码内容（ticketNo|md5），模拟扫码核验。</p>
              <textarea className={`${inputClass} min-h-20`} value={qr} onChange={(event) => setQr(event.target.value)} placeholder="T...|..." />
              <Button className="mt-2" onClick={verify} disabled={!qr.trim()}>核验</Button>
            </Card>
          </div>
        </div>
      ) : null}

      <Toast message={toast} />
    </PcShell>
  );
}
