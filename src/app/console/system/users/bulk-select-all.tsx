"use client";

import { useEffect, useState } from "react";

/**
 * 表头全选：勾选后把当前页所有行都选上。
 * 用原生 checkbox 的 checked 状态驱动，服务端表单直接拿到 ids[]。
 */
export function BulkSelectAll() {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const boxes = document.querySelectorAll<HTMLInputElement>('input[name="ids"]');
    for (const box of boxes) box.checked = checked;
  }, [checked]);

  return (
    <input
      type="checkbox"
      aria-label="全选本页"
      checked={checked}
      onChange={(event) => setChecked(event.target.checked)}
      className="size-4 accent-[var(--brand)]"
    />
  );
}
