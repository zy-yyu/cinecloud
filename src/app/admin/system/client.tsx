"use client";

import { useCallback, useEffect, useState } from "react";
import { adminNav } from "@/app/admin/nav";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Log = { user_name: string; module: string; action: string; ip: string; create_time: string };
type Role = { roleCode: string; roleName: string; dataScope: string };
type Channel = { name: string; channelType: number; shareRate: number; balance: number; prepaidTickets: number };
type Coupon = { coupon_id: number; coupon_name: string; nickname: string; use_status: number };

const tabs = [
  { key: "logs", label: "操作日志" },
  { key: "roles", label: "角色与权限" },
  { key: "channels", label: "分销渠道" },
  { key: "coupons", label: "券码核销" },
] as const;

type TabKey = (typeof tabs)[number]["key"];

export default function SystemPage() {
  const session = useSessionGuard("/admin/login", [9]);
  const [tab, setTab] = useState<TabKey>("logs");
  const [logs, setLogs] = useState<Log[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const verifyCoupon = useCallback(async (couponId: number) => {
    try {
      await api(`/api/admin/coupons/${couponId}/verify`, { method: "POST" });
      setCoupons(await api<Coupon[]>("/api/admin/coupons"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "核销失败");
    }
  }, []);

  const load = useCallback(async (key: TabKey) => {
    setLoading(true);
    setError(null);
    try {
      if (key === "logs") setLogs(await api<Log[]>("/api/admin/system/logs"));
      if (key === "roles") setRoles(await api<Role[]>("/api/admin/system/roles"));
      if (key === "channels") setChannels(await api<Channel[]>("/api/admin/channels"));
      if (key === "coupons") setCoupons(await api<Coupon[]>("/api/admin/coupons"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void load(tab);
  }, [session, tab, load]);

  return (
    <PcShell title="平台总后台" items={adminNav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`min-h-10 rounded-xl px-4 text-sm ${tab === item.key ? "bg-brand text-white" : "bg-surface text-muted hover:text-foreground"}`}
            >
              {item.label}
            </button>
          ))}
        </Card>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={() => load(tab)} /> : null}

        {tab === "logs" && !loading ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">最近 200 条操作日志</h2>
            {logs.length === 0 ? <Empty title="暂无日志" /> : null}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">时间</th>
                    <th className="py-2">操作人</th>
                    <th className="py-2">模块</th>
                    <th className="py-2">动作</th>
                    <th className="py-2">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={index} className="border-t border-line">
                      <td className="py-2 text-muted">{when(log.create_time)}</td>
                      <td className="py-2">{log.user_name ?? "-"}</td>
                      <td className="py-2">{log.module}</td>
                      <td className="py-2">{log.action}</td>
                      <td className="py-2 font-mono text-muted">{log.ip || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        {tab === "roles" && !loading ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">角色与数据范围</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {roles.map((role) => (
                <div key={role.roleCode} className="rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{role.roleName}</p>
                    <Badge tone="1">{role.roleCode}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">数据范围：{role.dataScope}</p>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {tab === "channels" && !loading ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">分销渠道</h2>
            {channels.length === 0 ? <Empty title="暂无渠道" hint="本期分销端只保留接口" /> : null}
            {channels.map((channel) => (
              <div key={channel.name} className="flex items-center justify-between border-b border-line py-2 text-xs last:border-0">
                <span>{channel.name}</span>
                <span className="text-muted">分账 {(channel.shareRate * 100).toFixed(1)}%</span>
                <span className="font-mono">余额 ¥{yuan(channel.balance)}</span>
                <span className="text-muted">预付票 {channel.prepaidTickets} 张</span>
              </div>
            ))}
          </Card>
        ) : null}

        {tab === "coupons" && !loading ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">券码核销</h2>
            {coupons.length === 0 ? <Empty title="暂无券" /> : null}
            {coupons.map((coupon) => (
              <div key={coupon.coupon_id} className="flex items-center justify-between border-b border-line py-2 text-xs last:border-0">
                <span>{coupon.coupon_name}</span>
                <span className="text-muted">{coupon.nickname || "-"}</span>
                <div className="flex items-center gap-2">
                  <Badge tone={coupon.use_status === 1 ? "4" : "2"}>{coupon.use_status === 1 ? "已使用" : "未使用"}</Badge>
                  {coupon.use_status === 0 ? (
                    <button type="button" className="text-brand" onClick={() => verifyCoupon(coupon.coupon_id)}>核销</button>
                  ) : null}
                </div>
              </div>
            ))}
          </Card>
        ) : null}
      </div>
    </PcShell>
  );
}
