"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, getSession } from "@/lib/client";
import { H5Shell } from "@/components/h5";
import { Empty, ErrorBox, Loading } from "@/components/ui";

type Cinema = { cinemaId: number; name: string; address: string };
type Film = { filmId: number; title: string; poster: string; category: string; duration: number; score: number; actors: string; synopsis: string; releaseDate: string | null; wantCount: number };

export default function AudienceHome() {
  const [cinemas, setCinemas] = useState<Cinema[]>([]);
  const [cinemaId, setCinemaId] = useState<number | null>(null);
  const [films, setFilms] = useState<Film[]>([]);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("全部");
  const keywordReady = useRef(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [mode, setMode] = useState<"now" | "coming">("now");
  const [comingFilms, setComingFilms] = useState<Film[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (cid: number | null, word: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await api<Film[]>("/api/films", { query: { cinemaId: cid ?? undefined, keyword: word || undefined } });
      const today = new Date();
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      const isComing = (film: Film) => Boolean(film.releaseDate && film.releaseDate.slice(0, 10) > todayKey);
      setFilms(list.filter((film) => !isComing(film)));
      setComingFilms(list.filter(isComing));
      setCategory("全部");
    } catch (err) {
      setError(err instanceof Error ? err.message : "影讯加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  // 输入关键词 300ms 后再查，避免每敲一个字打一次接口
  useEffect(() => {
    try {
      setRecent(JSON.parse(window.localStorage.getItem("cinecloud.recentSearch") ?? "[]").slice(0, 5));
    } catch {
      setRecent([]);
    }
  }, []);

  function remember(word: string) {
    const value = word.trim();
    if (!value) return;
    const next = [value, ...recent.filter((item) => item !== value)].slice(0, 5);
    setRecent(next);
    window.localStorage.setItem("cinecloud.recentSearch", JSON.stringify(next));
  }

  useEffect(() => {
    if (!keywordReady.current) {
      keywordReady.current = true;
      return;
    }
    const timer = setTimeout(() => void load(cinemaId, keyword), 300);
    return () => clearTimeout(timer);
  }, [keyword, cinemaId, load]);

  useEffect(() => {
    let alive = true;
    api<Cinema[]>("/api/cinemas")
      .then((list) => {
        if (!alive) return;
        setCinemas(list);
        const saved = Number(window.localStorage.getItem("cinecloud.cinema") ?? 0);
        const first = list.find((cinema) => cinema.cinemaId === saved)?.cinemaId ?? list[0]?.cinemaId ?? null;
        setCinemaId(first);
        void load(first, "");
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : "影城加载失败");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [load]);

  const session = getSession();

  const visibleFilms = mode === "coming" ? comingFilms : films.filter((film) => category === "全部" || film.category.startsWith(category));
  const selectedCinema = cinemas.find((cinema) => cinema.cinemaId === cinemaId) ?? null;

  return (
    <H5Shell>
      <div className="bg-gradient-to-br from-[#0b1220] to-[#1f2a44] px-4 pb-6 pt-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-white/50">正在放映</p>
            <h1 className="mt-1 text-xl font-semibold">智影云 · 影院购票</h1>
          </div>
          <Link href={session ? "/audience/member" : "/audience/login"} className="rounded-full bg-white/10 px-3 py-1.5 text-xs">
            {session ? session.userName : "登录"}
          </Link>
        </div>

        <select
          aria-label="选择影城"
          className="mt-4 w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none"
          value={cinemaId ?? ""}
          onChange={(event) => {
            const next = Number(event.target.value);
            setCinemaId(next);
            window.localStorage.setItem("cinecloud.cinema", String(next));
            void load(next, keyword);
            document.getElementById("film-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          {cinemas.map((cinema) => (
            <option key={cinema.cinemaId} value={cinema.cinemaId} className="text-black">
              {cinema.name}
            </option>
          ))}
        </select>
        {selectedCinema ? <p className="mt-2 text-xs text-white/50">{selectedCinema.address}</p> : null}

        <input
          className="mt-3 w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/40 outline-none"
          placeholder="搜索影片名称"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") remember(keyword);
          }}
        />

        {keyword.length === 0 && recent.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/60">
            <span>最近搜索</span>
            {recent.map((word) => (
              <span key={word} className="flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-white/80">
                <button type="button" onClick={() => setKeyword(word)}>{word}</button>
                <button
                  type="button"
                  aria-label={`删除 ${word}`}
                  className="text-white/50"
                  onClick={() => {
                    const next = recent.filter((item) => item !== word);
                    setRecent(next);
                    window.localStorage.setItem("cinecloud.recentSearch", JSON.stringify(next));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              className="text-white/50"
              onClick={() => {
                setRecent([]);
                window.localStorage.removeItem("cinecloud.recentSearch");
              }}
            >
              清空
            </button>
          </div>
        ) : null}
      </div>

      <div className="px-4 py-4">
        <div id="film-list" className="mb-3 flex gap-2">
          {[
            { value: "now" as const, label: "正在热映" },
            { value: "coming" as const, label: "即将上映" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setMode(item.value)}
              className={`min-h-9 rounded-full px-4 text-xs ${mode === item.value ? "bg-brand text-white" : "bg-white text-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? <Loading text="正在加载影讯…" /> : null}
        {error ? <ErrorBox message={error} onRetry={() => load(cinemaId, keyword)} /> : null}
        {!loading && !error && visibleFilms.length === 0 ? (
          <Empty title={mode === "coming" ? "暂无即将上映的影片" : "暂无正在上映的影片"} hint={mode === "coming" ? "过几天再来看看" : "换个关键词或影城试试"} />
        ) : null}

        {mode === "now" && films.length > 0 ? (
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {["全部", ...Array.from(new Set(films.map((film) => film.category.split("/")[0])))].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`min-h-9 shrink-0 rounded-full px-3 text-xs ${category === item ? "bg-brand text-white" : "bg-white text-muted"}`}
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          {visibleFilms.map((film) => (
            <Link key={film.filmId} href={`/audience/films/${film.filmId}`} className="overflow-hidden rounded-2xl bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={film.poster} alt={film.title} loading="lazy" decoding="async" className="h-48 w-full object-cover" />
              <div className="p-3">
                <p className="truncate text-sm font-semibold">{film.title}</p>
                {mode === "coming" && film.releaseDate ? (
                  <p className="mt-0.5 text-[11px] text-muted">{film.releaseDate.slice(5, 10)} 上映</p>
                ) : null}
                <p className="mt-1 flex items-center justify-between text-xs text-muted">
                  <span className="truncate">{mode === "coming" && film.wantCount > 0 ? `${film.wantCount} 人想看` : film.category}</span>
                  <span className="font-mono text-amber-600">{Number(film.score).toFixed(1)}</span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <p className="px-4 pb-4 text-center text-xs text-muted">选座购票 · 电子票入场 · 会员积分与优惠券</p>
    </H5Shell>
  );
}
