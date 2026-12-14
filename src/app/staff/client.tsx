"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, apiUpload, day, when } from "@/lib/client";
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
  const [photos, setPhotos] = useState<Record<number, string>>({});
  const [overdueOnly, setOverdueOnly] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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
    const timer = setInterval(() => void load(true), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  async function uploadImage(woId: number, file: File | undefined) {
    if (!file) return;
    try {
      const result = await apiUpload(file);
      setPhotos({ ...photos, [woId]: result.url });
      setToast("照片已上传，提交时会一并带上");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "上传失败");
    }
  }

  async function act(woId: number, action: "accept" | "submit") {
    try {
      if (action === "accept") {
        await api(`/api/staff/work-orders/${woId}/accept`, { method: "POST" });
        setToast("已接单");
      } else {
        await api(`/api/staff/work-orders/${woId}/submit`, { method: "POST", body: JSON.stringify({ evidence: photos[woId] ?? "现场处理完成", score: 5 }) });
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
              <Stat label="已超时" value={data.timeout} tone={data.timeout > 0 ? "warn" : "default"} onClick={() => setOverdueOnly(!overdueOnly)} hint={overdueOnly ? "已筛选，点一下取消" : undefined} />
            </div>

            <Card>
              <p className="mb-2 text-sm font-semibold">我的工单</p>
              {(overdueOnly ? data.orders.filter((order) => order.woStatus === 3) : data.orders).length === 0 ? (
                <Empty title={overdueOnly ? "没有超时工单" : "暂无工单"} />
              ) : null}
              <div className="space-y-2">
                {(overdueOnly ? data.orders.filter((order) => order.woStatus === 3) : data.orders).map((order) => (
                  <div key={order.woId} className="rounded-xl border border-line p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm">{order.title}</p>
                        <p className="mt-1 text-xs text-muted">{order.areaDesc} · 计划 {when(order.planTime)}</p>
                      </div>
                      <Badge tone={order.woStatus}>{statusLabel[order.woStatus] ?? order.woStatus}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {order.woStatus === 0 ? <Button onClick={() => act(order.woId, "accept")}>接单</Button> : null}
                      {order.woStatus === 3 ? <Button onClick={() => act(order.woId, "accept")}>补位接单</Button> : null}
                      {order.woStatus === 1 ? (
                        <>
                          <label className="cursor-pointer rounded-xl border border-line px-3 py-2 text-xs text-brand">
                            上传照片
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(event) => uploadImage(order.woId, event.target.files?.[0])}
                            />
                          </label>
                          <Button onClick={() => act(order.woId, "submit")}>提交处理结果</Button>
                        </>
                      ) : null}
                    </div>
                    {photos[order.woId] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photos[order.woId]} alt="处理证据" className="mt-2 h-16 w-24 rounded-lg object-cover" />
                    ) : null}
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
