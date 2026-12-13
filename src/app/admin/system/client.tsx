"use client";

import { useCallback, useEffect, useState } from "react";
import { adminNav } from "@/app/admin/nav";
import { api, when, yuan } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Log = { user_name: string; module: string; action: string; ip: string; create_time: string };
type LogPage = { total: number; pageNo: number; pageSize: number; list: Log[] };
type Role = { roleId: number; roleCode: string; roleName: string; dataScope: string };
type Permission = { permId: number; permCode: string; permName: string; module: string };
type Channel = { channelId: number; name: string; channelType: number; shareRate: number; balance: number; prepaidTickets: number };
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
  const [logTotal, setLogTotal] = useState(0);
  const [logPage, setLogPage] = useState(1);
  const [logModule, setLogModule] = useState("");
  const [logKeyword, setLogKeyword] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [editing, setEditing] = useState<{ role: Role; permIds: number[] } | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [topup, setTopup] = useState<Record<number, { tickets: string; amount: string }>>({});
  const [statement, setStatement] = useState<{ channel: { name: string; balance: number; prepaidTickets: number }; topups: { time: string; amount: number; tickets: number; operator: string }[]; totalAmount: number; totalTickets: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const doTopup = useCallback(async (channelId: number) => {
    const draft = topup[channelId] ?? { tickets: "", amount: "" };
    try {
      await api(`/api/admin/channels/${channelId}/topup`, {
        method: "POST",
        body: JSON.stringify({ tickets: Number(draft.tickets || 0), amount: Number(draft.amount || 0) }),
      });
      setChannels(await api<Channel[]>("/api/admin/channels"));
      setTopup({ ...topup, [channelId]: { tickets: "", amount: "" } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "充值失败");
    }
  }, [topup]);

  const loadStatement = useCallback(async (channelId: number) => {
    try {
      setStatement(await api(`/api/admin/channels/${channelId}/statement`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "对账加载失败");
    }
  }, []);

  const editRole = useCallback(async (role: Role) => {
    try {
      const [perms, granted] = await Promise.all([
        api<Permission[]>("/api/admin/system/permissions"),
        api<{ permIds: number[] }>(`/api/admin/system/roles/${role.roleId}/permissions`),
      ]);
      setPermissions(perms);
      setEditing({ role, permIds: granted.permIds });
    } catch (err) {
      setError(err instanceof Error ? err.message : "权限加载失败");
    }
  }, []);

  const saveRolePermissions = useCallback(async () => {
    if (!editing) return;
    try {
      await api(`/api/admin/system/roles/${editing.role.roleId}/permissions`, {
        method: "POST",
        body: JSON.stringify({ permIds: editing.permIds }),
      });
      setEditing(null);
      setRoles(await api<Role[]>("/api/admin/system/roles"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    }
  }, [editing]);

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
      if (key === "logs") {
        const page = await api<LogPage>("/api/admin/system/logs", { query: { pageNo: logPage, pageSize: 20, module: logModule || undefined, keyword: logKeyword || undefined } });
        setLogs(page.list);
        setLogTotal(page.total);
      }
      if (key === "roles") setRoles(await api<Role[]>("/api/admin/system/roles"));
      if (key === "channels") setChannels(await api<Channel[]>("/api/admin/channels"));
      if (key === "coupons") setCoupons(await api<Coupon[]>("/api/admin/coupons"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [logPage, logModule, logKeyword]);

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
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">操作日志（{logTotal} 条）</h2>
              <select
                className="min-h-9 rounded-xl border border-line px-2 text-xs"
                value={logModule}
                onChange={(event) => {
                  setLogModule(event.target.value);
                  setLogPage(1);
                }}
              >
                {["", "auth", "admin", "system", "screening", "film", "concession", "channel", "coupon"].map((item) => (
                  <option key={item} value={item}>{item || "全部模块"}</option>
                ))}
              </select>
              <input
                className="min-h-9 w-40 rounded-xl border border-line px-2 text-xs"
                placeholder="搜索动作或操作人"
                value={logKeyword}
                onChange={(event) => setLogKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    setLogPage(1);
                    void load("logs");
                  }
                }}
              />
              <button
                type="button"
                className="text-xs text-brand"
                onClick={() => {
                  setLogPage(1);
                  void load("logs");
                }}
              >
                查询
              </button>
            </div>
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

            <div className="mt-3 flex items-center justify-end gap-2 text-xs">
              <button type="button" className="text-muted disabled:opacity-40" disabled={logPage <= 1} onClick={() => setLogPage(logPage - 1)}>
                上一页
              </button>
              <span className="text-muted">{logPage} / {Math.max(1, Math.ceil(logTotal / 20))}</span>
              <button
                type="button"
                className="text-muted disabled:opacity-40"
                disabled={logPage >= Math.ceil(logTotal / 20)}
                onClick={() => setLogPage(logPage + 1)}
              >
                下一页
              </button>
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
                  <button type="button" className="mt-2 text-xs text-brand" onClick={() => editRole(role)}>配置权限</button>
                </div>
              ))}
            </div>

            {editing ? (
              <div className="mt-4 rounded-xl border border-line p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">配置「{editing.role.roleName}」的权限</p>
                  <button type="button" className="text-xs text-muted" onClick={() => setEditing(null)}>关闭</button>
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  {permissions.map((perm) => {
                    const checked = editing.permIds.includes(perm.permId);
                    return (
                      <label key={perm.permId} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditing({
                              ...editing,
                              permIds: checked ? editing.permIds.filter((id) => id !== perm.permId) : [...editing.permIds, perm.permId],
                            })
                          }
                        />
                        <span>{perm.permName}</span>
                        <span className="text-muted">{perm.permCode}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-3">
                  <Button onClick={saveRolePermissions}>保存权限</Button>
                </div>
              </div>
            ) : null}
          </Card>
        ) : null}

        {tab === "channels" && !loading ? (
          <Card>
            <h2 className="mb-3 text-sm font-semibold">分销渠道</h2>
            {channels.length === 0 ? <Empty title="暂无渠道" hint="本期分销端只保留接口" /> : null}
            {statement ? (
              <div className="mb-3 rounded-xl border border-line bg-surface/60 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{statement.channel.name} 对账</p>
                  <button type="button" className="text-muted" onClick={() => setStatement(null)}>关闭</button>
                </div>
                <p className="mt-1 text-muted">
                  累计充值 ¥{statement.totalAmount.toFixed(2)} / {statement.totalTickets} 张 · 当前余额 ¥{statement.channel.balance.toFixed(2)} · 预付票 {statement.channel.prepaidTickets} 张
                </p>
                <div className="mt-2 space-y-1">
                  {statement.topups.length === 0 ? <p className="text-muted">暂无充值记录</p> : null}
                  {statement.topups.map((row, index) => (
                    <div key={index} className="flex justify-between">
                      <span className="text-muted">{row.time?.toString().slice(0, 16).replace("T", " ")} {row.operator}</span>
                      <span className="font-mono">+¥{row.amount.toFixed(2)} / +{row.tickets} 张</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {channels.map((channel) => {
              const draft = topup[channel.channelId] ?? { tickets: "", amount: "" };
              return (
                <div key={channel.channelId} className="flex flex-wrap items-center gap-2 border-b border-line py-2 text-xs last:border-0">
                  <span className="w-32 truncate">{channel.name}</span>
                  <span className="text-muted">分账 {(channel.shareRate * 100).toFixed(1)}%</span>
                  <span className="font-mono">余额 ¥{yuan(channel.balance)}</span>
                  <span className="text-muted">预付票 {channel.prepaidTickets} 张</span>
                  <input
                    className="w-16 rounded-lg border border-line px-2 py-1 text-right"
                    placeholder="票数"
                    value={draft.tickets}
                    onChange={(event) => setTopup({ ...topup, [channel.channelId]: { ...draft, tickets: event.target.value } })}
                  />
                  <input
                    className="w-20 rounded-lg border border-line px-2 py-1 text-right"
                    placeholder="金额"
                    value={draft.amount}
                    onChange={(event) => setTopup({ ...topup, [channel.channelId]: { ...draft, amount: event.target.value } })}
                  />
                  <button type="button" className="text-brand" onClick={() => doTopup(channel.channelId)}>充值</button>
                  <button type="button" className="text-muted" onClick={() => loadStatement(channel.channelId)}>对账</button>
                </div>
              );
            })}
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
