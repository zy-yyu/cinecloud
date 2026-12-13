"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  decideTaskAction,
  listTransferCandidatesAction,
  transferTaskAction,
  type TransferCandidate,
} from "@/app/console/workflow/actions";

/**
 * 审批常用语：点一下填进意见框，仍可继续编辑。
 * 注意别和操作按钮同名——「同意」这种字眼同时出现在按钮和常用语里，
 * 用户会犹豫该点哪个，自动化测试也会点错。
 */
const QUICK_COMMENTS = ["材料齐全，同意", "符合要求，同意", "请补充材料", "不符合要求，驳回"];

export function TaskActions({
  taskId,
  progress,
}: {
  taskId: string;
  /** 会签时的进度：已通过 / 总数 */
  progress?: { approved: number; total: number };
}) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const [transferOpen, setTransferOpen] = useState(false);
  const [candidates, setCandidates] = useState<TransferCandidate[]>([]);
  const [target, setTarget] = useState("");
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  function decide(action: "approve" | "reject") {
    setError("");
    startTransition(async () => {
      const result = await decideTaskAction({ taskId, action, comment });
      if (!result.ok) {
        setError(result.error ?? "操作失败");
        return;
      }
      setComment("");
      router.refresh();
    });
  }

  async function openTransfer() {
    setError("");
    setTransferOpen(true);
    if (candidates.length > 0) return;

    setLoadingCandidates(true);
    const result = await listTransferCandidatesAction();
    setLoadingCandidates(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    setCandidates(result.users);
    setTarget(result.users[0]?.id ?? "");
  }

  function confirmTransfer() {
    if (!target) return;
    setError("");
    startTransition(async () => {
      const result = await transferTaskAction({ taskId, toUserId: target, comment });
      if (!result.ok) {
        setError(result.error ?? "转办失败");
        return;
      }
      setTransferOpen(false);
      setComment("");
      router.refresh();
    });
  }

  return (
    <div className="mt-4 space-y-2">
      {progress && progress.total > 1 ? (
        <p className="text-xs text-muted">
          会签进度：{progress.approved}/{progress.total} 已通过
        </p>
      ) : null}

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={2}
        placeholder="审批意见（可选）"
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10"
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">常用：</span>
        {QUICK_COMMENTS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setComment(item)}
            className="rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-brand hover:text-brand"
          >
            {item}
          </button>
        ))}
        {comment ? (
          <button
            type="button"
            onClick={() => setComment("")}
            className="rounded-full px-2 py-1 text-xs text-muted underline-offset-2 hover:underline"
          >
            清空
          </button>
        ) : null}
      </div>

      {transferOpen ? (
        <div className="rounded-lg border border-line bg-surface/60 p-3">
          <p className="text-xs text-muted">把这条待办转给同事处理</p>
          {loadingCandidates ? (
            <p className="mt-2 text-xs text-muted">加载同事列表…</p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="rounded-lg border border-line bg-background px-3 py-1.5 text-sm"
              >
                {candidates.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}（{user.email}）
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={pending || !target}
                onClick={confirmTransfer}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              >
                确认转办
              </button>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted"
              >
                取消
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => decide("approve")}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            同意
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => decide("reject")}
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:border-red-300 hover:text-red-600 disabled:opacity-60"
          >
            驳回
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => void openTransfer()}
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition-colors hover:text-foreground disabled:opacity-60"
          >
            转办
          </button>
          {error ? <span className="text-xs text-red-500">{error}</span> : null}
          {pending ? <span className="text-xs text-muted">处理中…</span> : null}
        </div>
      )}
    </div>
  );
}
