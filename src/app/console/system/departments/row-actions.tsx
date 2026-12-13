"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteDepartmentAction } from "./actions";

export function DepartmentRowActions({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("确定删除该部门？有子部门或在职成员的部门无法删除。")) return;
        startTransition(async () => {
          const result = await deleteDepartmentAction(id);
          if (!result.ok) {
            window.alert(result.error);
            return;
          }
          router.refresh();
        });
      }}
      className="text-xs text-red-600/80 transition-colors hover:text-red-600 disabled:opacity-50"
    >
      删除
    </button>
  );
}
