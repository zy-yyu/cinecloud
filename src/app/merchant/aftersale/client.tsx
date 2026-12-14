"use client";

import { useCallback, useEffect, useState } from "react";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { merchantNav } from "@/app/merchant/nav";
import { Card, Empty, ErrorBox, Loading, Stat } from "@/components/ui";

type Aftersale = {
  refundCount: number;
  refundFee: number;
  changeCount: number;
  abnormalAccounts: { orderNo: string; count: number }[];
  refunds: { refundId: number; auditStatus: number; refundNo: string; orderNo: string; hoursBefore: number; feeRate: number; refundFee: number; refundAmount: number; applyTime: string }[];
  changes: { changeId: number; orderNo: string; fee: number; status: number; applyTime: string }[];
};


export default function AftersalePage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 1;
  const [data, setData] = useState<Aftersale | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setData(await api<Aftersale>("/api/merchant/aftersale", { query: { cinemaId, from: from || undefined, to: to || undefined } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, from, to]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function auditRefund(refundId: number, pass: boolean) {
    if (!window.confirm(pass ? "确认通过该退票？将立即退款并作废电子票。" : "确认驳回该退票？订单会保持已出票。")) return;
    try {
      await api(`/api/merchant/refunds/${refundId}/audit`, { method: "POST", body: JSON.stringify({ pass }) });
      setData((current) => (current ? { ...current, refunds: current.refunds.map((row) => (row.refundId === refundId ? { ...row, auditStatus: pass ? 1 : 2 } : row)) } : current));
      void load(true);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "操作失败");
    }
  }

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        <Card className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">时间范围</span>
          <input type="date" className="min-h-9 rounded-xl border border-line px-2" value={from} onChange={(event) => setFrom(event.target.value)} />
          <span className="text-muted">至</span>
          <input type="date" className="min-h-9 rounded-xl border border-line px-2" value={to} onChange={(event) => setTo(event.target.value)} />
          <button
            type="button"
            className="text-brand"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            清空
          </button>
        </Card>

        {data ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="退票笔数" value={data.refundCount} />
              <Stat label="退票手续费" value={`¥${yuan(data.refundFee)}`} tone="brand" />
              <Stat label="改签笔数" value={data.changeCount} />
            </div>

            <Card>
              <h2 className="mb-3 text-sm font-semibold">1 小时内退改签 ≥3 次的异常账户</h2>
              {data.abnormalAccounts.length === 0 ? <p className="text-xs text-muted">暂无异常</p> : null}
              {data.abnormalAccounts.map((row) => (
                <div key={row.orderNo} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
                  <span className="font-mono">{row.orderNo}</span>
                  <span className="text-amber-600">{row.count} 次</span>
                </div>
              ))}
            </Card>

            {data.refunds.some((row) => row.auditStatus === 0) ? (
              <Card>
                <h2 className="mb-3 text-sm font-semibold">待复核退票</h2>
                <div className="space-y-2">
                  {data.refunds.filter((row) => row.auditStatus === 0).map((row) => (
                    <div key={row.refundId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                      <span className="font-mono">{row.refundNo}</span>
                      <span className="text-muted">订单 {row.orderNo}</span>
                      <span className="font-mono">实退 ¥{yuan(row.refundAmount)}</span>
                      <div className="flex gap-2">
                        <button type="button" className="text-brand" onClick={() => auditRefund(row.refundId, true)}>通过</button>
                        <button type="button" className="text-rose-600" onClick={() => auditRefund(row.refundId, false)}>驳回</button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {data.changes.length > 0 ? (
              <Card>
                <h2 className="mb-3 text-sm font-semibold">改签明细</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-muted">
                      <tr>
                        <th className="py-2">订单号</th>
                        <th className="py-2">补差价</th>
                        <th className="py-2">状态</th>
                        <th className="py-2">申请时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.changes.map((change) => (
                        <tr key={change.changeId} className="border-t border-line">
                          <td className="py-2 font-mono">{change.orderNo}</td>
                          <td className="py-2 font-mono">{change.fee < 0 ? `退 ¥${yuan(-change.fee)}` : `补 ¥${yuan(change.fee)}`}</td>
                          <td className="py-2 text-muted">{change.status === 1 ? "已完成" : change.status}</td>
                          <td className="py-2 text-muted">{when(change.applyTime)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : null}

            <Card>
              <h2 className="mb-3 text-sm font-semibold">退票明细</h2>
              {data.refunds.length === 0 ? <Empty title="暂无退票记录" /> : null}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-muted">
                    <tr>
                      <th className="py-2">退票单号</th>
                      <th className="py-2">订单号</th>
                      <th className="py-2">距开映(小时)</th>
                      <th className="py-2">费率</th>
                      <th className="py-2">手续费</th>
                      <th className="py-2">实退</th>
                      <th className="py-2">申请时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.refunds.map((row) => (
                      <tr key={row.refundNo} className="border-t border-line">
                        <td className="py-2 font-mono">{row.refundNo}</td>
                        <td className="py-2 font-mono">{row.orderNo}</td>
                        <td className="py-2">{row.hoursBefore.toFixed(2)}</td>
                        <td className="py-2">{(row.feeRate * 100).toFixed(0)}%</td>
                        <td className="py-2 font-mono">¥{yuan(row.refundFee)}</td>
                        <td className="py-2 font-mono text-brand">¥{yuan(row.refundAmount)}</td>
                        <td className="py-2 text-muted">{when(row.applyTime)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </PcShell>
  );
}
