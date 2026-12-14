"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, when, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Badge, Button, Empty, ErrorBox, Loading, RateStars, Toast } from "@/components/ui";

type OrderRow = {
  order: { orderNo: string; orderStatus: number; payableAmount: number; createTime: string; lockExpireTime: string | null };
  pendingRefund: boolean;
  filmTitle: string;
  poster: string;
  startTime: string;
  versionName: string;
  filmId: number;
  verified: boolean;
  hasReview: boolean;
};

function lockRemain(expire: string | null, now: number) {
  if (!expire || now === 0) return "";
  const ms = new Date(expire).getTime() - now;
  if (ms <= 0) return "锁座已超时，座位已释放";
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `锁座剩余 ${minutes}:${String(seconds).padStart(2, "0")}，超时自动释放`;
}

const filters = [
  { value: "", label: "全部" },
  { value: "0", label: "待支付" },
  { value: "2", label: "已出票" },
  { value: "4", label: "已退款" },
  { value: "5", label: "已关闭" },
  { value: "6", label: "已改签" },
];

export default function OrdersPage() {
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [reviewing, setReviewing] = useState<OrderRow | null>(null);
  const [reviewForm, setReviewForm] = useState({ filmScore: 5, serviceScore: 0, content: "" });
  const [reviewBusy, setReviewBusy] = useState(false);
  const router = useRouter();
  const refreshedOrders = useRef<Set<string>>(new Set());

  const load = useCallback(async (value: string) => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<OrderRow[]>("/api/orders", { query: { status: value || undefined } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "订单加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  async function cancelOrder(orderNo: string) {
    if (!window.confirm("取消这一单？座位会立即释放。")) return;
    try {
      await api(`/api/orders/${orderNo}/cancel`, { method: "POST" });
      setToast("订单已取消，座位已释放");
      void load(status);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "取消失败");
    }
  }

  useEffect(() => {
    void load(status);
  }, [status, load]);

  // 待支付订单的锁座倒计时每秒走一格
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 锁座倒计时归零后自动拉一次订单，状态不会停在「待支付」
  useEffect(() => {
    if (now === 0) return;
    const expired = rows
      .filter((row) => row.order.orderStatus === 0 && row.order.lockExpireTime && new Date(row.order.lockExpireTime).getTime() <= now)
      .map((row) => row.order.orderNo)
      .filter((orderNo) => !refreshedOrders.current.has(orderNo));
    if (expired.length === 0) return;
    for (const orderNo of expired) refreshedOrders.current.add(orderNo);
    void load(status);
  }, [now, rows, status, load]);

  // 切回页面或每 30 秒刷新一次，支付/退票后状态不会停在旧值
  useEffect(() => {
    const refresh = () => void load(status);
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [status, load]);

  return (
    <H5Shell>
      <H5Header title="我的订单" />

      <div className="flex flex-wrap gap-2 px-4 py-3">
        {filters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatus(filter.value)}
            className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-3 text-xs ${status === filter.value ? "bg-brand text-white" : "bg-white text-muted"}`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="space-y-3 px-4 pb-6">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={() => load(status)} /> : null}
        {!loading && !error && rows.length === 0 ? <Empty title="还没有订单" hint="去影讯页挑一部电影吧" /> : null}

        {rows.map((row) => (
          <Link key={row.order.orderNo} href={`/audience/tickets/${row.order.orderNo}`} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={row.poster} alt={row.filmTitle} className="h-24 w-16 rounded-xl object-cover" />
            <div className="flex-1">
              <div className="flex items-start justify-between">
                <p className="text-sm font-semibold">{row.filmTitle}</p>
                <Badge tone={row.order.orderStatus}>{row.order.orderStatus === 2 ? "已出票" : row.order.orderStatus === 4 ? "已退款" : "待支付"}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted">{when(row.startTime)} · {row.versionName}</p>
              <p className="mt-2 font-mono text-sm text-brand">¥{yuan(row.order.payableAmount)}</p>
              {row.order.orderStatus === 0 ? (
                <p className="mt-1 text-xs text-amber-600">
                  {lockRemain(row.order.lockExpireTime, now)}
                  <span className="ml-2 text-brand">去支付 →</span>
                </p>
              ) : null}
              {row.order.orderStatus === 2 && row.verified ? (
                row.hasReview ? (
                  <p className="mt-1 text-xs text-muted">已评价</p>
                ) : (
                  <button
                    type="button"
                    className="mt-1 text-xs text-brand"
                    onClick={(event) => {
                      event.preventDefault();
                      setReviewForm({ filmScore: 5, serviceScore: 0, content: "" });
                      setReviewing(row);
                    }}
                  >
                    去评价
                  </button>
                )
              ) : null}
              {row.order.orderStatus !== 0 && row.filmId ? (
                <button
                  type="button"
                  className="mt-1 text-xs text-brand"
                  onClick={(event) => {
                    event.preventDefault();
                    router.push(`/audience/films/${row.filmId}`);
                  }}
                >
                  再看一次 →
                </button>
              ) : null}
              {row.order.orderStatus === 0 ? (
                <button
                  type="button"
                  className="mt-1 text-xs text-rose-600"
                  onClick={(event) => {
                    event.preventDefault();
                    void cancelOrder(row.order.orderNo);
                  }}
                >
                  取消订单
                </button>
              ) : null}
            </div>
          </Link>
        ))}
      </div>

      {reviewing ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4">
            <p className="text-sm font-semibold">评价「{reviewing.filmTitle}」</p>
            <p className="mt-1 text-xs text-muted">订单 {reviewing.order.orderNo}</p>

            <div className="mt-3">
              <p className="text-xs text-muted">影片评分（必填）</p>
              <RateStars size="lg" value={reviewForm.filmScore} onChange={(score) => setReviewForm({ ...reviewForm, filmScore: score })} />
            </div>

            <div className="mt-2">
              <p className="text-xs text-muted">服务评分（可选）</p>
              <RateStars value={reviewForm.serviceScore} onChange={(score) => setReviewForm({ ...reviewForm, serviceScore: score })} />
            </div>

            <textarea
              className="mt-3 min-h-20 w-full rounded-xl border border-line px-3 py-2 text-sm"
              placeholder="说说观影体验（选填，最多 500 字）"
              maxLength={500}
              value={reviewForm.content}
              onChange={(event) => setReviewForm({ ...reviewForm, content: event.target.value })}
            />

            <div className="mt-3 flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={() => setReviewing(null)} disabled={reviewBusy}>
                取消
              </Button>
              <Button
                className="flex-1"
                disabled={reviewBusy}
                onClick={async () => {
                  setReviewBusy(true);
                  try {
                    await api("/api/member/reviews", {
                      method: "POST",
                      body: JSON.stringify({
                        orderNo: reviewing.order.orderNo,
                        filmScore: reviewForm.filmScore,
                        serviceScore: reviewForm.serviceScore || undefined,
                        content: reviewForm.content || undefined,
                      }),
                    });
                    setRows((current) => current.map((row) => (row.order.orderNo === reviewing.order.orderNo ? { ...row, hasReview: true } : row)));
                    setToast("评价已提交，感谢反馈");
                    setReviewing(null);
                  } catch (err) {
                    setToast(err instanceof Error ? err.message : "评价提交失败");
                  } finally {
                    setReviewBusy(false);
                  }
                }}
              >
                {reviewBusy ? "提交中…" : "提交评价"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Toast message={toast} />
    </H5Shell>
  );
}
