"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getSession, when } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Message = { messageId: number; msgType: number; title: string; content: string; readStatus: number; createTime: string };

export default function MessagesPage() {
  const router = useRouter();
  const [list, setList] = useState<Message[]>([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [msgType, setMsgType] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ total: number; unread: number; list: Message[] }>("/api/member/messages", {
        query: { pageNo: page, pageSize: 10, msgType: msgType || undefined, unread: unreadOnly ? 1 : undefined },
      });
      setList(data.list);
      setTotal(data.total);
      setUnread(data.unread);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [page, msgType, unreadOnly]);

  useEffect(() => {
    if (!getSession()) {
      router.push("/audience/login");
      return;
    }
    void load();
  }, [router, load]);

  async function readOne(messageId: number) {
    const target = list.find((row) => row.messageId === messageId);
    if (!target || target.readStatus === 1) return;
    try {
      await api("/api/member/messages", { method: "POST", body: JSON.stringify({ messageId }) });
      setList(list.map((row) => (row.messageId === messageId ? { ...row, readStatus: 1 } : row)));
      setUnread((value) => Math.max(0, value - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    }
  }

  async function readAll() {
    try {
      await api("/api/member/messages", { method: "POST", body: JSON.stringify({}) });
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    }
  }

  return (
    <H5Shell nav={false}>
      <H5Header title="消息中心" back="/audience/member" />

      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setUnreadOnly(!unreadOnly);
              setPage(1);
            }}
            className={`min-h-9 shrink-0 rounded-xl px-3 text-xs ${unreadOnly ? "bg-rose-500 text-white" : "bg-white text-muted"}`}
          >
            未读
          </button>
          {[
            { value: 0, label: "全部" },
            { value: 1, label: "退票" },
            { value: 2, label: "充值" },
            { value: 3, label: "优惠券" },
            { value: 4, label: "系统" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setMsgType(item.value);
                setPage(1);
              }}
              className={`min-h-9 shrink-0 rounded-xl px-3 text-xs ${msgType === item.value ? "bg-brand text-white" : "bg-white text-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-muted">
          <span>共 {total} 条 · 未读 {unread}</span>
          {unread > 0 ? <button type="button" className="text-brand" onClick={readAll}>全部已读</button> : null}
        </div>

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && list.length === 0 ? <Empty title="暂无消息" hint="退票、充值等结果会在这里通知你" /> : null}

        {list.map((row) => (
          <Card key={row.messageId} className="space-y-1" onClick={() => readOne(row.messageId)}>
            <div className="flex items-center justify-between">
              <p className={row.readStatus === 0 ? "text-sm font-semibold" : "text-sm text-muted"}>
              {row.readStatus === 0 ? <span className="mr-1 inline-block size-2 rounded-full bg-rose-500 align-middle" /> : null}
              {row.title}
            </p>
              <span className="text-xs text-muted">{when(row.createTime)}</span>
            </div>
            <p className="text-xs text-muted">{row.content}</p>
          </Card>
        ))}

        {total > 10 ? (
          <div className="flex items-center justify-center gap-3 text-xs">
            <button type="button" className="text-muted disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
            <span className="text-muted">{page} / {Math.ceil(total / 10)}</span>
            <button type="button" className="text-muted disabled:opacity-40" disabled={page >= Math.ceil(total / 10)} onClick={() => setPage(page + 1)}>下一页</button>
          </div>
        ) : null}
      </div>
    </H5Shell>
  );
}
