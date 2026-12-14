"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearSession, getSession, when } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Button, Card, ErrorBox, Loading, Toast, inputClass } from "@/components/ui";

type Profile = {
  member: { nickname: string; phone: string; points: number; balance: number; totalSpend: number };
  level: { levelName: string; discountRate: number; pointsRatio: number; benefits: string } | null;
  nextLevel: { levelName: string; gap: number } | null;
  coupons: { couponId: number; couponName: string; faceValue: number; minAmount: number; effectiveTo: string; daysLeft?: number }[];
  pointLogs: { points: number; changeType: number; remark: string; createTime: string }[];
  balanceLogs: { amount: number; changeType: number; remark: string; createTime: string }[];
  messages?: { messageId: number; msgType: number; title: string; content: string; readStatus: number; createTime: string }[];
  orderCount: number;
  ticketCount: number;
};

export default function MemberPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [points, setPoints] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [recharge, setRecharge] = useState(100);
  const [pwd, setPwd] = useState({ old: "", next: "", confirm: "" });
  const [wantList, setWantList] = useState<{ filmId: number; title: string; poster: string; releaseDate: string | null }[]>([]);
  const [messages, setMessages] = useState<{ messageId: number; msgType: number; title: string; content: string; readStatus: number; createTime: string }[]>([]);
  const [unread, setUnread] = useState(0);
  const [pointLogs, setPointLogs] = useState<{ points: number; changeType: number; remark: string; createTime: string }[]>([]);
  const [pointTotal, setPointTotal] = useState(0);
  const [pointPage, setPointPage] = useState(1);
  const [balanceLogs, setBalanceLogs] = useState<{ amount: number; changeType: number; remark: string; createTime: string }[]>([]);
  const [balanceTotal, setBalanceTotal] = useState(0);
  const [balancePage, setBalancePage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<Profile>("/api/member/profile");
      const now = Date.now();
      const wants = await api<{ list: typeof wantList }>("/api/member/want-watch");
      setWantList(wants.list);
      const inbox = await api<{ unread: number; list: typeof messages }>("/api/member/messages");
      setMessages(inbox.list);
      setUnread(inbox.unread);
      const points = await api<{ total: number; list: { points: number; changeType: number; remark: string; createTime: string }[] }>("/api/member/points/logs", {
        query: { pageNo: 1, pageSize: 10 },
      });
      setPointLogs(points.list);
      setPointTotal(points.total);
      const balances = await api<{ total: number; list: { amount: number; changeType: number; remark: string; createTime: string }[] }>("/api/member/balance-logs", {
        query: { pageNo: 1, pageSize: 10 },
      });
      setBalanceLogs(balances.list);
      setBalanceTotal(balances.total);
      setProfile({
        ...data,
        coupons: data.coupons.map((coupon) => ({
          ...coupon,
          daysLeft: Math.ceil((new Date(coupon.effectiveTo).getTime() - now) / 86_400_000),
        })),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "会员信息加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    void load();
  }, [load, router]);

  async function doRecharge() {
    try {
      const result = await api<{ balance: number }>("/api/member/recharge", { method: "POST", body: JSON.stringify({ amount: recharge }) });
      setToast(`充值成功，当前余额 ¥${result.balance.toFixed(2)}`);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "充值失败");
    }
  }

  async function loadMoreBalance() {
    try {
      const next = await api<{ total: number; list: { amount: number; changeType: number; remark: string; createTime: string }[] }>("/api/member/balance-logs", {
        query: { pageNo: balancePage + 1, pageSize: 10 },
      });
      setBalanceLogs([...balanceLogs, ...next.list]);
      setBalanceTotal(next.total);
      setBalancePage(balancePage + 1);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "加载失败");
    }
  }

  async function loadMorePoints() {
    try {
      const next = await api<{ total: number; list: { points: number; changeType: number; remark: string; createTime: string }[] }>("/api/member/points/logs", {
        query: { pageNo: pointPage + 1, pageSize: 10 },
      });
      setPointLogs([...pointLogs, ...next.list]);
      setPointTotal(next.total);
      setPointPage(pointPage + 1);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "加载失败");
    }
  }

  async function readAll() {
    try {
      await api("/api/member/messages", { method: "POST", body: JSON.stringify({}) });
      setMessages(messages.map((row) => ({ ...row, readStatus: 1 })));
      setUnread(0);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "操作失败");
    }
  }

  async function changePassword() {
    if (pwd.next !== pwd.confirm) {
      setToast("两次输入的新密码不一致");
      return;
    }
    try {
      await api("/api/auth/password", { method: "POST", body: JSON.stringify({ oldPassword: pwd.old, newPassword: pwd.next }) });
      clearSession();
      setToast("密码已修改，请重新登录");
      setTimeout(() => router.push("/audience/login"), 800);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "修改失败");
    }
  }

  async function exchange() {
    try {
      const result = await api<{ faceValue: number }>("/api/member/points/exchange", { method: "POST", body: JSON.stringify({ points }) });
      setToast(`兑换成功：${result.faceValue.toFixed(2)} 元券已到账`);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "兑换失败");
    }
  }

  function logout() {
    void api("/api/auth/logout", { method: "POST" }).catch(() => null);
    clearSession();
    router.push("/audience/login");
  }

  return (
    <H5Shell>
      <H5Header title="会员中心" />

      <div className="space-y-3 p-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {profile ? (
          <>
            <div className="rounded-2xl bg-gradient-to-br from-[#0b1220] to-[#24304d] p-5 text-white">
              <p className="text-sm text-white/60">{profile.level?.levelName ?? "普通会员"} · {profile.level?.benefits ?? ""}</p>
              {profile.nextLevel ? (
                <p className="mt-1 text-xs text-white/40">再消费 ¥{profile.nextLevel.gap.toFixed(2)} 升级为{profile.nextLevel.levelName}</p>
              ) : (
                <p className="mt-1 text-xs text-white/40">已是最高等级</p>
              )}
              <p className="mt-2 text-2xl font-semibold">{profile.member.nickname}</p>
              <div className="mt-4 flex gap-6 text-sm">
                <div>
                  <p className="font-mono text-lg">{profile.member.points}</p>
                  <p className="text-xs text-white/50">积分</p>
                </div>
                <div>
                  <p className="font-mono text-lg">¥{profile.member.balance.toFixed(2)}</p>
                  <p className="text-xs text-white/50">储值余额</p>
                </div>
                <Link href="/audience/coupons">
                  <p className="font-mono text-lg">{profile.coupons.length}</p>
                  <p className="text-xs text-white/50">可用券</p>
                </Link>
                <div>
                  <p className="font-mono text-lg">{profile.ticketCount}</p>
                  <p className="text-xs text-white/50">观影次数</p>
                </div>
              </div>
            </div>

            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">我的想看</p>
                <Link href="/audience" className="text-xs text-brand">去影讯</Link>
              </div>
              {wantList.length === 0 ? <p className="text-xs text-muted">还没有想看的影片</p> : null}
              {wantList.map((film) => (
                <Link key={film.filmId} href={`/audience/films/${film.filmId}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={film.poster} alt={film.title} className="h-12 w-9 rounded object-cover" />
                  <span className="flex-1">{film.title}</span>
                  <span className="text-muted">{film.releaseDate ? film.releaseDate.slice(0, 10) : "已上映"}</span>
                </Link>
              ))}
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">消息中心 {unread > 0 ? <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">{unread}</span> : null}</p>
                <Link href="/audience/messages" className="text-xs text-brand">查看全部</Link>
                {unread > 0 ? <button type="button" className="text-xs text-brand" onClick={readAll}>全部已读</button> : null}
              </div>
              {messages.length === 0 ? <p className="text-xs text-muted">暂无消息</p> : null}
              {messages.slice(0, 5).map((row) => (
                <div key={row.messageId} className="rounded-xl border border-line px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={row.readStatus === 0 ? "font-medium" : "text-muted"}>{row.title}</span>
                    <span className="text-muted">{when(row.createTime)}</span>
                  </div>
                  <p className="mt-1 text-muted">{row.content}</p>
                </div>
              ))}
            </Card>

            <Card className="space-y-2">
              <p className="text-sm font-semibold">储值卡充值</p>
              <p className="text-xs text-muted">演示环境为模拟到账，接入支付后走真实扣款</p>
              <div className="flex gap-2">
                {[100, 200, 500].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRecharge(value)}
                    className={`min-h-10 flex-1 rounded-xl text-xs ${recharge === value ? "bg-brand text-white" : "bg-surface text-muted"}`}
                  >
                    ¥{value}
                  </button>
                ))}
                <input
                  type="number"
                  className="w-24 rounded-xl border border-line px-2 text-right text-sm"
                  value={recharge}
                  onChange={(event) => setRecharge(Number(event.target.value))}
                />
              </div>
              <Button onClick={doRecharge}>充值 ¥{recharge}</Button>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm font-semibold">积分兑换影票券</p>
              <p className="text-xs text-muted">100 积分 = 1 元，单次最多 20 元</p>
              <div className="flex gap-2">
                <input className={inputClass} type="number" value={points} step={100} onChange={(event) => setPoints(Number(event.target.value))} />
                <Button onClick={exchange}>兑换</Button>
              </div>
            </Card>

            <Card>
              <p className="text-sm font-semibold">我的优惠券</p>
              <div className="mt-2 space-y-2">
                {profile.coupons.length === 0 ? <p className="text-xs text-muted">暂无可用券</p> : null}
                {profile.coupons.map((coupon) => {
                  const days = coupon.daysLeft ?? 99;
                  return (
                    <div key={coupon.couponId} className="flex items-center justify-between rounded-xl border border-dashed border-line px-3 py-2 text-xs">
                      <span>{coupon.couponName}</span>
                      <span className="flex items-center gap-2">
                        {days <= 3 ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">{days <= 0 ? "已过期" : `${days} 天后过期`}</span> : null}
                        <span className="text-muted">有效期至 {when(coupon.effectiveTo)}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <p className="text-sm font-semibold">储值明细</p>
              <div className="mt-2 space-y-2">
                {balanceLogs.length === 0 ? <p className="text-xs text-muted">暂无储值记录</p> : null}
                {balanceLogs.map((log, index) => (
                  <div key={index} className="flex items-center justify-between text-xs">
                    <span className="text-muted">{log.remark} · {when(log.createTime)}</span>
                    <span className={log.amount > 0 ? "text-emerald-600" : "text-rose-600"}>{log.amount > 0 ? "+" : ""}¥{Math.abs(log.amount).toFixed(2)}</span>
                  </div>
                ))}
                {balanceLogs.length < balanceTotal ? (
                  <button type="button" className="w-full text-center text-xs text-brand" onClick={loadMoreBalance}>
                    加载更多（{balanceLogs.length}/{balanceTotal}）
                  </button>
                ) : null}
              </div>
            </Card>

            <Card>
              <p className="text-sm font-semibold">积分流水</p>
              <div className="mt-2 space-y-2">
                {pointLogs.length === 0 ? <p className="text-xs text-muted">暂无流水</p> : null}
                {pointLogs.map((log, index) => (
                  <div key={index} className="flex items-center justify-between text-xs">
                    <span className="text-muted">{log.remark} · {when(log.createTime)}</span>
                    <span className={log.points > 0 ? "text-emerald-600" : "text-rose-600"}>{log.points > 0 ? "+" : ""}{log.points}</span>
                  </div>
                ))}
                {pointLogs.length < pointTotal ? (
                  <button type="button" className="w-full text-center text-xs text-brand" onClick={loadMorePoints}>
                    加载更多（{pointLogs.length}/{pointTotal}）
                  </button>
                ) : null}
              </div>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm font-semibold">修改密码</p>
              <input className={inputClass} type="password" placeholder="原密码" value={pwd.old} onChange={(event) => setPwd({ ...pwd, old: event.target.value })} />
              <input className={inputClass} type="password" placeholder="新密码（至少 8 位）" value={pwd.next} onChange={(event) => setPwd({ ...pwd, next: event.target.value })} />
              <input className={inputClass} type="password" placeholder="确认新密码" value={pwd.confirm} onChange={(event) => setPwd({ ...pwd, confirm: event.target.value })} />
              <Button onClick={changePassword}>保存新密码</Button>
            </Card>

            <div className="grid grid-cols-2 gap-2">
              <Link href="/audience/orders"><Button variant="ghost" className="w-full">我的订单</Button></Link>
              <Link href="/audience/snacks"><Button variant="ghost" className="w-full">我的卖品</Button></Link>
              <Button variant="ghost" onClick={logout}>退出登录</Button>
            </div>
          </>
        ) : null}
      </div>

      <Toast message={toast} />
    </H5Shell>
  );
}
