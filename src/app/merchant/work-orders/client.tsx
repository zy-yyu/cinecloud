"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { merchantNav } from "@/app/merchant/nav";
import { api, when } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Card, Empty, ErrorBox, Loading, Toast } from "@/components/ui";

type WorkOrder = {
  woId: number;
  title: string;
  orderType: number;
  areaDesc: string;
  assignee: string;
  woStatus: number;
  planTime: string;
  finishTime: string;
  evidence: string;
  score: number;
  createTime: string;
  durationHours: number | null;
};

const STATUS: Record<number, string> = { 0: "待接单", 1: "处理中", 2: "待审核", 3: "已超时", 4: "已闭环" };

export default function WorkOrdersPage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 0;
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<number | undefined>(undefined);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const reviewRef = useRef<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!cinemaId) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await api<{ total: number; list: WorkOrder[] }>("/api/merchant/work-orders", {
        query: { cinemaId, status, pageNo: page, pageSize: 20, from: from || undefined, to: to || undefined },
      });
      setOrders(result.list);
      setTotal(result.total);
      const reviewCount = result.list.filter((order) => order.woStatus === 2).length;
      if (reviewRef.current !== null && reviewCount > reviewRef.current) setToast("有新的工单提交待审核");
      reviewRef.current = reviewCount;
    } catch (err) {
      setError(err instanceof Error ? err.message : "工单加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, page, status, from, to]);

  useEffect(() => {
    if (!session) return;
    void load();
    const timer = setInterval(() => void load(true), 30_000);
    return () => clearInterval(timer);
  }, [session, load]);

  async function review(woId: number, pass: boolean) {
    try {
      await api(`/api/staff/work-orders/${woId}/review`, { method: "POST", body: JSON.stringify({ pass }) });
      setToast(pass ? "已通过复核" : "已驳回，退回处理中");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "操作失败");
    }
  }

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <Card>
          <h2 className="text-sm font-semibold">工单管理</h2>
          <p className="mt-1 text-xs text-muted">员工提交的工单在这里复核，驳回会退回处理中</p>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && orders.length === 0 ? <Empty title="还没有工单" hint="卖品库存告警会自动生成补货工单" /> : null}

        <Card className="flex flex-wrap items-center gap-2">
          {[
            { value: undefined, label: "全部" },
            { value: 0, label: "待接单" },
            { value: 1, label: "处理中" },
            { value: 2, label: "待审核" },
            { value: 3, label: "已超时" },
            { value: 4, label: "已闭环" },
          ].map((item) => (
            <button
              key={String(item.value)}
              type="button"
              onClick={() => {
                setStatus(item.value);
                setPage(1);
              }}
              className={`min-h-9 rounded-xl px-3 text-xs ${status === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {item.label}
            </button>
          ))}
          <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={from} onChange={(event) => setFrom(event.target.value)} />
          <span className="text-xs text-muted">至</span>
          <input type="date" className="min-h-9 rounded-xl border border-line px-2 text-xs" value={to} onChange={(event) => setTo(event.target.value)} />
        </Card>

        {orders.length > 0 ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">工单</th>
                    <th className="py-2">区域</th>
                    <th className="py-2">负责人</th>
                    <th className="py-2">状态</th>
                    <th className="py-2">计划时间</th>
                    <th className="py-2">处理时长</th>
                    <th className="py-2">证据</th>
                    <th className="py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.woId} className={`border-t border-line ${order.woStatus === 3 ? "bg-rose-50/60" : ""}`}>
                      <td className="py-2">{order.title}</td>
                      <td className="py-2 text-muted">{order.areaDesc || "-"}</td>
                      <td className="py-2 text-muted">{order.assignee || "未指派"}</td>
                      <td className="py-2"><Badge tone={order.woStatus}>{STATUS[order.woStatus] ?? order.woStatus}</Badge></td>
                      <td className="py-2 text-muted">{when(order.planTime)}</td>
                      <td className="py-2 text-muted">{order.durationHours === null ? "-" : `${order.durationHours} 小时`}</td>
                      <td className="py-2">
                        {order.evidence?.startsWith("/api/files/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={order.evidence} alt="处理证据" className="h-8 w-12 rounded object-cover" />
                        ) : (
                          <span className="text-muted">{order.evidence || "-"}</span>
                        )}
                      </td>
                      <td className="py-2">
                        {order.woStatus === 2 ? (
                          <div className="flex gap-2">
                            <button type="button" className="text-brand" onClick={() => review(order.woId, true)}>通过</button>
                            <button type="button" className="text-rose-600" onClick={() => review(order.woId, false)}>驳回</button>
                          </div>
                        ) : (
                          <span className="text-muted">-</span>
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

      <Toast
        message={toast}
        action={
          toast?.includes("待审核")
            ? {
                label: "查看",
                onClick: () => {
                  setStatus(2);
                  setPage(1);
                  setToast(null);
                },
              }
            : undefined
        }
      />
    </PcShell>
  );
}
