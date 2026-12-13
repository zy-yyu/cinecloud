export type ImportRow = {
  line: number;
  name: string;
  code: string;
  parentCode: string | null;
  sort: number;
};

export type ImportIssue = { line: number; code: string; message: string };

export type ParseResult = {
  rows: ImportRow[];
  issues: ImportIssue[];
};

const CODE_RE = /^[a-z][a-z0-9-]{1,31}$/;

/**
 * 解析批量导入文本。
 * 每行：部门名称,编码[,上级编码][,排序]
 * 支持中英文逗号、制表符；# 开头为注释，空行忽略。
 */
export function parseDepartmentImport(text: string): ParseResult {
  const rows: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  const seen = new Map<string, number>();

  const lines = text.split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const cells = trimmed.split(/[,，\t]/).map((cell) => cell.trim());
    const [name, code, parentCode = "", sortText = "0"] = cells;

    if (!name) {
      issues.push({ line, code: code ?? "", message: "缺少部门名称" });
      return;
    }
    if (!code || !CODE_RE.test(code)) {
      issues.push({
        line,
        code: code ?? "",
        message: "编码需以小写字母开头，仅含小写字母、数字与短横线，长度 2-32",
      });
      return;
    }
    if (seen.has(code)) {
      issues.push({ line, code, message: `编码重复（首次出现在第 ${seen.get(code)} 行）` });
      return;
    }
    if (parentCode && !CODE_RE.test(parentCode)) {
      issues.push({ line, code, message: "上级编码格式不正确" });
      return;
    }

    const sort = Number(sortText || 0);
    if (!Number.isInteger(sort) || sort < 0 || sort > 9999) {
      issues.push({ line, code, message: "排序需为 0-9999 的整数" });
      return;
    }

    seen.set(code, line);
    rows.push({ line, name, code, parentCode: parentCode || null, sort });
  });

  return { rows, issues };
}

/**
 * 按"父在前子在后"排序；父级既不在文件里也不在已有部门里时，标记为问题。
 * 返回可直接建库的顺序。
 */
export function orderByHierarchy(
  rows: ImportRow[],
  existingCodes: Set<string>,
): { ordered: ImportRow[]; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const known = new Set(existingCodes);
  const ordered: ImportRow[] = [];
  let remaining = [...rows];

  // 每一轮取出"父级已就绪"的全部行，保持输入顺序；取不动说明有环或父级缺失
  while (remaining.length > 0) {
    const ready = remaining.filter((row) => !row.parentCode || known.has(row.parentCode));
    if (ready.length === 0) break;

    for (const row of ready) {
      ordered.push(row);
      known.add(row.code);
    }
    remaining = remaining.filter((row) => !ready.includes(row));
  }

  for (const row of remaining) {
    const parentExists = row.parentCode ? byCode.has(row.parentCode) || existingCodes.has(row.parentCode) : true;
    issues.push({
      line: row.line,
      code: row.code,
      message: parentExists
        ? "上级与下级互相引用，形成环"
        : `上级编码 ${row.parentCode} 不存在`,
    });
  }

  return { ordered, issues };
}
