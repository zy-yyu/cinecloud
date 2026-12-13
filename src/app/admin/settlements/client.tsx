"use client";

import { useCallback, useEffect, useState } from "react";
import { localDate } from "@/lib/time";
import { api, day, downloadCsv, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { adminNav } from "@/app/admin/nav";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Toast, inputClass } from "@/components/ui";

type Settlement = {
  setlId: number;
  cinema_name: string;
  period_start: string;
  period_end: string;
  box_office: number;
  special_fund: number;
  tax_amount: number;
  rate_share: number;
  fixed_cost: number;
  net_amount: number;
  pay_status: number;
  audit_status: number;
};
type Cinema = { cinemaId: number; name: string };
type Item = { itemName: string; formula: string; amount: number };


export default function SettlementsPage() {
  const session = useSessionGuard("/admin/login", [9]);
  const [rows, setRows] = useState<Settlement[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [cinemas, setCinemas] = useState<Cinema[]>([]);
  const [cinemaId, setCinemaId] = useState(1);
  const [periodStart, setPeriodStart] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-01`);
  const [periodEnd, setPeriodEnd] = useState(localDate());
  const [items, setItems] = useState<Item[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ total: number; list: Settlement[] }>("/api/admin/settlements", { query: { pageNo: page, pageSize: 20 } });
      setRows(result.list);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "结算单加载失败");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (!session) return;
    void load();
    api<{ cinemaId: number; name: string }[]>("/api/cinemas").then((list) => {
      setCinemas(list);
      if (list[0]) setCinemaId(list[0].cinemaId);
    }).catch(() => null);
  }, [session, load]);

  async function generate() {
    try {
      await api("/api/admin/settlements/generate", { method: "POST", body: JSON.stringify({ cinemaId, periodStart, periodEnd }) });
      setToast("结算单已生成");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "生成失败");
    }
  }

  async function confirm(setlId: number) {
    try {
      await api(`/api/admin/settlements/${setlId}/confirm`, { method: "POST" });
      setToast("复核完成，结算单已锁定");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "复核失败");
    }
  }

  async function openItems(setlId: number) {
    try {
      setItems(await api<Item[]>(`/api/admin/settlements/${setlId}/items`));
    } catch (err) {
      setToast(err instanceof Error ? err.message : "明细加载失败");
    }
  }

  return (
    <PcShell title="平台总后台" items={adminNav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted">
            影城
            <select className={`${inputClass} min-w-48`} value={cinemaId} onChange={(event) => setCinemaId(Number(event.target.value))}>
              {cinemas.map((cinema) => (
                <option key={cinema.cinemaId} value={cinema.cinemaId}>{cinema.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            周期开始
            <input type="date" className={inputClass} value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            周期结束
            <input type="date" className={inputClass} value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} />
          </label>
          <Button onClick={generate}>生成结算单</Button>
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                await downloadCsv("/api/admin/export?type=settlements", "分账结算.csv");
              } catch (err) {
                setToast(err instanceof Error ? err.message : "导出失败");
              }
            }}
          >
            导出结算单
          </Button>
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        <Card>
          <h2 className="mb-3 text-sm font-semibold">结算单列表</h2>
          {rows.length === 0 && !loading ? <Empty title="还没有结算单" hint="选择影城与周期后生成" /> : null}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="py-2">编号</th>
                  <th className="py-2">影城</th>
                  <th className="py-2">周期</th>
                  <th className="py-2">票房</th>
                  <th className="py-2">专资</th>
                  <th className="py-2">税费</th>
                  <th className="py-2">院线</th>
                  <th className="py-2">固定成本</th>
                  <th className="py-2">净额</th>
                  <th className="py-2">状态</th>
                  <th className="py-2">操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.setlId} className="border-t border-line">
                    <td className="py-2 font-mono">#{row.setlId}</td>
                    <td className="py-2">{row.cinema_name}</td>
                    <td className="py-2 text-muted">{day(row.period_start).slice(0, 7)} ~ {day(row.period_end).slice(0, 7)}</td>
                    <td className="py-2 font-mono">¥{yuan(row.box_office)}</td>
                    <td className="py-2 font-mono">¥{yuan(row.special_fund)}</td>
                    <td className="py-2 font-mono">¥{yuan(row.tax_amount)}</td>
                    <td className="py-2 font-mono">¥{yuan(row.rate_share)}</td>
                    <td className="py-2 font-mono">¥{yuan(row.fixed_cost)}</td>
                    <td className="py-2 font-mono text-brand">¥{yuan(row.net_amount)}</td>
                    <td className="py-2"><Badge tone={row.audit_status}>{row.audit_status === 1 ? "已复核" : "待复核"}</Badge></td>
                    <td className="py-2">
                      <div className="flex gap-1">
                        <button type="button" className="text-brand" onClick={() => openItems(row.setlId)}>明细</button>
                        {row.audit_status !== 1 ? <button type="button" className="text-brand" onClick={() => confirm(row.setlId)}>复核</button> : null}
                      </div>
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

        {items ? (
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">计算过程明细</h2>
              <button type="button" className="text-xs text-muted" onClick={() => setItems(null)}>关闭</button>
            </div>
            {items.map((item) => (
              <div key={item.itemName} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
                <span className="w-28">{item.itemName}</span>
                <span className="flex-1 text-muted">{item.formula}</span>
                <span className="font-mono">¥{yuan(item.amount)}</span>
              </div>
            ))}
          </Card>
        ) : null}
      </div>

      <Toast message={toast} />
    </PcShell>
  );
}
