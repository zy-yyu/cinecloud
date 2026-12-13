/**
 * 导出 CSV。
 *
 * 细节：
 * - 加 UTF-8 BOM，否则 Excel 打开中文会乱码
 * - 含逗号/引号/换行的单元格要用双引号包裹，内部引号翻倍（RFC 4180）
 * - 以 = + - @ 开头的内容前面加单引号，避免 Excel 当成公式执行（CSV 注入）
 */
const FORMULA_PREFIX = /^[=+\-@]/;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";

  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = "'" + text;

  if (/[",\n\r]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}

export function csvResponse(filename: string, content: string): Response {
  return new Response(content, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
