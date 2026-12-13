/**
 * 在已有编码集合里找一个不冲突的编码。
 *
 * 冲突时依次尝试 `base-copy`、`base-copy2`、`base-copy3`……
 * 超过 50 次说明同源对象太多，直接返回错误让用户先整理，而不是无限加后缀。
 */
export function uniqueCode(
  base: string,
  taken: Set<string>,
  label: string,
): { ok: true; code: string; renamed: boolean } | { ok: false; error: string } {
  if (!taken.has(base)) return { ok: true, code: base, renamed: false };

  for (let suffix = 1; suffix <= 50; suffix += 1) {
    const code = `${base}-copy${suffix === 1 ? "" : suffix}`;
    if (!taken.has(code)) return { ok: true, code, renamed: true };
  }

  return { ok: false, error: `同名${label}太多，请先整理` };
}
