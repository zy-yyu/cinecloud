"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, getSession } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Empty, ErrorBox, Loading } from "@/components/ui";

type Coupon = { couponId: number; couponName: string; faceValue: number; minAmount: number; effectiveTo: string; status: "usable" | "used" | "expired"; daysLeft?: number };

const TABS = [
  { value: "usable", label: "可用" },
  { value: "used", label: "已用" },
  { value: "expired", label: "已过期" },
] as const;

export default function CouponsPage() {
  const router = useRouter();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("usable");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    api<Coupon[]>("/api/member/coupons")
      .then((list) => {
        const now = Date.now();
        setCoupons(list.map((coupon) => ({ ...coupon, daysLeft: Math.ceil((new Date(coupon.effectiveTo).getTime() - now) / 86_400_000) })));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"))
      .finally(() => setLoading(false));
  }, [router]);

  const shown = coupons.filter((coupon) => coupon.status === tab);

  return (
    <H5Shell nav={false}>
      <H5Header title="我的券包" back="/audience/member" />

      <div className="space-y-3 p-4">
        <div className="flex gap-2">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={`min-h-9 flex-1 rounded-xl text-xs ${tab === item.value ? "bg-brand text-white" : "bg-white text-muted"}`}
            >
              {item.label}（{coupons.filter((coupon) => coupon.status === item.value).length}）
            </button>
          ))}
        </div>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} /> : null}
        {!loading && shown.length === 0 ? <Empty title="这里还没有券" hint="积分兑换或活动发放后可在结算时抵扣" /> : null}

        {shown.map((coupon) => (
          <div
            key={coupon.couponId}
            className={`flex overflow-hidden rounded-2xl bg-white ${tab === "usable" ? "" : "opacity-60"}`}
          >
            <div className="flex w-24 flex-col items-center justify-center bg-brand-soft py-4 text-brand">
              <span className="font-mono text-xl">¥{coupon.faceValue.toFixed(0)}</span>
              <span className="mt-1 text-[10px]">满 {coupon.minAmount.toFixed(0)} 可用</span>
            </div>
            <div className="flex-1 px-3 py-3">
              <p className="text-sm font-medium">{coupon.couponName}</p>
              <p className="mt-1 text-xs text-muted">有效期至 {coupon.effectiveTo?.slice(0, 10)}</p>
              {tab === "usable" && (coupon.daysLeft ?? 99) <= 3 ? (
                <p className="mt-1 text-xs text-amber-600">{(coupon.daysLeft ?? 0) <= 1 ? "即将到期" : `${coupon.daysLeft} 天后过期`}</p>
              ) : null}
              {tab !== "usable" ? (
                <p className="mt-2 text-xs text-muted">{tab === "used" ? "已使用" : "已过期"}</p>
              ) : (
                <>
                  <p className="mt-2 text-xs text-brand">结算时选择即可抵扣</p>
                  <Link href="/audience" className="mt-1 inline-block text-xs text-brand underline">去使用</Link>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </H5Shell>
  );
}
