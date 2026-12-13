"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/**
 * 列表行内操作：执行 → 失败弹提示 → 成功刷新列表。
 *
 * 事项、账号、流程三个行内操作组件原本各抄了一份，逻辑完全一样。
 */
export function useRowAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        window.alert(result.error ?? "操作失败");
        return;
      }
      router.refresh();
    });
  }

  return { pending, run };
}
