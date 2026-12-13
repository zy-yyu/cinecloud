"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, day, when } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Stat, Toast } from "@/components/ui";

type Me = { empId: number; name: string; jobPost: number };
type Order = { woId: number; title: string; orderType: number; areaDesc: string; woStatus: number; planTime: string; createTime: string };
type Workbench = { pending: number; finished: number; timeout: number; orders: Order[]; shifts: { workDate: string; shiftType: string; startTime: string; endTime: string }[] };

const statusLabel: Record<number, string> = { 0: "待接单", 1: "处理中", 2: "待审核", 3: "已超时", 4: "已闭环" };

export default function StaffHome() {
  const [me, setMe] = useState<Me | null>(null);
  const [data, setData] = useState<Workbench | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const profile = await api<Me>("/api/staff/me");
      setMe(profile);
      setData(await api<Workbench>("/api/staff/workbench", { query: { empId: profile.empId } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "工作台加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(woId: number, action: "accept" | "submit") {
    try {
      if (action === "accept") {
        await api(`/api/staff/work-orders/${woId}/accept`, { method: "POST" });
        setToast("已接单");
      } else {
        await api(`/api/staff/work-orders/${woId}/submit`, { method: "POST", body: JSON.stringify({ evidence: "现场处理完成，已拍照留存", score: 5 }) });
        setToast("已提交，等待主管复核");
      }
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "操作失败");
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title={me ? `${me.name} 的工作台` : "员工工作台"} extra={<Link href="/staff/payroll" className="text-xs text-brand">薪资</Link>} />

      <div className="space-y-3 p-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {data ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="待处理" value={data.pending} />
              <Stat label="已闭环" value={data.finished} />
              <Stat label="已超时" value={data.timeout} tone={data.timeout > 0 ? "warn" : "default"} />
            </div>

            <Card>
              <p className="mb-2 text-sm font-semibold">我的工单</p>
              {data.orders.length === 0 ? <Empty title="暂无工单" /> : null}
              <div className="space-y-2">
                {data.orders.map((order) => (
                  <div key={order.woId} className="rounded-xl border border-line p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm">{order.title}</p>
                        <p className="mt-1 text-xs text-muted">{order.areaDesc} · 计划 {when(order.planTime)}</p>
                      </div>
                      <Badge tone={order.woStatus}>{statusLabel[order.woStatus] ?? order.woStatus}</Badge>
                    </div>
                    <div className="mt-2 flex gap-2">
                      {order.woStatus === 0 ? <Button onClick={() => act(order.woId, "accept")}>接单</Button> : null}
                      {order.woStatus === 1 ? <Button onClick={() => act(order.woId, "submit")}>提交处理结果</Button> : null}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <p className="mb-2 text-sm font-semibold">近期排班</p>
              {data.shifts.length === 0 ? <p className="text-xs text-muted">暂无排班</p> : null}
              {data.shifts.map((shift, index) => (
                <div key={index} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
                  <span>{day(shift.workDate).slice(5)}</span>
                  <span className="text-muted">{shift.shiftType}</span>
                  <span className="font-mono">{shift.startTime} - {shift.endTime}</span>
                </div>
              ))}
            </Card>
          </>
        ) : null}
      </div>

      <Toast message={toast} />
    </H5Shell>
  );
}
