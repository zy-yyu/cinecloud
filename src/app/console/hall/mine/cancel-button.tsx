"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelMyApplicationAction } from "./actions";

export function CancelButton({ instanceId }: { instanceId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    if (!window.confirm("撤回后流程将终止，已分派的待办会一并关闭。确定撤回？")) return;

    startTransition(async () => {
      const result = await cancelMyApplicationAction(instanceId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      >
        {pending ? "撤回中…" : "撤回"}
      </button>
    </div>
  );
}
