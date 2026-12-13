"use client";

import { useRowAction } from "@/components/console/use-row-action";
import { deleteServiceItemAction, toggleServiceItemAction } from "./actions";

export function ItemRowActions({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) {
  const { pending, run } = useRowAction();

  return (
    <div className="flex items-center gap-3 text-xs">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => toggleServiceItemAction(id))}
        className="text-muted transition-colors hover:text-foreground disabled:opacity-50"
      >
        {status === "ACTIVE" ? "停用" : "启用"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("删除后该事项从大厅消失，历史流程不受影响。确定删除？")) return;
          run(() => deleteServiceItemAction(id));
        }}
        className="text-red-600/80 transition-colors hover:text-red-600 disabled:opacity-50"
      >
        删除
      </button>
    </div>
  );
}
