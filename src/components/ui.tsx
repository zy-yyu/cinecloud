"use client";

import { useEffect, useState, type ReactNode } from "react";

export function Card({
  children,
  className = "",
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-sm font-semibold text-foreground">{children}</h2>
      {extra}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "brand" | "warn";
  onClick?: () => void;
}) {
  const toneClass = tone === "brand" ? "text-brand" : tone === "warn" ? "text-amber-600" : "text-foreground";
  return (
    <div onClick={onClick} className={`stat-rise rounded-2xl border border-line bg-white p-4 ${onClick ? "cursor-pointer hover:bg-surface" : ""}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${toneClass}`}>{typeof value === "number" ? <Ticker value={value} /> : value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const badges: Record<string, string> = {
  "0": "bg-amber-50 text-amber-700 border-amber-200",
  "1": "bg-sky-50 text-sky-700 border-sky-200",
  "2": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "3": "bg-rose-50 text-rose-700 border-rose-200",
  "4": "bg-slate-100 text-slate-600 border-slate-200",
  "5": "bg-slate-100 text-slate-600 border-slate-200",
  "6": "bg-violet-50 text-violet-700 border-violet-200",
};

export function Badge({ children, tone }: { children: ReactNode; tone?: string | number }) {
  const cls = badges[String(tone ?? "")] ?? "bg-slate-100 text-slate-600 border-slate-200";
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs ${cls}`}>{children}</span>;
}

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
  const styles =
    variant === "primary"
      ? "bg-brand text-white hover:bg-brand-strong"
      : variant === "danger"
        ? "bg-rose-600 text-white hover:bg-rose-700"
        : "border border-line bg-white text-foreground hover:bg-surface";
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-line/70 ${className}`} />;
}

export function Loading({ text = "加载中…", rows = 3 }: { text?: string; rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label={text}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      <span>{message}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="self-start rounded-lg border border-rose-300 px-3 py-1 text-xs">
          重试
        </button>
      ) : null}
    </div>
  );
}

export function RateStars({
  value,
  onChange,
  size = "sm",
}: {
  value: number;
  onChange?: (next: number) => void;
  size?: "sm" | "lg";
}) {
  const starClass = size === "lg" ? "text-2xl" : "text-base";
  return (
    <div className="flex items-center gap-0.5" role={onChange ? "radiogroup" : undefined} aria-label={onChange ? "评分" : undefined}>
      {[1, 2, 3, 4, 5].map((score) => {
        const active = score <= value;
        if (!onChange) {
          return (
            <span key={score} aria-hidden className={`${starClass} ${active ? "text-amber-500" : "text-line"}`}>
              ★
            </span>
          );
        }
        return (
          <button
            key={score}
            type="button"
            aria-label={`${score} 星`}
            aria-checked={value === score}
            role="radio"
            onClick={() => onChange(score)}
            className={`${starClass} min-h-8 min-w-8 ${active ? "text-amber-500" : "text-line"}`}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

export function Toast({
  message,
  tone = "success",
  action,
}: {
  message: string | null;
  tone?: "success" | "error";
  action?: { label: string; onClick: () => void };
}) {
  if (!message) return null;
  return (
    <div
      className={`fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2 text-sm text-white shadow-lg ${
        tone === "success" ? "bg-emerald-600" : "bg-rose-600"
      }`}
    >
      <span>{message}</span>
      {action ? (
        <button type="button" className="rounded-lg bg-white/20 px-2 py-0.5 text-xs" onClick={action.onClick}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";

/** 数字滚动：KPI 用，尊重「减少动态效果」设置 */
export function Ticker({ value, decimals = 0, prefix = "" }: { value: number; decimals?: number; prefix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 520;
    let frame = 0;
    const step = (time: number) => {
      const progress = Math.min(1, (time - start) / duration);
      setDisplay(value * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{prefix}{display.toFixed(decimals)}</>;
}

/** 迷你趋势线：纯 SVG，不引图表库 */
export function Sparkline({ points, className = "" }: { points: number[]; className?: string }) {
  if (points.length < 2) return <div className={`h-10 ${className}`} />;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = max - min || 1;
  const coords = points.map((value, index) => {
    const x = (index / (points.length - 1)) * 100;
    const y = 32 - ((value - min) / span) * 28;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  return (
    <svg viewBox="0 0 100 34" preserveAspectRatio="none" className={`h-10 w-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,34 ${coords.join(" ")} 100,34`} fill="url(#spark)" />
      <polyline points={coords.join(" ")} fill="none" stroke="var(--brand)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
