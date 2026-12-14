"use client";

import { useCallback, useEffect, useState } from "react";
import { merchantNav } from "@/app/merchant/nav";
import { api } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Toast, inputClass } from "@/components/ui";

type Film = {
  filmId: number;
  title: string;
  category: string;
  duration: number;
  score: number;
  director: string;
  actors: string;
  poster: string;
  status: number;
  releaseDate: string | null;
  wantCount: number;
  versions: string[];
};

const empty = { title: "", category: "剧情", duration: 120, score: 8, director: "", actors: "", synopsis: "", poster: "", versions: "2D|国语, 3D|国语" };

export default function FilmsPage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const [films, setFilms] = useState<Film[]>([]);
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setFilms(await api<Film[]>("/api/merchant/films"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "影片库加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function create() {
    try {
      await api("/api/merchant/films", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          versions: form.versions.split(",").map((item) => item.trim()).filter(Boolean),
        }),
      });
      setToast("影片已入库");
      setForm(empty);
      setOpen(false);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "新增失败");
    }
  }

  async function toggle(film: Film) {
    try {
      await api(`/api/merchant/films/${film.filmId}`, { method: "POST", body: JSON.stringify({ status: film.status === 1 ? 0 : 1 }) });
      setToast(film.status === 1 ? "已下线" : "已上线");
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "操作失败");
    }
  }

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <Card className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">影片库</h2>
            <p className="mt-1 text-xs text-muted">上线后才会出现在观众端影讯与排片里</p>
          </div>
          <Button onClick={() => setOpen(!open)}>{open ? "收起" : "新增影片"}</Button>
        </Card>

        {open ? (
          <Card className="grid gap-3 md:grid-cols-3">
            <label className="text-xs text-muted">
              影片名称
              <input className={inputClass} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </label>
            <label className="text-xs text-muted">
              类型
              <input className={inputClass} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </label>
            <label className="text-xs text-muted">
              片长（分钟）
              <input type="number" className={inputClass} value={form.duration} onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })} />
            </label>
            <label className="text-xs text-muted">
              评分
              <input type="number" step="0.1" className={inputClass} value={form.score} onChange={(event) => setForm({ ...form, score: Number(event.target.value) })} />
            </label>
            <label className="text-xs text-muted">
              导演
              <input className={inputClass} value={form.director} onChange={(event) => setForm({ ...form, director: event.target.value })} />
            </label>
            <label className="text-xs text-muted">
              主演
              <input className={inputClass} value={form.actors} onChange={(event) => setForm({ ...form, actors: event.target.value })} />
            </label>
            <label className="text-xs text-muted md:col-span-2">
              简介
              <input className={inputClass} value={form.synopsis} onChange={(event) => setForm({ ...form, synopsis: event.target.value })} />
            </label>
            <label className="text-xs text-muted">
              海报地址（留空用默认）
              <input className={inputClass} value={form.poster} onChange={(event) => setForm({ ...form, poster: event.target.value })} placeholder="/posters/film-1.svg" />
              <input
                className={inputClass}
                value={form.versions}
                onChange={(event) => setForm({ ...form, versions: event.target.value })}
                placeholder="版本，如 2D|国语, 3D|国语"
              />
            </label>
            <div className="md:col-span-3">
              <Button onClick={create}>保存</Button>
            </div>
          </Card>
        ) : null}

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && films.length === 0 ? <Empty title="影片库是空的" hint="先新增一部影片" /> : null}

        {films.length > 0 ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">影片</th>
                    <th className="py-2">类型</th>
                    <th className="py-2">片长</th>
                    <th className="py-2">评分</th>
                    <th className="py-2">导演</th>
                    <th className="py-2">上映日期</th>
                    <th className="py-2">想看</th>
                    <th className="py-2">版本</th>
                    <th className="py-2">状态</th>
                    <th className="py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {films.map((film) => (
                    <tr key={film.filmId} className="border-t border-line">
                      <td className="py-2">{film.title}</td>
                      <td className="py-2 text-muted">{film.category}</td>
                      <td className="py-2">{film.duration} 分钟</td>
                      <td className="py-2 font-mono">{film.score.toFixed(1)}</td>
                      <td className="py-2 text-muted">{film.director || "-"}</td>
                      <td className="py-2 text-muted">{film.releaseDate ? film.releaseDate.slice(0, 10) : "-"}</td>
                      <td className="py-2 font-mono">{film.wantCount} 人</td>
                      <td className="py-2 text-muted">
                        <button
                          type="button"
                          className="text-left text-brand"
                          title="点击维护版本"
                          onClick={async () => {
                            const next = window.prompt("版本格式：2D|国语, 3D|国语", film.versions.join(", "));
                            if (next === null) return;
                            try {
                              const result = await api<{ versions: string[] }>(`/api/merchant/films/${film.filmId}/versions`, {
                                method: "PUT",
                                body: JSON.stringify({ versions: next.split(",").map((item) => item.trim()).filter(Boolean) }),
                              });
                              setToast(`${film.title} 版本已更新为 ${result.versions.join("、")}`);
                              void load();
                            } catch (err) {
                              setToast(err instanceof Error ? err.message : "版本更新失败");
                            }
                          }}
                        >
                          {film.versions.length > 0 ? film.versions.join("、") : "未设置"}
                        </button>
                      </td>
                      <td className="py-2">
                        <Badge tone={film.status === 1 ? "2" : "4"}>
                          {film.status === 1 ? (film.releaseDate && new Date(film.releaseDate) > new Date() ? "即将上映" : "上映中") : "已下线"}
                        </Badge>
                      </td>
                      <td className="py-2">
                        <button type="button" className="text-brand" onClick={() => toggle(film)}>
                          {film.status === 1 ? "下线" : "上线"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
      </div>

      <Toast message={toast} />
    </PcShell>
  );
}
