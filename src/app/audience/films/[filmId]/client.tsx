"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, getSession, when, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Empty, ErrorBox, Loading, RateStars } from "@/components/ui";

type Film = { filmId: number; title: string; poster: string; category: string; duration: number; score: number; director: string; actors: string; synopsis: string; releaseDate: string | null; wantCount: number; versions: { versionName: string; language: string }[] };
type Review = { reviewId: number; nickname: string; filmScore: number; serviceScore: number | null; content: string | null; createTime: string };
type ReviewData = { summary: { avgFilmScore: number; avgServiceScore: number; count: number }; list: Review[] };

type Screening = { screeningId: number; startTime: string; endTime: string; versionName: string; basePrice: number; totalSeat: number; soldCount: number; remain: number; cinemaId: number; hallId: number; hallName: string };

const dayOptions = Array.from({ length: 4 }, (_, index) => {
  const date = new Date();
  date.setDate(date.getDate() + index);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    value: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    label: index === 0 ? "今天" : index === 1 ? "明天" : `${date.getMonth() + 1}/${date.getDate()}`,
  };
});

export default function FilmDetailPage() {
  const params = useParams<{ filmId: string }>();
  const router = useRouter();
  const filmId = Number(params.filmId);
  const [film, setFilm] = useState<Film | null>(null);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [date, setDate] = useState(dayOptions[0].value);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upcoming, setUpcoming] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [wantCount, setWantCount] = useState(0);
  const [reviewData, setReviewData] = useState<ReviewData | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);

  const loadScreenings = useCallback(async (day: string) => {
    setLoading(true);
    setError(null);
    try {
      const cinemaId = Number(window.localStorage.getItem("cinecloud.cinema") ?? 0);
      const list = await api<Screening[]>("/api/screenings", { query: { filmId, date: day, cinemaId: cinemaId || undefined } });
      setScreenings(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "场次加载失败");
    } finally {
      setLoading(false);
    }
  }, [filmId]);

  useEffect(() => {
    api<ReviewData>(`/api/films/${filmId}/reviews`)
      .then(setReviewData)
      .catch(() => setReviewData(null));
  }, [filmId]);

  useEffect(() => {
    if (getSession()) {
      api<{ wanted: boolean; wantCount: number }>("/api/member/want-watch", { query: { filmId } })
        .then((data) => {
          setWanted(data.wanted);
          setWantCount(data.wantCount);
        })
        .catch(() => {});
    }
    api<Film>(`/api/films/${filmId}`)
      .then((data) => {
        setFilm(data);
        const today = new Date();
        const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        setUpcoming(Boolean(data.releaseDate && data.releaseDate.slice(0, 10) > todayKey));
        setWantCount(data.wantCount ?? 0);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "影片加载失败"));
    void loadScreenings(date);
  }, [filmId, date, loadScreenings]);

  return (
    <H5Shell>
      <H5Header title={film?.title ?? "影片详情"} back="/audience" />

      {film ? (
        <div className="relative bg-[#0b1220] pb-6 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={film.poster} alt={film.title} className="h-56 w-full object-cover opacity-60" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b1220] to-transparent p-4">
            <h2 className="text-xl font-semibold">{film.title}</h2>
            <p className="mt-1 text-xs text-white/70">
              {film.category} · {film.duration} 分钟 · 评分 {Number(film.score).toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-white/50">导演 {film.director} · {film.actors}</p>
            {film.versions.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {film.versions.map((version) => (
                  <span key={`${version.versionName}-${version.language}`} className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] text-white/80">
                    {version.versionName} · {version.language}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {film ? <p className="px-4 py-3 text-sm leading-6 text-muted">{film.synopsis}</p> : null}

      {reviewData ? (
        <div className="px-4 pb-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">观众评价</p>
              {reviewData.summary.count > 0 ? (
                <p className="text-xs text-muted">
                  {reviewData.summary.avgFilmScore.toFixed(1)} 分 · {reviewData.summary.count} 条评价
                </p>
              ) : null}
            </div>

            {reviewData.list.length === 0 ? (
              <p className="mt-3 text-xs text-muted">暂无评价，观影后可在订单里评价</p>
            ) : (
              <div className="mt-3 space-y-3">
                {(showAllReviews ? reviewData.list : reviewData.list.slice(0, 5)).map((review) => (
                  <div key={review.reviewId} className="border-b border-line pb-2 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted">{review.nickname}</span>
                      <RateStars value={review.filmScore ?? 0} />
                    </div>
                    {review.content ? <p className="mt-1 text-sm leading-6">{review.content}</p> : null}
                    <p className="mt-1 text-[11px] text-muted">{review.createTime}</p>
                  </div>
                ))}
                {reviewData.list.length > 5 ? (
                  <button type="button" className="text-xs text-brand" onClick={() => setShowAllReviews(!showAllReviews)}>
                    {showAllReviews ? "收起" : `查看全部 ${reviewData.list.length} 条`}
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {film ? (
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={async () => {
              if (!getSession()) {
                router.push("/audience/login");
                return;
              }
              try {
                const data = await api<{ wanted: boolean; wantCount: number }>("/api/member/want-watch", {
                  method: "POST",
                  body: JSON.stringify({ filmId }),
                });
                setWanted(data.wanted);
                setWantCount(data.wantCount);
              } catch {
                // 失败时保持原状态，下一次点击会重试
              }
            }}
            className={`min-h-10 w-full rounded-xl border text-sm ${wanted ? "border-brand bg-brand-soft text-brand" : "border-line bg-white text-muted"}`}
          >
            {wanted ? "已想看" : "想看"} · {wantCount} 人
          </button>
        </div>
      ) : null}

      {upcoming ? (
        <div className="px-4 pb-3">
          <div className="rounded-2xl bg-brand-soft p-4 text-center">
            <p className="text-sm font-semibold text-brand">定档 {film?.releaseDate?.slice(0, 10)}</p>
            <p className="mt-1 text-xs text-brand/80">影片尚未上映，敬请期待</p>
          </div>
        </div>
      ) : null}

      {upcoming ? null : (
      <div className="flex gap-2 overflow-x-auto px-4 pb-3">
        {dayOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              setDate(option.value);
              void loadScreenings(option.value);
            }}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm ${date === option.value ? "bg-brand text-white" : "bg-white text-muted"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
      )}

      <div className="space-y-3 px-4 pb-6">
        {upcoming ? null : loading ? <Loading text="正在查询场次…" /> : null}
        {error ? <ErrorBox message={error} onRetry={() => loadScreenings(date)} /> : null}
        {!upcoming && !loading && !error && screenings.length === 0 ? <Empty title="当天暂无场次" hint="换个日期看看" /> : null}

        {Object.entries(
          (upcoming ? [] : screenings).reduce<Record<string, Screening[]>>((groups, item) => {
            const key = item.hallName || "影厅";
            groups[key] = [...(groups[key] ?? []), item];
            return groups;
          }, {}),
        ).map(([hallName, list]) => (
          <div key={hallName} className="space-y-2">
            <p className="px-1 text-xs text-muted">{hallName}</p>
            {list.map((item) => {
              const soldOut = item.remain <= 0;
              const tight = !soldOut && item.remain <= 10;
              const card = (
                <>
                  <div>
                    <p className="font-mono text-lg font-semibold">{when(item.startTime).slice(-5)}</p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                      <span>{item.versionName} · 余票 {item.remain}</span>
                      {soldOut ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-600">满场</span> : null}
                      {tight ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">余票紧张</span> : null}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-base font-semibold text-brand">¥{yuan(item.basePrice)}</p>
                    <p className="mt-1 text-xs text-muted">{soldOut ? "已售罄" : "起"}</p>
                  </div>
                </>
              );

              return soldOut ? (
                <div key={item.screeningId} aria-disabled className="flex items-center justify-between rounded-2xl bg-white p-4 opacity-50 shadow-sm">
                  {card}
                </div>
              ) : (
                <Link key={item.screeningId} href={`/audience/screenings/${item.screeningId}`} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
                  {card}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </H5Shell>
  );
}
