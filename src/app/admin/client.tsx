"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, day, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Stat, Toast } from "@/components/ui";

type Overview = {
  cinemaCount: number;
  pendingCinemas: { cinemaId: number; name: string; address: string }[];
  memberCount: number;
  orderCount: number;
  boxOffice: number;
  settlements: { setlId: number; periodStart: string; periodEnd: string; boxOffice: number; netAmount: number; payStatus: number }[];
};

const nav = [
  { href: "/admin", label: "平台概览" },
  { href: "/admin/analytics", label: "票房分析" },
  { href: "/admin/settlements", label: "分账结算" },
  { href: "/admin/cinemas", label: "影城与参数" },
];

export default function AdminHome() {
  const session = useSessionGuard("/admin/login", [9]);
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<Overview>("/api/admin/overview"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "概览加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function audit(cinemaId: number) {
    try {
      await api(`/api/admin/cinemas/${cinemaId}/audit`, { method: "POST", body: JSON.stringify({ pass: true, remark: "资料齐全" }) });
      setToast("审核通过");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "审核失败");
    }
  }

  return (
    <PcShell title="平台总后台" items={nav}>
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={load} /> : null}

      {data ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="已开通影城" value={data.cinemaCount} />
            <Stat label="会员总数" value={data.memberCount} />
            <Stat label="累计订单" value={data.orderCount} />
            <Stat label="累计票房" value={`¥${yuan(data.boxOffice)}`} tone="brand" />
          </div>

          <Card>
            <h2 className="mb-3 text-sm font-semibold">待审核影城</h2>
            {data.pendingCinemas.length === 0 ? <Empty title="没有待审核影城" /> : null}
            {data.pendingCinemas.map((cinema) => (
              <div key={cinema.cinemaId} className="flex items-center justify-between border-b border-line py-2 last:border-0">
                <div>
                  <p className="text-sm">{cinema.name}</p>
                  <p className="text-xs text-muted">{cinema.address}</p>
                </div>
                <Button onClick={() => audit(cinema.cinemaId)}>审核通过</Button>
              </div>
            ))}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">最近结算单</h2>
              <Link href="/admin/settlements" className="text-xs text-brand">全部结算 →</Link>
            </div>
            {data.settlements.length === 0 ? <Empty title="还没有结算单" hint="在分账结算页生成" /> : null}
            {data.settlements.map((item) => (
              <div key={item.setlId} className="flex items-center justify-between border-b border-line py-2 text-xs last:border-0">
                <span>#{item.setlId}</span>
                <span className="text-muted">{day(item.periodStart)} ~ {day(item.periodEnd)}</span>
                <span className="font-mono">票房 ¥{yuan(item.boxOffice)}</span>
                <span className="font-mono text-brand">净额 ¥{yuan(item.netAmount)}</span>
                <Badge tone={item.payStatus}>{item.payStatus === 1 ? "已支付" : "待支付"}</Badge>
              </div>
            ))}
          </Card>
        </div>
      ) : null}

      <Toast message={toast} />
    </PcShell>
  );
}
