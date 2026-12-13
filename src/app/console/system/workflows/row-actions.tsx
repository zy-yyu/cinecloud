"use client";

import { useRowAction } from "@/components/console/use-row-action";
import { deleteWorkflowAction, setWorkflowStatusAction } from "./actions";

export function WorkflowRowActions({ id, status }: { id: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED" }) {
  const { pending, run } = useRowAction();

  return (
    <div className="flex items-center gap-3 text-xs">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setWorkflowStatusAction(id, status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"))}
        className="text-muted transition-colors hover:text-foreground disabled:opacity-50"
      >
        {status === "PUBLISHED" ? "退回草稿" : "发布"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("删除后不可恢复；已产生实例的流程不允许删除。确定删除？")) return;
          run(() => deleteWorkflowAction(id));
        }}
        className="text-red-600/80 transition-colors hover:text-red-600 disabled:opacity-50"
      >
        删除
      </button>
    </div>
  );
}
