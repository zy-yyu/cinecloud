"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { adminNav } from "@/app/admin/nav";
import { Button, Card, Empty, ErrorBox, Loading, Toast, inputClass } from "@/components/ui";

type Param = { paramKey: string; paramValue: string; remark: string };
type Pending = { cinemaId: number; name: string; address: string };


export default function CinemasPage() {
  const session = useSessionGuard("/admin/login", [9]);
  const [params, setParams] = useState<Param[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [paramList, overview] = await Promise.all([
        api<Param[]>("/api/admin/system/params"),
        api<{ pendingCinemas: Pending[] }>("/api/admin/overview"),
      ]);
      setParams(paramList);
      setPending(overview.pendingCinemas);
      setDrafts(Object.fromEntries(paramList.map((item) => [item.paramKey, item.paramValue])));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function save(key: string) {
    try {
      await api("/api/admin/system/params", { method: "POST", body: JSON.stringify({ paramKey: key, paramValue: drafts[key] }) });
      setToast(`${key} 已更新`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "保存失败");
    }
  }

  async function audit(cinemaId: number, pass: boolean) {
    try {
      await api(`/api/admin/cinemas/${cinemaId}/audit`, { method: "POST", body: JSON.stringify({ pass, remark: pass ? "资料齐全" : "资质材料不完整" }) });
      setToast(pass ? "已通过审核" : "已驳回");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "审核失败");
    }
  }

  return (
    <PcShell title="平台总后台" items={adminNav}>
      <div className="space-y-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        <Card>
          <h2 className="mb-3 text-sm font-semibold">影城审核</h2>
          {pending.length === 0 ? <Empty title="没有待审核影城" /> : null}
          {pending.map((cinema) => (
            <div key={cinema.cinemaId} className="flex items-center justify-between border-b border-line py-2 last:border-0">
              <div>
                <p className="text-sm">{cinema.name}</p>
                <p className="text-xs text-muted">{cinema.address}</p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => audit(cinema.cinemaId, true)}>通过</Button>
                <Button variant="ghost" onClick={() => audit(cinema.cinemaId, false)}>驳回</Button>
              </div>
            </div>
          ))}
        </Card>

        <Card>
          <h2 className="mb-1 text-sm font-semibold">业务参数</h2>
          <p className="mb-3 text-xs text-muted">改动即时生效并写入操作日志</p>
          <div className="space-y-2">
            {params.map((param) => (
              <div key={param.paramKey} className="flex flex-wrap items-center gap-2 border-b border-line py-1.5 last:border-0">
                <span className="w-56 font-mono text-xs">{param.paramKey}</span>
                <span className="flex-1 text-xs text-muted">{param.remark}</span>
                <input className={`${inputClass} w-32`} value={drafts[param.paramKey] ?? ""} onChange={(event) => setDrafts({ ...drafts, [param.paramKey]: event.target.value })} />
                <Button variant="ghost" onClick={() => save(param.paramKey)}>保存</Button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Toast message={toast} />
    </PcShell>
  );
}
