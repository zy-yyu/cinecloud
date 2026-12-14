"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, getSession, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Button, Card, ErrorBox, Loading, Toast } from "@/components/ui";

type Quote = {
  originalAmount: number;
  seatAmount: number;
  memberDiscount: number;
  couponAmount: number;
  pointsDeduct: number;
  payableAmount: number;
  availablePoints: number;
  pointsUsed: number;
  lines: { seatNo: string; seatType: number; price: number }[];
};

type Coupon = { couponId: number; couponName: string; faceValue: number; minAmount: number; effectiveTo: string; status?: "usable" | "used" | "expired" };

export default function CheckoutPage() {
  const params = useSearchParams();
  const router = useRouter();
  const screeningId = Number(params.get("screeningId"));
  const seatIds = (params.get("ids") ?? "").split(",").filter(Boolean).map(Number);
  const expireAt = Number(params.get("exp") ?? 0);
  const [left, setLeft] = useState(() => (expireAt ? Math.max(0, Math.floor((expireAt - Date.now()) / 1000)) : 0));

  const [quote, setQuote] = useState<Quote | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponId, setCouponId] = useState<number | undefined>(undefined);
  const [usePoints, setUsePoints] = useState(false);
  const [channel, setChannel] = useState("WECHAT");
  const [orderNo, setOrderNo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadQuote = useCallback(async (nextCouponId?: number, nextUsePoints?: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<Quote>("/api/orders/quote", {
        method: "POST",
        body: JSON.stringify({ screeningId, seatIds, couponId: nextCouponId, usePoints: nextUsePoints }),
      });
      setQuote(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "试算失败");
    } finally {
      setLoading(false);
    }
  }, [screeningId, seatIds]);

  useEffect(() => {
    if (!expireAt) return;
    const timer = setInterval(() => setLeft(Math.max(0, Math.floor((expireAt - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [expireAt]);

  useEffect(() => {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    void loadQuote();
    api<Coupon[]>("/api/member/coupons").then(setCoupons).catch(() => setCoupons([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    setPaying(true);
    setError(null);
    try {
      // 订单只创建一次：支付失败（例如余额不足）后换支付方式只重试支付，不会重复下单
      let current = orderNo;
      if (!current) {
        const created = await api<{ orderNo: string }>("/api/orders", {
          method: "POST",
          body: JSON.stringify({ screeningId, seatIds, couponId, usePoints }),
        });
        current = created.orderNo;
        setOrderNo(current);
      }
      await api(`/api/orders/${current}/pay`, { method: "POST", body: JSON.stringify({ payChannel: channel }) });
      router.push(`/audience/tickets/${current}?paid=1`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "支付失败";
      setToast(message.includes("余额") ? `${message}，可切换到微信或支付宝再试` : message);
    } finally {
      setPaying(false);
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title="确认订单" back="/audience" />

      <div className="space-y-3 p-4">
        {loading ? <Loading text="正在试算价格…" /> : null}
        {error ? <ErrorBox message={error} onRetry={() => loadQuote(couponId, usePoints)} /> : null}

        {expireAt ? (
          <div className={`rounded-xl px-3 py-2 text-xs ${left > 0 ? "bg-brand-soft text-brand" : "bg-rose-50 text-rose-700"}`}>
            {left > 0
              ? `座位已锁定 ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}，超时需重新选座`
              : "锁座已过期，请重新选择座位"}
          </div>
        ) : null}

        {quote ? (
          <>
            <Card>
              <p className="text-sm font-semibold">座位</p>
              <p className="mt-2 text-xs text-muted">{quote.lines.map((line) => line.seatNo).join("、")}</p>
              <p className="mt-1 text-xs text-muted">共 {quote.lines.length} 张</p>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm font-semibold">价格明细</p>
              <Row label="座位原价" value={quote.originalAmount} />
              <Row label="会员折扣" value={-quote.memberDiscount} />
              <Row label="优惠券" value={-quote.couponAmount} />
              <Row label="积分抵扣" value={-quote.pointsDeduct} />
              <div className="flex items-center justify-between border-t border-line pt-2">
                <span className="text-sm">应付</span>
                <span className="font-mono text-lg font-semibold text-brand">¥{yuan(quote.payableAmount)}</span>
              </div>
            </Card>

            <Card className="space-y-3">
              <p className="text-sm font-semibold">优惠</p>
              <select
                className="min-h-11 w-full rounded-xl border border-line px-3 text-sm"
                value={couponId ?? ""}
                onChange={(event) => {
                  const next = event.target.value ? Number(event.target.value) : undefined;
                  setCouponId(next);
                  void loadQuote(next, usePoints);
                }}
              >
                <option value="">不使用优惠券</option>
                {coupons
                  .filter((coupon) => !coupon.status || coupon.status === "usable")
                  .map((coupon) => {
                    // 券门槛按「会员折扣后」的金额判断，和下单时的校验保持一致
                    const base = quote.originalAmount - quote.memberDiscount;
                    const unmet = coupon.minAmount > base;
                    return (
                      <option key={coupon.couponId} value={coupon.couponId} disabled={unmet}>
                        {coupon.couponName}（满 {coupon.minAmount} 减 {coupon.faceValue}）{unmet ? `：还差 ¥${yuan(coupon.minAmount - base)}` : ""}
                      </option>
                    );
                  })}
              </select>

              {quote ? <p className="text-xs text-muted">可用积分 {quote.availablePoints}，本单最多抵扣 ¥{yuan(Math.min(quote.availablePoints / 100, 20))}{quote.pointsUsed > 0 ? `，已抵 ¥${yuan(quote.pointsDeduct)}` : ""}</p> : null}

              <label className="flex items-center justify-between text-sm">
                <span>使用积分抵扣（100 积分 = 1 元）</span>
                <input
                  type="checkbox"
                  className="size-5"
                  checked={usePoints}
                  onChange={(event) => {
                    setUsePoints(event.target.checked);
                    void loadQuote(couponId, event.target.checked);
                  }}
                />
              </label>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm font-semibold">支付方式</p>
              {orderNo ? <p className="text-xs text-muted">订单已创建：{orderNo}，换支付方式后可直接重试</p> : null}
              <div className="flex gap-2">
                {[
                  { value: "WECHAT", label: "微信" },
                  { value: "ALIPAY", label: "支付宝" },
                  { value: "BALANCE", label: "储值卡余额" },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setChannel(item.value)}
                    className={`min-h-10 flex-1 rounded-xl text-xs ${channel === item.value ? "bg-brand text-white" : "bg-surface text-muted"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </Card>

            {left > 0 || !expireAt ? (
              <Button className="w-full" onClick={submit} disabled={paying}>
                {paying ? "支付中…" : `支付 ¥${yuan(quote.payableAmount)}`}
              </Button>
            ) : (
              <Button className="w-full" onClick={() => router.push(`/audience/screenings/${screeningId}`)}>
                重新选座
              </Button>
            )}
            <p className="text-center text-xs text-muted">模拟支付：点击后直接出票，不接第三方支付</p>
          </>
        ) : null}
      </div>

      <Toast message={toast} tone="error" />
    </H5Shell>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-xs text-muted">
      <span>{label}</span>
      <span className="font-mono">{value === 0 ? "¥0.00" : `${value > 0 ? "" : "-"}¥${yuan(Math.abs(value))}`}</span>
    </div>
  );
}
